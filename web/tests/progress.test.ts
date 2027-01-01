import assert from 'node:assert/strict';
import { test } from 'node:test';
import { posixTimezone } from '../server/timezone.ts';
import { addDays, daysBetween, localDay, localIso, weekday } from '../shared/calendar.ts';
import { canFallShort, type Days, levelOf, levelStart, recentLevel, tallyOf } from '../shared/progress.ts';
import type { Goal, HabitInput } from '../shared/types.ts';
import { clock, done, freshStore, habit, progress, USER } from './helpers.ts';

test('time zones become POSIX rules', () => {
  assert.equal(posixTimezone('Europe/Berlin', 2027), '<+01>-1<+02>,M3.5.0,M10.5.0/3');
  assert.equal(posixTimezone('Europe/Helsinki', 2027), '<+02>-2<+03>,M3.5.0/3,M10.5.0/4');
  assert.equal(posixTimezone('America/New_York', 2027), '<-05>5<-04>,M3.2.0,M11.1.0');
  assert.equal(posixTimezone('Asia/Kolkata', 2027), '<+0530>-5:30');
  assert.equal(posixTimezone('Australia/Sydney', 2027), '<+10>-10<+11>,M10.1.0,M4.1.0/3');
  assert.equal(posixTimezone('Australia/Lord_Howe', 2027), '<+1030>-10:30<+11>-11,M10.1.0,M4.1.0');
  assert.equal(posixTimezone('UTC', 2027), '<+00>0');
});

test('a day begins where the user lives', () => {
  const midnight = new Date('2026-12-31T23:30:00Z');
  assert.equal(localDay(midnight, 'Europe/Berlin'), '2027-01-01');
  assert.equal(localIso(midnight, 'America/St_Johns'), '2026-12-31T20:00:00-03:30');
});

test('a missed target is stored but does not count', () => {
  clock.set('2027-01-20');
  const s = freshStore();
  const id = s.habits.save(USER, habit({ mode: 'stopwatch' }));
  done(s, id, '2027-01-20', 40);
  assert.equal(progress(s, id).completions, 0);
  assert.equal(s.log.list(USER).length, 1);
  done(s, id, '2027-01-20', 63);
  assert.equal(progress(s, id).completions, 1);
});

test('a limit: how often it happened in this period, and when last', () => {
  clock.set('2026-12-31');
  const s = freshStore();
  const goal = { times: 1, period: 'month' as const, atMost: true as const };
  const id = s.habits.save(USER, habit({ name: 'Alcohol', mode: 'check', target: null, goal }));
  for (const day of ['2026-11-13', '2026-12-11', '2026-12-12']) done(s, id, day, 1, null);
  assert.deepEqual([progress(s, id).completions, progress(s, id).lastCompleted], [2, '2026-12-12']);
});

test('sets and weekly goals', () => {
  clock.set('2027-01-20');
  const s = freshStore();
  const push = s.habits.save(USER, habit({ name: 'Push-ups', mode: 'count', target: 10, sets: 3, goal: { times: 2, period: 'week' } }));
  const dance = s.habits.save(USER, habit({ name: 'Dance', goal: null }));
  for (let i = 0; i < 3; i++) done(s, push, '2027-01-18', 10, 10);
  for (let i = 0; i < 2; i++) done(s, push, '2027-01-19', 10, 10); // two sets left over, they expire
  done(s, push, '2027-01-20', 10, 10);
  const { completions, setsToday, periodStart, lastCompleted } = progress(s, push);
  assert.deepEqual(
    { completions, setsToday, periodStart, lastCompleted },
    { completions: 1, setsToday: 1, periodStart: '2027-01-18', lastCompleted: '2027-01-18' },
  );
  done(s, dance, '2027-01-20');
  assert.deepEqual([progress(s, dance).completions, s.log.levels(USER)[dance].full], [1, 1], 'no goal, only days');
});

const TODAY = '2027-03-31'; // a Wednesday
const FROM = '2027-03-02'; // 30 days, today included
const range = (from: string, to: string, step = 1) =>
  Array.from({ length: Math.floor(daysBetween(from, to) / step) + 1 }, (_, i) => addDays(from, i * step));
/** Every set reached its target. */
const only = (done: Days) => ({ done, tried: done });
const level = (goal: Goal | null, days: string[], from = FROM) => {
  const { percent, periods } = recentLevel(only(new Map(days.map((d) => [d, 1]))), goal, from, TODAY);
  return { percent, periods };
};
const daily: Goal = { times: 1, period: 'day' };

test('level: what was done, divided by what was due', () => {
  assert.deepEqual(level(daily, range(FROM, TODAY)), { percent: 100, periods: 30 });
  assert.deepEqual(level(daily, range(FROM, '2027-03-30')), { percent: 100, periods: 29 }, 'today is still open');
  assert.deepEqual(level(daily, range('2027-03-29', TODAY)), { percent: 10, periods: 30 }, 'three days are not a habit yet');
  assert.equal(level(daily, []).percent, 0);
  assert.equal(level(daily, range('2027-01-02', '2027-03-30'), '2027-01-01').percent, 99, 'almost all is not all');
});

test('level: parts of a day count, more than the goal does not', () => {
  const glasses: Goal = { times: 8, period: 'day' };
  const day = (n: number) => new Map(range(FROM, '2027-03-30').map((d) => [d, n]));
  assert.equal(recentLevel(only(day(6)), glasses, FROM, TODAY).percent, 75);
  assert.equal(recentLevel(only(day(12)), glasses, FROM, TODAY).percent, 100);
  const half = new Map(range(FROM, '2027-03-30').map((d, i) => [d, i % 2 ? 16 : 0]));
  assert.equal(recentLevel(only(half), glasses, FROM, TODAY).percent, 48, 'twice as much does not make up for nothing');
});

