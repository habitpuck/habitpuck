import assert from 'node:assert/strict';
import { test } from 'node:test';
import { asCsv } from '../server/csv.ts';
import { habitonRows } from '../server/data.ts';
import { MIGRATIONS } from '../server/migrations.ts';
import { habitonsFrom, type Session } from '../server/sessions.ts';
import { exportSetup, importSetup } from '../server/setup.ts';
import { setupFile } from '../server/validate.ts';
import { counts } from '../shared/progress.ts';
import { clock, done, example, freshStore, habit, habiton, matches, newId, progress, USER } from './helpers.ts';

const { device } = example('announce-request');
const twoPucks = () => {
  const s = freshStore();
  return { s, desk: s.pucks.add(USER, 'Desk', device).id, kitchen: s.pucks.add(USER, 'Kitchen', device).id };
};
const configOf = (s: ReturnType<typeof freshStore>, puck: string) => {
  const answer = s.pucks.sync({ id: puck, user: USER }, { device, configRevision: 0, habitons: [] }, () => true);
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
  assert.equal(other.log.list(USER).length, 2, 'both logs, and nothing twice');
  assert.deepEqual(other.log.progress(USER), s.log.progress(USER));
  assert.deepEqual(other.log.levels(USER), s.log.levels(USER));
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
  assert.equal(
    asCsv(['day', 'habit', 'duration', 'onTarget', 'puck'], habitonRows(s, USER)),
    `day,habit,duration,onTarget,puck\n2027-01-20,"'=1+1, ""quoted""",60,1,\n`,
  );
});

test('old habitons keep their meaning when the habit changes', () => {
  clock.set('2027-01-20');
  const s = freshStore();
  const read = habit({ name: 'Read', mode: 'count', target: 20, unit: 'pages' });
  const id = s.habits.save(USER, read);
  const [old] = s.habits.all(USER);
  done(s, id, '2027-01-19', 20, 20);
  s.habits.save(USER, { ...read, target: 1000, unit: 'words' }, id);
  done(s, id, '2027-01-20', 1000, 1000);
  const log = () => s.log.list(USER).map((x) => [x.count, x.unit, x.onTarget]);
  assert.deepEqual(log(), [
    [20, 'pages', true],
    [1000, 'words', true],
  ]);
  s.log.add(USER, null, habiton(old, '2027-01-18', 25, 20));
  assert.deepEqual(log()[0], [25, 'pages', true], 'the puck was offline and knows better');
});

test('an attempt is kept but does not count, and what was called off is not even one', () => {
  clock.set('2027-01-20');
  const s = freshStore();
  const id = s.habits.save(USER, habit());
  done(s, id, '2027-01-19', 43);
  const [h] = s.habits.all(USER);
  s.log.add(USER, null, { ...habiton(h, '2027-01-18'), duration: null, onTarget: null, status: 'canceled' });
  assert.equal(progress(s, id).completions, 0);
  assert.equal(s.log.levels(USER)[id].withAttempts, 3, 'one day of thirty, and only for the attempt');
  done(s, id, '2027-01-20');
  assert.equal(progress(s, id).completions, 1);
  assert.deepEqual(s.log.list(USER).map(counts), [false, false, true]);
});

test('the table refuses what the contract does', () => {
  const s = freshStore();
  const id = s.habits.save(USER, habit());
  const [h] = s.habits.all(USER);
  const good = habiton(h, '2027-01-20');
  const bad = [
    { duration: 0 },
    { duration: 1.5 },
    { count: 1, unit: null },
    { count: 1, unit: 'hang' },
    { status: 'canceled' },
    { trackMode: 'check' },
    { endedAt: null, day: 'yesterday' },
  ];
  for (const x of bad)
    assert.throws(() => s.log.add(USER, null, { ...good, id: newId(), ...x } as typeof good), /constraint|cannot store/, JSON.stringify(x));
  assert.deepEqual(s.log.list(USER), []);
  assert.equal(s.log.add(USER, null, { ...good, endedAt: null, startedAt: null, day: '2027-01-19' }), 'ok');
  assert.equal(s.log.list(USER)[0].day, '2027-01-19', 'nobody remembers the time');
  assert.equal(progress(s, id).lastCompleted, '2027-01-19');
});

// --- what was there before -------------------------------------------------------

