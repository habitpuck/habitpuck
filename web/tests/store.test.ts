import assert from 'node:assert/strict';
import { test } from 'node:test';
import { sessionsAsCsv } from '../server/csv.ts';
import { MIGRATIONS } from '../server/migrations.ts';
import { exportSetup, importSetup } from '../server/setup.ts';
import { setupFile } from '../server/validate.ts';
import { counts } from '../shared/progress.ts';
import type { Habit } from '../shared/types.ts';
import { clock, done, example, freshStore, habit, matches, progress, USER } from './helpers.ts';

const { device } = example('announce-request');
const twoPucks = () => {
  const s = freshStore();
  return { s, desk: s.pucks.add(USER, 'Desk', device).id, kitchen: s.pucks.add(USER, 'Kitchen', device).id };
};
const configOf = (s: ReturnType<typeof freshStore>, puck: string) => {
  const answer = s.pucks.sync({ id: puck, user: USER }, { device, configRevision: 0, sessions: [] }, () => true);
  matches('SyncResponse', answer);
  return answer;
};

test('ids stay when a habit is renamed, special characters are spelled out', () => {
  const s = freshStore();
  const id = s.habits.save(USER, habit({ name: 'Dehnung Schultergürtel' }));
  assert.equal(id, 'dehnung-schulterguertel');
  s.habits.save(USER, habit({ name: 'Schultern' }), id);
  assert.deepEqual(
    s.habits.all(USER).map((h) => [h.id, h.name]),
    [[id, 'Schultern']],
  );
  assert.equal(s.habits.save(USER, habit({ name: 'Dehnung Schultergürtel' })), `${id}-2`);
  assert.equal(s.habits.save(USER, habit({ name: '早起き' })), 'habit', 'a name without any latin letter');
});

test('a puck only gets the habits that are on it, with their progress', () => {
  const { s, desk, kitchen } = twoPucks();
  s.habits.save(USER, habit({ name: 'Everywhere' }));
  s.habits.save(USER, habit({ name: 'Stand up', pucks: [desk] }));
  s.habits.save(USER, habit({ name: 'Drink water', pucks: [desk, kitchen] }));
  const names = (puck: string) => configOf(s, puck).config?.habits.map((h) => h.name);
  assert.deepEqual(names(desk), ['Everywhere', 'Stand up', 'Drink water']);
  assert.deepEqual(names(kitchen), ['Everywhere', 'Drink water']);
  assert.deepEqual(
    configOf(s, kitchen).progress.map((p) => p.id),
    ['everywhere', 'drink-water'],
  );
});

test('a removed puck takes no habit with it', () => {
  const { s, desk, kitchen } = twoPucks();
  s.habits.save(USER, habit({ name: 'Both', pucks: [desk, kitchen] }));
  s.habits.save(USER, habit({ name: 'Kitchen only', pucks: [kitchen] }));
  const before = s.settings.of(USER).revision;
  assert.equal(s.pucks.remove(USER, kitchen), true);
  assert.deepEqual(
    s.habits.all(USER).map((h) => h.pucks),
    [[desk], []],
  );
  assert.ok(s.settings.of(USER).revision > before, 'the other pucks look again');
  assert.equal(s.pucks.remove(USER, kitchen), false);
});

test('order and archive', () => {
  const s = freshStore();
  const ids = ['a', 'b', 'c'].map((name) => s.habits.save(USER, habit({ name })));
  s.habits.order(USER, ['c', 'a', 'b']);
  s.habits.archive(USER, ids[0], true);
  assert.deepEqual(
    s.habits.all(USER).map((h) => h.id),
    ['c', 'b'],
  );
  assert.equal(s.habits.all(USER, true).length, 3);
});

test('a puck holds fifty habits, archived ones do not count', () => {
  const s = freshStore();
  const { id: desk } = s.pucks.add(USER, 'Desk', device);
  const ids = Array.from({ length: 50 }, (_, i) => s.habits.save(USER, habit({ name: `n${i}` })));
  assert.throws(() => s.habits.save(USER, habit({ name: 'One more', pucks: [desk] })), /tooMany/);
  s.habits.archive(USER, ids[0], true);
  s.habits.save(USER, habit({ name: 'One more', pucks: [desk] }));
  assert.throws(() => s.habits.archive(USER, ids[0], false), /tooMany/);
  assert.equal(s.habits.all(USER).length, 50);
});

