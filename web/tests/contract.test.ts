// Everyone who knows the shapes must know the same ones: contract, server, design and library.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { habitFile, habitInput, Invalid, MODES } from '../server/validate.ts';
import { totalSeconds } from '../shared/interval.ts';
import { domainOf, KINDS } from '../shared/kinds.ts';
import { planOf } from '../ui/src/habits/habit.ts';
import { habitName, habitsAsFile, ideas } from '../ui/src/library/share.ts';
import { contract, example, habit, matches, read, refuses } from './helpers.ts';

test('the examples match the schema', () => {
  matches('AnnounceRequest', example('announce-request'));
  matches('SyncRequest', example('sync-request'));
  matches('SyncResponse', example('sync-response'));
  matches('HabitFile', example('habit-file'));
});

test('kinds and modes are the same in contract, server and design', () => {
  const tokens = JSON.parse(read('design/tokens.json'));
  const { HabitDefinition, Mode } = contract.components.schemas;
  const { kind } = HabitDefinition.properties;
  assert.deepEqual(kind.enum, Object.keys(tokens.kind));
  assert.deepEqual(KINDS, Object.keys(tokens.kind));
  for (const kind of KINDS) assert.equal(domainOf(kind), tokens.kind[kind].domain);
  assert.deepEqual(Mode.enum, tokens.mode);
  assert.deepEqual(MODES, tokens.mode);
});

test('server and contract accept and refuse the same habits', () => {
  const daily = { times: 1, period: 'day' };
  const reminder = { times: ['17:00'], text: null, signals: [] };
  const noted = { mode: 'check', target: null, endSignals: [] };
  const good = [
    {},
    { goal: null },
    { goal: { ...daily, days: [1, 3] } },
    { goal: { ...daily, every: 3 } },
    { reminder },
    { trigger: { type: 'after', text: 'work' }, reminder: { ...reminder, text: 'Time for a stretch!' } },
    { ...noted, mode: 'motion', goal: null },
    { ...noted, mode: 'motion', goal: { times: 5, period: 'day', atMost: true } },
    { kind: 'otherBody' },
    { ...noted, goal: { times: 2, period: 'day', atMost: true }, reminder },
    { mode: 'count', target: null, unit: 'cups', endSignals: [] },
    { trigger: { type: 'after', text: 'breakfast', habitId: 'breakfast' } },
    { mode: 'check', target: null, endSignals: [] },
    { ...noted, goal: { times: 0, period: 'day', atMost: true } },
    { ...noted, goal: { times: 2, period: 'month', atMost: true } },
    { mode: 'stopwatch', target: null, endSignals: [], stopOnMotion: true },
    { mode: 'count', target: 1000, unit: 'words', endSignals: [] },
    { mode: 'interval', target: null, interval: planOf('work') },
    { mode: 'interval', target: null, interval: { unit: 'seconds', rounds: 1, steps: [{ type: 'work', name: 'Squats', length: 30 }] } },
  ];
  const plan = planOf('box');
  const bad = [
    { name: '' },
    { kind: 'juggling' },
    { mode: 'dance' },
    { target: 0 },
    { mode: 'count', target: 10, unit: 'far more than twenty letters', endSignals: [] },
    { mode: 'interval', target: null, interval: null },
    { mode: 'interval', target: null, interval: { ...plan, rounds: 0 } },
    { mode: 'interval', target: null, interval: { ...plan, unit: 'days' } },
    { mode: 'interval', target: null, interval: { ...plan, steps: [] } },
    { mode: 'interval', target: null, interval: { ...plan, steps: [{ type: 'rest', name: null, length: 5 }] } },
    { mode: 'interval', target: null, interval: { ...plan, steps: [{ type: 'jump', name: null, length: 5 }] } },
    { mode: 'interval', target: null, interval: { ...plan, steps: [{ type: 'work', name: null, length: 0 }] } },
    { sets: 21 },
    { goal: { times: 0, period: 'day' } },
    { goal: { times: 1, period: 'year' } },
    { goal: { times: -1, period: 'day', atMost: true } },
    { goal: { ...daily, days: [] } },
    { goal: { ...daily, every: 1 } },
    { goal: { ...daily, times: 2, every: 3 } },
    { goal: { ...daily, days: [1], every: 3 } },
    { reminder: { ...reminder, times: [] } },
    { reminder: { ...reminder, times: ['8:00'] } },
    { reminder: { ...reminder, text: 'x'.repeat(61) } },
    { trigger: { type: 'time', times: ['08:00'] } },
    { target: null },
    { trigger: { type: 'after', text: '' } },
    { reminder: { times: ['17:00'] } },
    { endSignals: ['smell'] },
    { kind: 'otherOther' },
  ];
  const plain = (x: object) => {
    const { pucks: _, ...h } = { ...habit(), ...x };
    return h;
  };
  for (const x of good) {
    matches('HabitDefinition', plain(x));
    assert.deepEqual(habitInput(plain(x)), { ...plain(x), pucks: null });
  }
  for (const x of bad) {
    refuses('HabitDefinition', plain(x));
    assert.throws(() => habitInput(plain(x)), Invalid, JSON.stringify(x));
  }
});