let hour = 8;
const old = (x: Partial<Session> = {}): Session => ({
  ...{ id: newId(), habitId: 'hang', finishedAt: `2027-01-01T${String(++hour).padStart(2, '0')}:00:00+01:00` },
  ...{ value: 60, target: 60, finished: true, mode: 'countdown', unit: null, puck: 'p1' },
  ...x,
});
const plan = (x: object = {}) => [{ id: 'hang', sets: 1, interval: null, ...x }];

test('sessions of 0.1.1: rounds become one habiton, and there are as many whole ones as before', () => {
  const seven = [43, 60, 60, 60, 60, 60, 60].map((value) => old({ value }));
  const all = habitonsFrom(seven, plan({ sets: 3 }));
  assert.deepEqual(
    all.map((h) => [h.duration, h.onTarget]),
    [
      [180, true],
      [180, true],
      [43, false],
    ],
  );
  const [first] = all;
  assert.deepEqual([first.startedAt, first.endedAt, first.day], ['2027-01-01T09:59:00+01:00', '2027-01-01T12:00:00+01:00', '2027-01-01']);
  assert.deepEqual([first.source, first.puck, first.status], ['puck', 'p1', 'finished']);
});

test('sessions of 0.1.1: each kind of them', () => {
  const one = (x: Partial<Session>, p = {}) => habitonsFrom([old(x)], plan(p))[0];
  const tap = one({ mode: 'check', value: 1, target: null, puck: null });
  assert.deepEqual([tap.startedAt, tap.duration, tap.count, tap.onTarget, tap.source], [null, null, null, null, 'web']);
  const no = one({ finished: false });
  assert.deepEqual([no.duration, no.onTarget], [60, false]);
  const words = one({ mode: 'count', value: 1000, target: 1000, unit: 'words' });
  assert.deepEqual([words.count, words.unit, words.duration, words.startedAt, words.onTarget], [1000, 'words', null, null, true]);
  assert.equal(one({ mode: 'count', value: 10, target: null }).unit, 'times');
  const interval = {
    unit: 'minutes',
    rounds: 2,
    steps: [
      { type: 'work', name: null, length: 25 },
      { type: 'rest', name: null, length: 5 },
    ],
  };
  const timer = { mode: 'interval', value: 3300, target: 3300 };
  assert.equal(one(timer, { interval }).duration, 3000, 'the break is no work');
  assert.equal(one({ ...timer, value: 1000 }, { interval }).duration, 1000);
  assert.equal(one({ finishedAt: '2027-01-01T00:00:30+01:00' }).startedAt, '2026-12-31T23:59:30+01:00');
});

test('a backup of 0.1.1 can still be read', () => {
  clock.set('2027-01-20');
  const { pucks: _, ...h } = habit({ sets: 2 });
  const sessions = [old({ habitId: 'breathe', puck: null }), old({ habitId: 'breathe', puck: null })];
  const file = { format: 'habitpuck/setup', version: 1, settings: { language: 'en', timezone: 'Europe/Berlin' }, pucks: [] };
  const s = freshStore();
  importSetup(s, USER, setupFile({ ...file, habits: [{ ...h, id: 'breathe', pucks: null }], sessions }));
  const [only, ...more] = s.log.list(USER);
  assert.deepEqual([only.duration, only.onTarget, more.length], [120, true, 0]);
  assert.equal(s.habits.all(USER)[0].created, '2027-01-20');
  assert.throws(() => setupFile({ ...file, habits: [], sessions: [{ ...sessions[0], value: 'x' }] }), /setup/);
});

test('a database from every earlier version is brought up to date', () => {
  const s = freshStore();
  s.database.sql.exec('PRAGMA foreign_keys = OFF; DROP TABLE habitons; DROP TABLE habits; DROP TABLE devices; DROP TABLE users;');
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
  assert.deepEqual([violin.mode, violin.target, violin.endSignals], ['countdown', 600, ['sound', 'vibration']], 'a time set beforehand');
  const [played] = s.log.list(USER);
  assert.deepEqual([played.duration, played.trackMode, played.onTarget, played.source], [640, 'countdown', true, 'web']);
  assert.equal(violin.created, '2026-12-30', 'as old as its first habiton');
  assert.deepEqual([floss.kind, floss.trigger, floss.reminder, floss.endSignals, floss.pucks], ['health', null, null, [], null]);
  assert.deepEqual(
    s.pucks.all(USER).map((p) => [p.name, p.capabilities.light, p.capabilities.buttons, p.linked]),
    [['Kept', false, true, true]],
  );
  for (const { id: _, pucks: __, created: ___, ...h } of s.habits.all(USER)) matches('HabitDefinition', h);
});
