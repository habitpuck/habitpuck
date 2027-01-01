import assert from 'node:assert/strict';
import { test } from 'node:test';
import { posixTimezone } from '../server/timezone.ts';
import { localDay, localIso } from '../shared/calendar.ts';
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

test('a limit: finished periods that stayed within it', () => {
  clock.set('2026-10-01');
  const s = freshStore();
  const monthly = s.habits.save(
    USER,
    habit({ name: 'Alcohol', mode: 'check', target: null, goal: { times: 1, period: 'month', atMost: true } }),
  );
  const never = s.habits.save(
    USER,
    habit({ name: 'Scrolling', mode: 'check', target: null, goal: { times: 0, period: 'day', atMost: true } }),
  );
  done(s, monthly, '2026-11-13', 1, null);
  done(s, never, '2026-12-27', 1, null);
  clock.set('2026-12-31');
  assert.equal(progress(s, monthly).streak, 2, 'October and November, December is not over');
  assert.equal(progress(s, never).streak, 3, 'the 28th to the 30th');
  assert.equal(progress(s, never).lastCompleted, '2026-12-27');
  done(s, monthly, '2026-12-11', 1, null);
  assert.equal(progress(s, monthly).streak, 2, 'once is still within the limit');
  done(s, monthly, '2026-12-12', 1, null);
  assert.deepEqual([progress(s, monthly).completions, progress(s, monthly).streak], [2, 0]);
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
  assert.deepEqual([progress(s, dance).completions, progress(s, dance).streak], [1, 0], 'no goal, no streak');
});

test('streaks: open day, weekdays, changed goals, summer time', () => {
  clock.set('2027-03-22');
  const s = freshStore();
  const daily = s.habits.save(USER, habit({ name: 'Daily' }));
  const work = s.habits.save(USER, habit({ name: 'Workdays', goal: { times: 1, period: 'day', days: [1, 2, 3, 4, 5] } }));
  for (const d of ['22', '23', '24', '25', '26', '27', '28']) done(s, daily, `2027-03-${d}`);
  for (const d of ['22', '23', '24', '25', '26']) done(s, work, `2027-03-${d}`);
  clock.set('2027-03-29'); // Monday after the change to summer time
  assert.equal(progress(s, daily).streak, 7);
  assert.equal(progress(s, work).streak, 5);
  s.habits.save(USER, habit({ name: 'Daily', goal: { times: 2, period: 'day' } }), daily);
  assert.equal(progress(s, daily).streak, 7, 'past days keep the old goal');
  done(s, daily, '2027-03-29');
  assert.equal(progress(s, daily).streak, 7);
  done(s, daily, '2027-03-29');
  assert.equal(progress(s, daily).streak, 8);
  clock.set('2027-03-31');
  assert.equal(progress(s, daily).streak, 0, 'a missed day ends it');
});

test('every few days: in time keeps the streak, late starts again', () => {
  clock.set('2027-01-04');
  const s = freshStore();
  const plants = s.habits.save(USER, habit({ name: 'Water the plants', goal: { times: 1, period: 'day', every: 3 } }));
  assert.equal(progress(s, plants).streak, 0);
  for (const day of ['04', '07', '09']) done(s, plants, `2027-01-${day}`); // the last one early
  clock.set('2027-01-12');
  assert.deepEqual([progress(s, plants).streak, progress(s, plants).lastCompleted], [3, '2027-01-09'], 'due today, still intact');
  clock.set('2027-01-13');
  assert.equal(progress(s, plants).streak, 0, 'due yesterday');
  done(s, plants, '2027-01-13');
  assert.equal(progress(s, plants).streak, 1);
});

test('from every few days to daily: the days before do not count as daily', () => {
  clock.set('2027-01-04');
  const s = freshStore();
  const id = s.habits.save(USER, habit({ goal: { times: 1, period: 'day', every: 3 } }));
  done(s, id, '2027-01-04');
  clock.set('2027-01-05');
  s.habits.save(USER, habit(), id);
  done(s, id, '2027-01-05');
  assert.equal(progress(s, id).streak, 1);
});