test('level: weekdays, weeks and every few days', () => {
  const work: Goal = { ...daily, days: [1, 2, 3, 4, 5] };
  const weekdays = range(FROM, '2027-03-30').filter((d) => weekday(d) < 6);
  assert.deepEqual(level(work, weekdays), { percent: 100, periods: 21 });

  const week: Goal = { times: 3, period: 'week' };
  // The week of the first day counts as a whole, this one is not decided.
  assert.deepEqual(level(week, range('2027-03-01', '2027-03-28', 2)), { percent: 100, periods: 4 });
  assert.equal(level(week, ['2027-03-22', '2027-03-23']).percent, 17);

  const third: Goal = { ...daily, every: 3 };
  assert.equal(level(third, range('2027-03-01', TODAY, 3)).percent, 100);
  assert.equal(level(third, range('2027-02-28', TODAY, 4)).percent, 76, 'every four days instead of three');
});

test('level: a habit to avoid is one as far as it goes over the limit', () => {
  const never: Goal = { times: 0, period: 'day', atMost: true };
  assert.equal(level(never, range(FROM, TODAY)).percent, 100, 'sugar, every day');
  assert.equal(level(never, []).percent, 0);
  const monthly: Goal = { times: 1, period: 'month', atMost: true };
  assert.deepEqual(level(monthly, ['2027-02-05', '2027-02-06', '2027-03-05']), { percent: 33, periods: 3 }, 'at least three months');
  assert.deepEqual(level(monthly, ['2027-03-05', '2027-03-06']), { percent: 33, periods: 3 }, 'this month is over the limit already');
});

test('level: without a goal it is on how many days it happened', () => {
  assert.deepEqual(level(null, range(FROM, TODAY, 2)), { percent: 52, periods: 29 });
  assert.deepEqual(level(null, [TODAY]), { percent: 3, periods: 30 }, 'today counts once it has happened');
});

test('level: attempts are a number of their own', () => {
  const sets = range(FROM, '2027-03-30').map((day, i) => ({ day, all: i % 3 ? 1 : 0, counted: i % 3 === 1 ? 1 : 0 }));
  const { percent, withAttempts, full } = recentLevel(tallyOf(sets, 1), daily, FROM, TODAY);
  assert.deepEqual([percent, withAttempts, full], [34, 66, 10]);
  const rounds = tallyOf([{ day: TODAY, all: 2, counted: 2 }], 3);
  assert.deepEqual([rounds.done.get(TODAY), rounds.tried.get(TODAY)], [0, 1], 'two of three rounds are an attempt');
  const once = tallyOf([{ day: TODAY, all: 3, counted: 1 }], 1);
  assert.equal(recentLevel(once, daily, TODAY, TODAY).withAttempts, 100, 'it does not matter how many it took');
});

test('attempts only where somebody can fall short', () => {
  const can = (x: Partial<HabitInput>) => canFallShort(habit({ mode: 'check', target: null, ...x }));
  assert.deepEqual([can({}), can({ mode: 'count', target: 5 }), can({ sets: 3 }), can({ mode: 'interval' })], [false, true, true, true]);
  assert.equal(can({ mode: 'count', target: 5, goal: null }), false);
});

test('level: a span that is over, and a week belongs to where it ends', () => {
  const march = { from: '2027-03-01', to: '2027-03-31', today: '2027-06-01' };
  const all = only(new Map(range('2027-03-01', '2027-03-30').map((d) => [d, 1])));
  assert.deepEqual([levelOf(all, daily, march).percent, levelOf(all, daily, march).periods], [97, 31], 'the last day is not open any more');
  const week: Goal = { times: 1, period: 'week' };
  assert.equal(levelOf(all, week, march).periods, 4, 'the last one ends in April');
  assert.equal(levelOf(all, week, { ...march, from: '2027-04-01', to: '2027-04-30' }).periods, 4);
  assert.equal(levelOf(all, daily, { from: TODAY, to: TODAY, today: TODAY }).periods, 0, 'nothing decided yet');
});

test('level: whoever asks for the log knows how far back it matters', () => {
  const monthly: Goal = { times: 1, period: 'month' };
  const goals: Goal[] = [daily, monthly, { times: 2, period: 'week' }, { ...daily, every: 3 }];
  assert.deepEqual(
    goals.map((g) => levelStart(g, FROM, TODAY)),
    ['2027-03-02', '2026-12-01', '2027-03-01', '2027-02-28'],
  );
});

test('the past is read with the habit of today', () => {
  clock.set(TODAY);
  const s = freshStore();
  const id = s.habits.save(USER, habit());
  for (const day of ['2027-03-03', '2027-03-10', '2027-03-17', '2027-03-24', TODAY]) done(s, id, day);
  assert.equal(s.log.levels(USER)[id].percent, 17, 'five of thirty days');
  s.habits.save(USER, habit({ goal: { times: 1, period: 'week' } }), id);
  assert.equal(s.log.levels(USER)[id].percent, 100, 'once a week, all along');
  s.habits.save(USER, habit({ target: 90 }), id);
  assert.equal(s.log.levels(USER)[id].percent, 17, 'what was done stays done');
});
