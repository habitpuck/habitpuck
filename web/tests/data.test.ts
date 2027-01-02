// The data that leaves HabitPuck, tried on very different habits. The examples are the promise, see contract/data.md.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { asCsv } from '../server/csv.ts';
import { HABIT_FIELDS, HABITON_FIELDS, habitonRows, habitRows, PROGRESS_FIELDS, progressRows } from '../server/data.ts';
import { importSetup } from '../server/setup.ts';
import { addDays, type Period, periodStart, weekday } from '../shared/calendar.ts';
import type * as shared from '../shared/types.ts';
import { clock, contract, dataContract, example, freshStore, habit, matches, read, refuses, USER } from './helpers.ts';

type Cell = string | number | boolean | null;
type Row = Record<string, Cell>;
interface Habiton extends Row {
  habitId: string;
  day: string;
  duration: number | null;
  count: number | null;
}
interface Habit extends Row {
  habitId: string;
  since: string;
  until: string | null;
  goal: number | null;
  days: string | null;
  every: number | null;
  period: Period | null;
}
const table = <T extends Row>(name: string): T[] => JSON.parse(read(`contract/examples/data/${name}.json`));
const habitons = table<Habiton>('habitons');
const habits = table<Habit>('habits');
const progress = table('progress');
/** When the examples were taken, a Sunday at noon. */
const TODAY = '2027-01-03';

const TABLES = [
  ['Habiton', 'habitons', habitons],
  ['HabitOfToday', 'habits', habits],
  ['Progress', 'progress', progress],
] as const;
const fieldsOf = (shape: string) => Object.keys(dataContract.$defs[shape].properties);

test('the examples have the promised shape, with every field in every row', () => {
  for (const [shape, , rows] of TABLES)
    for (const row of rows) {
      matches(shape, row);
      assert.deepEqual(Object.keys(row), fieldsOf(shape));
      assert.deepEqual(dataContract.$defs[shape].required, fieldsOf(shape), 'no field is optional');
    }
});

test('the CSV says the same as the JSON', () => {
  const cell = (x: Cell) => (x === null ? '' : typeof x === 'boolean' ? String(+x) : String(x));
  for (const [shape, name, rows] of TABLES) {
    const lines = [fieldsOf(shape), ...rows.map((row) => Object.values(row).map(cell))].map((line) => line.join(','));
    assert.equal(read(`contract/examples/data/${name}.csv`), `${lines.join('\n')}\n`, name);
  }
});

test('the docs explain every field, and the modes are those of the puck', () => {
  const doc = read('contract/data.md');
  const missing = TABLES.flatMap(([shape]) => fieldsOf(shape)).filter((field) => !doc.includes(`\`${field}\``));
  assert.deepEqual(missing, []);
  assert.deepEqual(dataContract.$defs.TrackMode.enum.toSorted(), contract.components.schemas.Mode.enum.toSorted());
  assert.deepEqual(dataContract.$defs.Domain.enum, Object.keys(JSON.parse(read('design/tokens.json')).domain));
});

test('times, days and habits fit together', () => {
  const at = (x: Cell) => Date.parse(String(x));
  assert.equal(new Set(habitons.map((h) => h.id)).size, habitons.length, 'ids are unique');
  for (const h of habitons) {
    const { habit, domain, kind, aim }: Row = habits.find((x) => x.habitId === h.habitId) ?? {};
    assert.deepEqual([h.habit, h.domain, h.kind, h.aim], [habit, domain, kind, aim]);
    if (h.endedAt) assert.ok(h.day === String(h.endedAt).slice(0, 10) && at(h.endedAt) <= at(h.loggedAt), String(h.id));
    if (h.startedAt) assert.ok(at(h.startedAt) + (h.duration ?? 0) * 1000 <= at(h.endedAt), 'breaks are not part of the duration');
  }
});