test('a setup moves to another instance: what is in the file wins, nothing is lost', () => {
  clock.set('2027-01-20');
  const s = freshStore();
  const { id: kitchen } = s.pucks.add(USER, 'Kitchen', device);
  const walk = s.habits.save(USER, habit({ name: 'Walk', pucks: [kitchen] }));
  done(s, walk, '2027-01-19');
  clock.set('2027-01-21');
  s.habits.save(USER, habit({ name: 'Walk', pucks: [kitchen], target: 120 }), walk);
  s.habits.archive(USER, s.habits.save(USER, habit({ name: 'Long ago' })), true);
  const file = setupFile(JSON.parse(JSON.stringify(exportSetup(s, USER, true))));

  const other = freshStore();
  const own = other.habits.save(USER, habit({ name: 'Own' }));
  done(other, own, '2027-01-18');
  importSetup(other, USER, file);
  importSetup(other, USER, file);
  const [moved] = other.pucks.all(USER);
  assert.deepEqual([moved.id, moved.name, moved.linked, moved.lastSync], [kitchen, 'Kitchen', false, null]);
  assert.deepEqual(
    other.habits.all(USER, true).map((h) => [h.id, !!h.archived, h.pucks]),
    [
      ['walk', false, [kitchen]],
      ['long-ago', true, null],
      ['own', true, null],
    ],
  );
  assert.equal(other.log.list(USER).length, 2, 'both logs, and no entry twice');
  assert.deepEqual(other.log.progress(USER), s.log.progress(USER), 'the goals of the past came along');
});

test('several writes succeed or fail together', () => {
  const s = freshStore();
  s.database.sql.exec(`CREATE TRIGGER no BEFORE INSERT ON habits WHEN NEW.id = 'no' BEGIN SELECT RAISE(ABORT, 'no'); END`);
  assert.throws(() => s.habits.add(USER, [habit(), habit({ name: 'No' })]), /no/);
  assert.deepEqual(s.habits.all(USER), []);
});

test('waiting pucks are forgotten, and there is a limit', () => {
  const s = freshStore();
  const hello = (n: number) =>
    s.pucks.announce({ announceId: `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`, code: '1234', device });
  clock.set('2027-01-20', '09:00');
  for (let i = 0; i < 20; i++) assert.deepEqual(hello(i), { status: 'waiting' });
  assert.equal(hello(20), null);
  assert.equal(s.pucks.announcements().length, 20);
  clock.set('2027-01-20', '09:02');
  assert.equal(s.pucks.announcements().length, 0);
  assert.deepEqual(hello(20), { status: 'waiting' });
});

test('names cannot smuggle formulas into a spreadsheet', () => {
  clock.set('2027-01-20');
  const s = freshStore();
  const id = s.habits.save(USER, habit({ name: '=1+1, "quoted"' }));
  done(s, id, '2027-01-20');
  const log = s.log.list(USER).map((x) => ({ ...x, device: null }));
  const [head, line] = sessionsAsCsv(log, s.habits.all(USER)).split('\n');
  assert.equal(head, 'day,finished_at,habit_id,habit,value,unit,target,counts,ended_by,puck');
  assert.equal(line, '2027-01-20,2027-01-20T08:00:00+01:00,1-1-quoted,"\'=1+1, ""quoted""",60,s,60,1,user,');
});

test('old entries keep their meaning when the habit changes', () => {
  clock.set('2027-01-20');
  const s = freshStore();
  const read = habit({ name: 'Read', mode: 'count', target: 20, unit: 'pages' });
  const id = s.habits.save(USER, read);
  done(s, id, '2027-01-19', 20, 20);
  s.habits.save(USER, { ...read, target: 1000, unit: 'words' }, id);
  done(s, id, '2027-01-20', 1000, 1000);
  assert.deepEqual(
    s.log.list(USER).map((x) => [x.value, x.unit]),
    [
      [1000, 'words'],
      [20, 'pages'],
    ],
  );
  const late = {
    habitId: id,
    finishedAt: '2027-01-18T08:00:00+01:00',
    value: 25,
    target: 20,
    endedBy: 'user',
    mode: 'count',
    unit: 'pages',
  };
  s.log.add(USER, null, { id: crypto.randomUUID(), ...late });
  assert.equal(s.log.list(USER).at(-1)?.unit, 'pages', 'the puck was offline and knows better');
});

test('a set that was not finished is kept but does not count', () => {
  clock.set('2027-01-20');
  const s = freshStore();
  const id = s.habits.save(USER, habit());
  const set = { habitId: id, finishedAt: '2027-01-20T08:00:00+01:00', value: 60, target: 60, endedBy: 'target' };
  s.log.add(USER, null, { id: crypto.randomUUID(), ...set, finished: false });
  assert.equal(progress(s, id).completions, 0);
  s.log.add(USER, null, { id: crypto.randomUUID(), ...set, finished: true });
  assert.equal(progress(s, id).completions, 1);
  assert.deepEqual(
    s.log
      .list(USER)
      .map((x) => counts(x))
      .sort(),
    [false, true],
  );
});