test('only what belongs to the mode is kept', () => {
  const messy = { ...habit({ target: 60, unit: 'words', interval: planOf('box'), stopOnMotion: true }) };
  const how = (mode: string) => {
    const { target, unit, interval, endSignals, stopOnMotion } = habitInput({ ...messy, mode });
    return [target, unit, !!interval, endSignals.length, stopOnMotion];
  };
  assert.deepEqual(how('check'), [null, null, false, 0, false]);
  assert.deepEqual(how('motion'), [null, null, false, 0, false], 'there is nothing to stop');
  assert.deepEqual(how('countdown'), [60, null, false, 2, true]);
  assert.deepEqual(how('stopwatch'), [null, null, false, 0, true], 'a time set beforehand would be a countdown');
  assert.deepEqual(how('count'), [60, 'words', false, 0, false]);
  assert.deepEqual(how('interval'), [null, null, true, 2, false]);
  const forever = { unit: 'minutes', rounds: 99, steps: [{ type: 'work', name: null, length: 3600 }] };
  assert.throws(() => habitInput({ ...messy, mode: 'interval', interval: forever }), Invalid, 'longer than a day');
});

test('a habit to avoid is only noted, whatever else was sent', () => {
  const goal = { times: 1, period: 'week', atMost: true };
  const reminder = { times: ['17:00'], text: 'Not tonight', signals: [] };
  const h = habitInput({ ...habit({ trigger: { type: 'after', text: 'work' }, reminder, sets: 3 }), goal });
  assert.deepEqual([h.mode, h.target, h.sets, h.trigger, h.reminder, h.goal], ['check', null, 1, null, reminder, goal]);
});

test('server and puck agree on how long an interval timer takes', () => {
  assert.equal(totalSeconds(planOf('work')), 70 * 60, 'no break at the very end');
  assert.equal(totalSeconds(planOf('workout')), 5 * 60 + 40);
  assert.equal(totalSeconds(planOf('box')), 8 * 16);
});

test('every idea in the library is a habit with a name', () => {
  assert.ok(ideas().length > 30);
  assert.equal(new Set(ideas().map((x) => x.id)).size, ideas().length);
  for (const { id, habit: h } of ideas()) {
    const { pucks: _, ...definition } = { ...h, name: habitName(id) };
    assert.notEqual(definition.name, `library.habit.${id}`);
    matches('HabitDefinition', definition);
  }
});

test('an exported file fits the contract and comes back the same', () => {
  const trigger = { type: 'after' as const, text: 'Read', habitId: 'read' };
  const mine = {
    ...habit({ kind: 'mindful', trigger, pucks: ['p1'] }),
    id: 'breathe',
    kind: 'mindful' as const,
    mode: 'countdown' as const,
    created: '2027-01-01',
  };
  const file = habitsAsFile([mine]);
  matches('HabitFile', file);
  const back = habitFile(file);
  assert.deepEqual(back.habits[0].trigger, { type: 'after', text: 'Read' }, 'ids mean nothing elsewhere');
  assert.equal(back.habits[0].pucks, null);
});

test('files from other versions can still be read', () => {
  const { pucks: _, ...read } = habit({ name: 'Read' });
  const file = (...habits: object[]) => habitFile({ format: 'habitpuck/habits', version: 1, habits });
  const old = file({ ...read, trigger: { type: 'time', times: ['17:00'] }, reminder: { signals: ['sound'] } });
  assert.deepEqual(old.habits[0].reminder, { times: ['17:00'], text: null, signals: ['sound'] }, 'times used to be in the trigger');
  assert.equal(old.habits[0].trigger, null);
  const moved = file({ ...read, mode: 'check', target: null, endSignals: [], stopOnMotion: true, tags: ['kitchen'] });
  assert.deepEqual([moved.habits[0].mode, 'tags' in moved.habits[0]], ['motion', false]);
  const newer = file({ ...read, kind: 'juggling' }, { ...read, name: 'Hum', mode: 'hum' });
  assert.deepEqual([newer.habits.length, newer.habits[0].kind, newer.changed, newer.skipped], [1, 'other', ['Read'], ['Hum']]);
});