/** What makes each case different from the others. `is` has to find exactly so many, and nothing else. */
const CASES: [name: string, is: Row, found?: number][] = [
  [
    'a cigarette on New Year’s Eve',
    { habitId: 'smoking', day: '2026-12-31', aim: 'break', status: 'finished', onTarget: null, duration: null },
  ],
  ['another one at 0:20', { habitId: 'smoking', day: '2027-01-01', endedAt: '2027-01-01T00:20:00+01:00' }],
  [
    'a dead hang of 43 seconds, 60 were planned',
    { habitId: 'dead-hang', day: '2027-01-01', duration: 43, onTarget: false, status: 'finished' },
  ],
  ['three rounds of 60 seconds', { habitId: 'dead-hang', duration: 180, onTarget: true }],
  ['two rounds of three', { habitId: 'dead-hang', duration: 120, onTarget: false }],
  [
    '1000 words, added the next morning',
    {
      count: 1000,
      unit: 'words',
      day: '2027-01-01',
      endedAt: null,
      loggedAt: '2027-01-02T09:34:00+01:00',
      source: 'web',
      puck: null,
      onTarget: true,
    },
  ],
  [
    'a deep squat, then the phone rang',
    { habitId: 'deep-squat', trackMode: 'stopwatch', status: 'canceled', duration: null, onTarget: null },
  ],
  [
    'twelve minutes at the piano',
    { habitId: 'play-piano', startedAt: '2027-01-02T11:00:00+01:00', endedAt: '2027-01-02T11:12:00+01:00', duration: 720, onTarget: null },
  ],
  ['eight glasses of water', { habitId: 'drink-water', day: '2027-01-01', onTarget: null }, 8],
  ['and six the next day', { habitId: 'drink-water', day: '2027-01-02', onTarget: null }, 6],
  ['ten times 20 kg', { count: 200, unit: 'kg', onTarget: true }],
  ['migraine', { habitId: 'migraine', aim: 'track' }],
  ['the door of the fridge', { trackMode: 'motion', aim: 'track', source: 'puck' }, 2],
  ['swearing', { habitId: 'swearing', aim: 'break', day: '2027-01-01' }, 2],
  ['dental floss', { habitId: 'floss', aim: 'build', onTarget: null }, 2],
  ['two times 25 minutes of work', { trackMode: 'interval', duration: 3000 }],
  ['a walk, no idea when', { habitId: 'walk', duration: 1500, startedAt: null, endedAt: null }],
  ['5.2 km by bike, and the puck is gone', { count: 5.2, unit: 'km', source: 'puck', puck: null }],
  ['confirmed too many words', { count: 480, onTarget: false, changedAt: '2027-01-02T21:40:00+01:00', source: 'puck' }],
  ['reading past midnight in Helsinki', { habitId: 'read', startedAt: '2026-12-31T23:57:00+02:00', day: '2027-01-01' }],
];
for (const [name, is, found = 1] of CASES)
  test(`a habiton can be: ${name}`, () => {
    const same = habitons.filter((h) => Object.entries(is).every(([field, value]) => h[field] === value));
    assert.equal(same.length, found);
  });

test('what would be ambiguous is refused', () => {
  const [tap, timed, counted, canceled] = ['smoking', 'dead-hang', 'creative-writing', 'deep-squat'].map((id) =>
    habitons.find((h) => h.habitId === id),
  );
  const bad: [Row | undefined, Row][] = [
    [tap, { duration: 300 }],
    [tap, { onTarget: false }],
    [tap, { day: null }],
    [timed, { count: 1, unit: 'hang' }],
    [timed, { duration: 0 }],
    [timed, { status: 'partial' }],
    [timed, { onTarget: 'partial' }],
    [counted, { unit: null }],
    [counted, { count: null }],
    [counted, { puck: 'Kitchen' }],
    [canceled, { duration: 38 }],
    [canceled, { onTarget: false }],
  ];
  for (const [row, change] of bad) refuses('Habiton', { ...row, ...change });
  const { loggedAt: _, ...incomplete }: Row = tap ?? {};
  refuses('Habiton', incomplete);
});

// Progress once more, by somebody who has only read contract/data.md and the other two tables.
const WEEKDAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
const add = (numbers: (number | null)[]) => numbers.reduce((sum: number, n) => sum + (n ?? 0), 0);
function rowOf(h: Habit, period: Period, start: string, end: string): Row {
  const mine = habitons.filter((x) => x.habitId === h.habitId && x.status === 'finished');
  const counting = (from: string, to: string) => mine.filter((x) => x.day >= from && x.day <= to && x.onTarget !== false).length;
  const here = mine.filter((x) => x.day >= start && x.day <= end);
  const done = counting(start, end);
  const goal = h.days && !h.days.split(' ').includes(WEEKDAYS[weekday(start) - 1]) ? null : h.goal;
  const reached = h.aim === 'break' ? done <= Number(goal) : counting(h.every ? addDays(end, 1 - h.every) : start, end) >= Number(goal);
  const open = end >= TODAY && reached === (h.aim === 'break');
  return {
    ...{ habitId: h.habitId, habit: h.habit, domain: h.domain, kind: h.kind, aim: h.aim, period, start },
    ...{ done, attempts: here.length - done, goal, onTarget: goal === null || open ? null : reached },
    duration: ['countdown', 'stopwatch', 'interval'].includes(String(h.trackMode)) ? add(here.map((x) => x.duration)) : null,
    count: h.trackMode === 'count' ? add(here.filter((x) => x.unit === h.unit).map((x) => x.count)) : null,
    unit: h.unit,
  };
}
function progressOf(h: Habit): Row[] {
  const period = h.period ?? 'day';
  const rows: Row[] = [];
  for (let start = periodStart(h.since, period); start <= (h.until ?? TODAY); ) {
    let next = addDays(start, 1);
    while (periodStart(next, period) === start) next = addDays(next, 1);
    rows.push(rowOf(h, period, start, addDays(next, -1)));
    start = next;
  }
  return rows;
}

