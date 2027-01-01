// What the calendar of a habit shows for each day, and where somebody is in the web app.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Habit, Session } from '../ui/src/common/api.ts';
import { daysFor, lookBack, together, yearSpan } from '../ui/src/habits/look-back.ts';
import { parseRoute } from '../ui/src/route.ts';
import { habit } from './helpers.ts';

const own = (x: Partial<Habit> = {}): Habit => ({ ...(habit() as Habit), id: 'a', archived: false, ...x });
const set = (day: string, x: Partial<Session> = {}) =>
  ({ habitId: 'a', day, value: 60, target: 60, finished: true, mode: 'countdown', unit: null, ...x }) as Session;
const SPAN = { from: '2027-01-01', to: '2027-01-03', today: '2027-01-03' };
const states = (h: Habit, sessions: Session[]) => lookBack(h, sessions, SPAN).days.map((d) => d.state);

test('a day is done, not quite done, or empty', () => {
  const sessions = [set('2027-01-01'), set('2027-01-02', { value: 40 }), set('2027-01-03', { habitId: 'b' })];
  assert.deepEqual(states(own(), sessions), ['full', 'part', 'none']);
  const r = lookBack(own(), sessions, SPAN);
  assert.deepEqual([r.full, r.part, r.of], [1, 1, 2], 'today is still open');
  assert.deepEqual([r.times, r.total], [1, 60], 'what was too short does not add up');
  assert.deepEqual([r.level.percent, r.level.withAttempts], [50, 100]);
});

test('a goal of several times a day, or of several rounds, needs them all', () => {
  const twice = [set('2027-01-01'), set('2027-01-02'), set('2027-01-02')];
  assert.deepEqual(states(own({ goal: { times: 2, period: 'day' } }), twice), ['part', 'full', 'none']);
  assert.deepEqual(states(own({ sets: 2 }), twice), ['part', 'full', 'none']);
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

test('month by month, and a year begins with the first entry', () => {
  const daily = own({ goal: { times: 1, period: 'day' } });
  const sessions = ['2026-11-20', '2026-11-21', '2026-12-31', '2027-01-01'].map((d) => set(d));
  const span = yearSpan(2026, '2026-11-20', '2027-01-03');
  assert.deepEqual(span, { from: '2026-11-01', to: '2026-12-31', today: '2027-01-03' });
  const r = lookBack(daily, sessions, span, true);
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

test('only adds up what was recorded in the same way', () => {
  const pages = own({ mode: 'count', unit: 'pages' });
  const sessions = [set('2027-01-01', { mode: 'count', unit: 'pages', value: 20, target: null }), set('2027-01-02', { value: 600 })];
  assert.equal(lookBack(pages, sessions, SPAN).total, 20);
});

test('the address says where somebody is, and nonsense leads to the start', () => {
  assert.deepEqual(parseRoute('#habit/floss'), { page: 'habit', id: 'floss', y: 0 });
  assert.deepEqual(parseRoute('#log'), { page: 'log', id: '', y: 0 });
  for (const hash of ['', '#', '#nonsense/x']) assert.deepEqual(parseRoute(hash), { page: 'puck', id: '', y: 0 });
});
