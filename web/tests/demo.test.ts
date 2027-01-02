// The made-up year must keep its promises, because the views of the past are tested with it.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { demoYear, fillDemo } from '../server/demo.ts';
import { daysBetween, weekday } from '../shared/calendar.ts';
import { counts } from '../shared/progress.ts';
import { clock, example, freshStore, matches, progress, USER } from './helpers.ts';

const daysOf = (habit: string) =>
  demoYear()
    .filter((x) => x.habit === habit)
    .map((x) => x.endedAt.slice(0, 10));

test('the year is the same every time', () => {
  assert.deepEqual(demoYear(), demoYear());
  assert.equal(new Set(demoYear().map((x) => x.id)).size, demoYear().length);
});

test('300 days of writing, 1000 words each', () => {
  assert.equal(new Set(daysOf('writing')).size, 300);
  assert.ok(demoYear().every((x) => x.habit !== 'writing' || x.count === 1000));
});

test('250 days of planking, 213 of them successful', () => {
  const planks = demoYear().filter((x) => x.habit === 'plank');
  assert.equal(new Set(daysOf('plank')).size, 250);
  assert.equal(planks.filter(counts).length, 213);
  assert.ok(
    planks.some((x) => (x.duration ?? 0) < 60) && planks.some((x) => x.duration === 60 && !x.onTarget),
    'both ways of not making it',
  );
});

test('29 days of meditation, most of them in two months', () => {
  const days = daysOf('meditation');
  assert.equal(new Set(days).size, 29);
  assert.equal(days.filter((d) => ['01', '11'].includes(d.slice(5, 7))).length, 21);
});

test('stretching every second or third day, at most two days in a row', () => {
  const days = daysOf('stretch');
  const gaps = days.slice(1).map((d, i) => daysBetween(days[i], d));
  assert.deepEqual([...new Set(gaps)].sort(), [1, 2, 3]);
  assert.ok(!gaps.some((g, i) => g === 1 && gaps[i + 1] === 1));
});

test('alcohol on nine Fridays and Saturdays', () => {
  const days = daysOf('alcohol');
  assert.equal(days.length, 9);
  assert.ok(days.every((d) => [5, 6].includes(weekday(d))));
});

test('without a goal: coffee on most days, piano on most Sundays', () => {
  assert.equal(new Set(daysOf('coffee')).size, 318);
  const piano = daysOf('piano').map(weekday);
  assert.deepEqual([piano.filter((d) => d === 7).length, piano.filter((d) => d === 3).length, piano.length], [46, 14, 60]);
});

test('fills an empty database once', () => {
  clock.set('2027-01-01');
  const s = freshStore();
  fillDemo(s, USER);
  fillDemo(s, USER);
  assert.equal(s.log.list(USER).length, demoYear().length);
  assert.equal(s.settings.today(USER), '2027-01-01', 'the clock is back to normal');
  for (const { id: _, pucks: __, created, ...h } of s.habits.all(USER)) {
    matches('HabitDefinition', h);
    assert.equal(created, '2026-01-01', 'as old as the year');
  }
  assert.equal(progress(s, 'alcohol').lastCompleted, '2026-12-26');
  const levels = s.log.levels(USER);
  assert.equal(levels.alcohol.percent, 33, 'twice in December is more than once a month');
  assert.equal(levels['shoulder-stretch'].percent, 100, 'never later than every third day');
  assert.ok(levels.plank.withAttempts > levels.plank.percent, 'some of them did not work out');
});

test('the test puck belongs to the first browser, a second one has to ask', () => {
  const s = freshStore();
  fillDemo(s, USER);
  assert.deepEqual(
    s.pucks.all(USER).map((p) => [p.name, p.linked]),
    [['Test puck', false]],
  );
  const { device } = example('announce-request');
  const hello = (n: number) => ({ announceId: `00000000-0000-4000-8000-00000000000${n}`, code: '1234', device });
  const answer = s.pucks.lend(USER, hello(1));
  assert.equal(answer?.status, 'accepted');
  assert.deepEqual(s.pucks.lend(USER, hello(2)), undefined);
  assert.deepEqual(s.pucks.announcements(), [], 'nobody has to be added by hand');
  const [puck] = s.pucks.all(USER);
  assert.deepEqual([puck.name, puck.linked], ['Test puck', true]);
});
