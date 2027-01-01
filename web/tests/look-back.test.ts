// What the calendar of a habit shows for each day, and where somebody is in the web app.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { GoalRow } from '../shared/progress.ts';
import type { Habit, Session } from '../ui/src/common/api.ts';
import { lookBack } from '../ui/src/habits/look-back.ts';
import { parseRoute } from '../ui/src/route.ts';
import { habit } from './helpers.ts';

const own = (x: Partial<Habit> = {}): Habit => ({ ...(habit() as Habit), id: 'a', archived: false, ...x });
const set = (day: string, x: Partial<Session> = {}) =>
  ({ habitId: 'a', day, value: 60, target: 60, finished: true, mode: 'countdown', unit: null, ...x }) as Session;
/** As if it had always had the goal of today. */
const since = (h: Habit): GoalRow[] => [{ from: '2026-01-01', sets: h.sets, goal: h.goal }];
const states = (h: Habit, sessions: Session[], goals = since(h)) =>
  lookBack(h, goals, sessions, '2027-01-01', '2027-01-03').days.map((d) => d.state);

test('a day is done, not quite done, or empty', () => {
  const sessions = [set('2027-01-01'), set('2027-01-02', { value: 40 }), set('2027-01-03', { habitId: 'b' })];
  assert.deepEqual(states(own(), sessions), ['full', 'part', 'none']);
  const r = lookBack(own(), since(own()), sessions, '2027-01-01', '2027-01-03');
  assert.deepEqual([r.full, r.times, r.total], [1, 1, 60], 'what was too short does not add up');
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

test('every day is judged by the goal it had then', () => {
  const now = own({ goal: { times: 3, period: 'day' } });
  const goals: GoalRow[] = [
    { from: '2027-01-02', sets: 1, goal: { times: 1, period: 'day' } },
    { from: '2027-01-03', sets: 1, goal: now.goal },
  ];
  const daily = [set('2027-01-01'), set('2027-01-02'), set('2027-01-03')];
  assert.deepEqual(states(now, daily, goals), ['full', 'full', 'part'], 'before the first goal, any time is enough');

  const avoided = own({ goal: { times: 1, period: 'month', atMost: true } });
  const turned: GoalRow[] = [goals[0], { from: '2027-01-03', sets: 1, goal: avoided.goal }];
  const r = lookBack(avoided, turned, daily, '2027-01-01', '2027-01-03');
  assert.deepEqual(
    r.days.map((d) => d.avoid),
    [false, false, true],
  );
  assert.equal(r.full, 1, 'what was done before is not something that happened');
});

test('only adds up what was recorded in the same way', () => {
  const pages = own({ mode: 'count', unit: 'pages' });
  const sessions = [set('2027-01-01', { mode: 'count', unit: 'pages', value: 20, target: null }), set('2027-01-02', { value: 600 })];
  assert.equal(lookBack(pages, since(pages), sessions, '2027-01-01', '2027-01-03').total, 20);
});

test('the address says where somebody is, and nonsense leads to the start', () => {
  assert.deepEqual(parseRoute('#habit/floss'), { page: 'habit', id: 'floss', y: 0 });
  assert.deepEqual(parseRoute('#log'), { page: 'log', id: '', y: 0 });
  for (const hash of ['', '#', '#nonsense/x']) assert.deepEqual(parseRoute(hash), { page: 'puck', id: '', y: 0 });
});
