// What the calendar of a habit shows for each day, and where somebody is in the web app.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Habit, Habiton } from '../ui/src/common/api.ts';
import { daysFor, lookBack, together, yearSpan } from '../ui/src/habits/look-back.ts';
import { parseRoute } from '../ui/src/route.ts';
import { habit } from './helpers.ts';

const own = (x: Partial<Habit> = {}): Habit => ({ ...(habit() as Habit), id: 'a', created: '2027-01-01', archived: false, ...x });
const set = (day: string, x: Partial<Habiton> = {}) =>
  ({ habitId: 'a', day, duration: 60, count: null, unit: null, onTarget: true, status: 'finished', ...x }) as Habiton;
const SPAN = { from: '2027-01-01', to: '2027-01-03', today: '2027-01-03' };
const states = (h: Habit, habitons: Habiton[]) => lookBack(h, habitons, SPAN).days.map((d) => d.state);

test('a day is done, not quite done, or empty', () => {
  const habitons = [set('2027-01-01'), set('2027-01-02', { duration: 40, onTarget: false }), set('2027-01-03', { habitId: 'b' })];
  assert.deepEqual(states(own(), habitons), ['full', 'part', 'none']);
  const r = lookBack(own(), habitons, SPAN);
  assert.deepEqual([r.full, r.part, r.of], [1, 1, 2], 'today is still open');
  assert.deepEqual([r.times, r.total], [1, 100], 'once, but the 40 seconds did happen');
  assert.deepEqual([r.level.percent, r.level.withAttempts], [50, 100]);
});

test('called off is not even an attempt', () => {
  const off = set('2027-01-01', { status: 'canceled', duration: null, onTarget: null });
  assert.deepEqual(states(own(), [off]), ['none', 'none', 'none']);
  assert.equal(lookBack(own(), [off], SPAN).total, 0);
});

test('a goal of several times a day needs them all', () => {
  const twice = [set('2027-01-01'), set('2027-01-02'), set('2027-01-02')];
  assert.deepEqual(states(own({ goal: { times: 2, period: 'day' } }), twice), ['part', 'full', 'none']);
  assert.deepEqual(
    states(own({ goal: { times: 2, period: 'week' } }), twice),
    ['full', 'full', 'none'],
    'a week is not a matter of one day',
  );
});

test('every day is judged by the habit of today', () => {
  const daily = [set('2026-12-31'), set('2027-01-01'), set('2027-01-02'), set('2027-01-03')];
  assert.deepEqual(states(own({ goal: { times: 3, period: 'day' } }), daily), ['part', 'part', 'part']);
  const avoided = own({ goal: { times: 1, period: 'month', atMost: true } });
  const r = lookBack(avoided, daily, SPAN);
  assert.deepEqual([r.full, r.times, r.total], [3, 3, 180], 'the day before the first one is only there for the level');
  assert.deepEqual([r.level.percent, r.level.periods], [33, 3]);
});

test('without a goal, weeks count next to days', () => {
  const r = lookBack(own({ goal: null }), [set('2026-12-16'), set('2026-12-31'), set('2027-01-02')], SPAN);
  assert.deepEqual([r.full, r.of], [1, 2]);
  assert.deepEqual([r.weeks.full, r.weeks.periods], [2, 3], 'this week and two before');
});

test('month by month, and a year begins with the first habiton', () => {
  const daily = own({ goal: { times: 1, period: 'day' } });
  const habitons = ['2026-11-20', '2026-11-21', '2026-12-31', '2027-01-01'].map((d) => set(d));
  const span = yearSpan(2026, '2026-11-20', '2027-01-03');
  assert.deepEqual(span, { from: '2026-11-01', to: '2026-12-31', today: '2027-01-03' });
  const r = lookBack(daily, habitons, span, true);
  assert.deepEqual(
    r.months.map((m) => [m.start, m.days.length, m.level.percent]),
    [
      ['2026-11-01', 30, 7],
      ['2026-12-01', 31, 3],
    ],
  );
  assert.deepEqual([r.full, r.of, r.total], [3, 61, 180], 'January is another year');
  assert.equal(yearSpan(2027, '2026-11-20', '2027-01-03').from, '2027-01-01');
  assert.equal(yearSpan(2027, null, '2027-01-03').to, '2027-01-03');
});

test('two habits: on how many days they come together', () => {
  const span = { from: '2027-01-01', to: '2027-01-20', today: '2027-01-20' };
  const days = (id: string, pick: (n: number) => boolean) =>
    daysFor(
      own({ id }),
      Array.from({ length: 20 }, (_, i) => i + 1)
        .filter(pick)
        .map((n) => set(`2027-01-${String(n).padStart(2, '0')}`, { habitId: id })),
      span,
    );
  const a = days('a', (n) => n <= 10);
  assert.deepEqual(
    together(
      a,
      days('b', (n) => n <= 8 || n > 18),
      span.today,
    ),
    { with: 80, without: 11 },
    'today is left out',
  );
  assert.equal(
    together(
      days('a', (n) => n < 4),
      a,
      span.today,
    ),
    null,
    'three days say nothing',
  );
});

test('words to words: what was counted in another unit does not add up', () => {
  const pages = own({ mode: 'count', unit: 'pages' });
  const count = (day: string, unit: string) => set(day, { duration: null, count: 20, unit, onTarget: null });
  const habitons = [count('2027-01-01', 'pages'), count('2027-01-02', 'words'), count('2027-01-03', 'times')];
  assert.equal(lookBack(pages, habitons, SPAN).total, 20);
  assert.equal(lookBack(own({ mode: 'count', unit: null }), habitons, SPAN).total, 20, 'without a word for it, it is times');
});

test('the address says where somebody is, and nonsense leads to the start', () => {
  assert.deepEqual(parseRoute('#habit/floss'), { page: 'habit', id: 'floss', y: 0 });
  assert.deepEqual(parseRoute('#log'), { page: 'log', id: '', y: 0 });
  for (const hash of ['', '#', '#nonsense/x']) assert.deepEqual(parseRoute(hash), { page: 'puck', id: '', y: 0 });
});