test('progress follows from habitons and habits alone', () => {
  assert.deepEqual(progress, habits.flatMap(progressOf));
});

test('progress answers what a single habiton cannot', () => {
  const of = (habitId: string, field = 'onTarget') => progress.filter((p) => p.habitId === habitId).map((p) => p[field]);
  assert.deepEqual(of('drink-water', 'done'), [8, 6, 0], 'a day without water is a 0, not a gap');
  assert.deepEqual(of('drink-water'), [true, false, null], 'today can still work out');
  assert.deepEqual(of('smoking'), [false], 'two in a week, one was the limit');
  assert.deepEqual(of('swearing'), [true, true, null], 'within the limit, and today is not over');
  assert.deepEqual([of('dead-hang', 'done'), of('dead-hang', 'attempts'), of('dead-hang', 'duration')], [[1], [2], [43 + 180 + 120]]);
  assert.deepEqual(of('creative-writing'), [false, true, false, null]);
  assert.deepEqual(
    [of('deep-squat', 'done'), of('deep-squat', 'attempts')],
    [
      [0, 0],
      [0, 0],
    ],
    'canceled counts for nothing',
  );
  assert.deepEqual(
    [of('migraine', 'done'), of('migraine')],
    [
      [1, 0, 0, 0],
      [null, null, null, null],
    ],
  );
  assert.deepEqual(of('deep-work', 'goal'), [1, 1, null, null], 'nothing is due at the weekend');
  assert.deepEqual(of('water-the-plants'), [false, false, false, false, true, true], 'every third day');
  assert.deepEqual(of('read', 'start'), ['2026-12-31', '2027-01-01'], 'it ends in the archive');
});

// And now the real thing: the same habits and habitons in a database, and out again.
const NAMES = ['Kitchen', 'Desk', 'Bathroom', 'Fridge', 'Suitcase'];
const idOf = (name: Cell) => (name ? String(name).toLowerCase() : null);
function goalOf(h: Habit): shared.Goal | null {
  if (h.goal === null || !h.period) return null;
  const days = h.days && { days: h.days.split(' ').map((d) => WEEKDAYS.indexOf(d) + 1) };
  return { times: h.goal, period: h.period, ...days, ...(h.every && { every: h.every }), ...(h.aim === 'break' && { atMost: true }) };
}
test('the server gives away exactly these tables', () => {
  clock.set(TODAY, '11:00');
  const s = freshStore();
  const { capabilities } = example('announce-request').device;
  importSetup(s, USER, {
    settings: { language: 'en', timezone: 'Europe/Berlin' },
    pucks: NAMES.map((name) => ({ id: name.toLowerCase(), name, board: 'sim', capabilities })),
    habits: habits.map((h) => ({
      ...habit({ name: String(h.habit), kind: String(h.kind), mode: String(h.trackMode), unit: h.unit as string | null, goal: goalOf(h) }),
      ...{ id: h.habitId, created: h.since, ...(h.until && { archived: true, archivedOn: h.until }) },
    })),
    habitons: habitons.map(({ habit: _, domain: __, kind: ___, aim: ____, ...h }) => {
      const puck = h.source === 'puck' ? (idOf(h.puck) ?? 'gone') : null;
      return { ...h, puck } as unknown as shared.Habiton;
    }),
  });
  const out = { habitons: habitonRows(s, USER), habits: habitRows(s, USER), progress: progressRows(s, USER) };
  assert.deepEqual(out, { habitons, habits, progress });
  const csv = (name: string) => read(`contract/examples/data/${name}.csv`);
  assert.equal(asCsv(HABITON_FIELDS, out.habitons), csv('habitons'));
  assert.equal(asCsv(HABIT_FIELDS, out.habits), csv('habits'));
  assert.equal(asCsv(PROGRESS_FIELDS, out.progress), csv('progress'));
  const weekend = progressRows(s, USER, { from: '2027-01-02' });
  assert.deepEqual(
    weekend,
    progress.filter((p) => String(p.start) >= '2027-01-02'),
  );
});