test('ticked off in the browser: a whole interval timer, or whatever the target is', () => {
  const s = freshStore();
  for (const [x, value, target] of [
    [
      habit({
        mode: 'interval',
        target: null,
        interval: { unit: 'minutes', rounds: 2, steps: [{ type: 'work', name: null, length: 10 }] },
      }),
      1200,
      1200,
    ],
    [habit({ mode: 'stopwatch', target: null }), 1, null],
    [habit(), 60, 60],
  ] as const) {
    const id = s.habits.save(USER, x);
    s.log.tickOff(USER, s.habits.all(USER).find((h) => h.id === id) as Habit);
    const [last] = s.log.list(USER).filter((y) => y.habitId === id);
    assert.deepEqual([last.value, last.target, progress(s, id).completions], [value, target, 1]);
  }
});

test('a database from every earlier version is brought up to date', () => {
  const s = freshStore();
  s.database.sql.exec(
    'PRAGMA foreign_keys = OFF; DROP TABLE sessions; DROP TABLE goals; DROP TABLE habits; DROP TABLE devices; DROP TABLE users;',
  );
  s.database.sql.exec(`${MIGRATIONS[0]}; ${MIGRATIONS[1]}; PRAGMA user_version = 2;
    INSERT INTO users (id, timezone, sound) VALUES ('u1', 'Europe/Berlin', 0);
    INSERT INTO devices VALUES ('sim', 'u1', 'Simulator', 'x', 'sim', '0', 80, null);
    INSERT INTO habits VALUES ('u1', 'read', 1, 0, '{"name":"Read","kind":"learn","mode":"countdown","target":900,"sets":1,"goal":null,"tags":[],"stopOnMotion":false}');
    INSERT INTO habits VALUES ('u1', 'floss', 2, 0, '{"name":"Floss","kind":"care","mode":"check","target":null,"sets":1,"goal":null,"tags":[],"stopOnMotion":false}');`);
  const migrateTo = (version: number) => {
    const rest = MIGRATIONS.splice(version);
    s.database.migrate();
    MIGRATIONS.push(...rest);
  };
  s.database.sql.exec(`INSERT INTO habits VALUES ('u1', 'violin', 3, 0, '{"name":"Violin","kind":"create","mode":"stopwatch","target":600,"sets":1,"goal":null,"tags":[],"stopOnMotion":false}');
    INSERT INTO sessions VALUES ('s1', 'u1', null, 'violin', '2026-12-30T18:00:00+01:00', '2026-12-30', 640, 600, 'user');`);
  migrateTo(3);
  s.database.sql.exec(`UPDATE habits SET data = json_set(data, '$.reminder', json('{"from":"17:00","to":"20:00"}')) WHERE id = 'read'`);
  s.database.sql.exec(`UPDATE habits SET data = json_set(data, '$.signals', json('[]')) WHERE id = 'violin'`);
  s.database.sql
    .prepare("INSERT INTO devices VALUES ('kept', 'u1', 'Kept', 'y', 'sim', '0.1.0', null, null, ?)")
    .run(JSON.stringify(device.capabilities));
  migrateTo(6);
  s.database.sql.exec(`INSERT INTO groups VALUES ('u1', 'out', 1, '{}');
    INSERT INTO goals VALUES ('u1', 'group', 'out', '2026-12-01', 1, null), ('u1', 'habit', 'read', '2026-12-01', 1, '{"times":1,"period":"day"}');
    UPDATE habits SET data = json_set(data, '$.stopOnMotion', json('true'), '$.tags', json('["out"]')) WHERE id IN ('floss', 'violin')`);
  s.database.migrate();
  const [read, floss, violin] = s.habits.all(USER);
  assert.equal(read.trigger, null);
  assert.deepEqual(read.reminder, { times: ['17:00'], text: null, signals: ['sound', 'vibration'] });
  assert.deepEqual(read.endSignals, ['sound', 'vibration']);
  assert.deepEqual([floss.mode, floss.stopOnMotion, violin.stopOnMotion], ['motion', false, true], 'counting by motion is a mode now');
  assert.deepEqual(s.habits.goals(USER, 'read'), [{ from: '2026-12-01', sets: 1, goal: { times: 1, period: 'day' } }]);
  assert.deepEqual([violin.mode, violin.target, violin.endSignals], ['countdown', 600, ['sound', 'vibration']], 'a time set beforehand');
  const [played] = s.log.list(USER);
  assert.deepEqual([played.value, played.mode, played.unit, played.finished], [640, 'countdown', null, true]);
  assert.deepEqual([floss.kind, floss.trigger, floss.reminder, floss.endSignals, floss.pucks], ['health', null, null, [], null]);
  assert.deepEqual(
    s.pucks.all(USER).map((p) => [p.name, p.capabilities.light, p.capabilities.buttons, p.linked]),
    [['Kept', false, true, true]],
  );
  for (const { id: _, pucks: __, ...h } of s.habits.all(USER)) matches('HabitDefinition', h);
});
