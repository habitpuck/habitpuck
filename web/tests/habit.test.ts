// The logic of the web app that needs no page.
import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import type { Level } from '../shared/progress.ts';
import { kinds } from '../ui/generated/library.ts';
import type { Habit, HabitInput, Progress } from '../ui/src/common/api.ts';
import {
  ago,
  amount,
  amountText,
  goalText,
  kindText,
  levelNote,
  levelOfText,
  levelOfYear,
  limitText,
  longDay,
  remindText,
  resultText,
  setLanguage,
  signalText,
  standingText,
  stepsText,
  t,
  targetText,
  trackText,
} from '../ui/src/common/text.ts';
import {
  aimOf,
  cue,
  DOMAINS,
  domainOf,
  goalFor,
  isOnce,
  isToday,
  kindsOf,
  newHabit,
  nextStep,
  planFor,
  planOf,
  RHYTHMS,
  rhythmOf,
  standingOf,
  TABS,
  tabFor,
  tidy,
  withAim,
  withMode,
  withReminder,
  withTarget,
  withTrigger,
  withWay,
} from '../ui/src/habits/habit.ts';

afterEach(() => setLanguage('en'));
const progress = (x: Partial<Progress>): Progress => ({
  id: 'x',
  date: '2027-01-20',
  periodStart: '2027-01-20',
  completions: 0,
  lastCompleted: null,
  ...x,
});
const level = (percent: number, withAttempts = percent): Level => ({ percent, withAttempts, periods: 30, full: 25 });
const known = (id: string, name: string): Habit => ({ ...newHabit(), id, name, created: '2027-01-01' });

test('every kind belongs to one domain, and every domain has one', () => {
  assert.equal(DOMAINS.flatMap(kindsOf).length, Object.keys(kinds).length);
  assert.equal(domainOf('stretch'), 'body');
  // Nobody has to lie about what their habit is.
  for (const d of DOMAINS) assert.match(kindsOf(d).at(-1) ?? '', /^other/, d);
  assert.deepEqual([kindText({ kind: 'otherBody' }), kindText({ kind: 'other' })], ['Body', 'Other']);
});

test('a rhythm becomes a goal and is recognised again', () => {
  for (const r of RHYTHMS) assert.equal(rhythmOf(goalFor(r)), r);
});

test('track alone is enough: a new habit has no target and no reminder', () => {
  const h = newHabit();
  assert.deepEqual([h.goal, h.trigger, h.reminder, aimOf(h.goal)], [null, null, null, 'none']);
  assert.deepEqual([trackText(h), targetText(h), remindText(h)], ['Tick off', '', '']);
  const on = withReminder(h, true);
  assert.deepEqual(on.reminder, { times: ['18:00'], text: null, signals: ['sound', 'vibration'] });
  assert.equal(withReminder(on, true).reminder, on.reminder, 'nothing changed');
  assert.equal(withReminder(on, false).reminder, null);
});

test('time runs up without a target, and down with one', () => {
  const time = withWay(newHabit(), 'time');
  assert.deepEqual([time.mode, time.endSignals], ['stopwatch', []], 'whoever stops it needs no signal');
  const read = withTarget(time, 900);
  assert.deepEqual([read.mode, read.target, read.endSignals], ['countdown', 900, ['sound', 'vibration']]);
  assert.deepEqual(withTarget({ ...read, endSignals: [] }, 600).endSignals, [], 'a choice stays');
  const rounds = { ...read, sets: 3, stopOnMotion: true };
  assert.deepEqual([withTarget(rounds, null).mode, withTarget(rounds, null).sets], ['stopwatch', 1]);
  assert.equal(withWay(rounds, 'time'), rounds, 'nothing changed');
  const words = withTarget(withWay(rounds, 'count'), 1000);
  assert.deepEqual([words.mode, words.target, words.sets, words.stopOnMotion, words.endSignals], ['count', 1000, 1, false, []]);
  assert.deepEqual(withWay(rounds, 'interval').endSignals, ['sound', 'vibration']);
});

test('by motion is a way of its own, and it can have a limit like ticking off', () => {
  const fridge = withWay(newHabit('nourish'), 'motion');
  assert.deepEqual([fridge.mode, fridge.target, fridge.endSignals, trackText(fridge)], ['motion', null, [], 'On movement']);
  const less = withAim(fridge, 'avoid');
  assert.equal(withWay(less, 'check').goal, less.goal);
  assert.equal(withWay(less, 'time').goal, null);
  assert.deepEqual([isOnce('motion'), isOnce('check'), isOnce('count')], [true, true, false]);
  assert.equal(amount({ mode: 'motion', unit: null }, 1), '');
});

test('an interval timer starts with something that suits the habit', () => {
  assert.equal(withMode(newHabit('mindful'), 'interval').interval?.unit, 'counts');
  assert.equal(planFor('strength').unit, 'seconds');
  assert.equal(planFor('learn').unit, 'minutes');
  assert.equal(withMode(withMode(newHabit(), 'interval'), 'check').interval, null);
  planOf('work').steps[0].length = 1;
  assert.equal(planOf('work').steps[0].length, 20, 'the template stays as it is');
  assert.deepEqual(nextStep(planOf('work').steps), { type: 'work', name: null, length: 5 });
  assert.equal(nextStep([]).type, 'work');
});

test('amounts in words', () => {
  const words = { mode: 'count' as const, unit: 'words' };
  assert.equal(amount(words, 1000), '1000 words');
  assert.equal(amount(words, 12500), '12,500 words');
  assert.equal(amount({ mode: 'count', unit: null }, 20), '20×');
  assert.equal(amount({ mode: 'stopwatch', unit: null }, 1234), '20:34 min');
  assert.equal(amount({ mode: 'check', unit: null }, 1), '');
  const h = (way: 'count' | 'interval' | 'time') => withWay(newHabit('focus'), way);
  assert.equal(amountText({ ...h('count'), target: 1000, unit: 'words' }), '1000 words');
  assert.equal(amountText({ ...h('count'), target: 10, sets: 3, unit: 'cards' }), '3 rounds of 10 cards');
  assert.equal(amountText({ ...h('count'), target: 10, sets: 3 }), '3 rounds of 10');
  assert.equal(amountText(h('time')), '');
  assert.equal(trackText(h('time')), 'Time');
  assert.equal(trackText({ ...h('count'), unit: 'words' }), 'Count words');
  assert.equal(trackText(h('interval')), 'Intervals, 3 rounds of 20 + 5 min');
  assert.equal(stepsText({ ...planOf('box'), rounds: 1 }), '4 + 4 + 4 + 4 counts');
});

test('no target, often enough, or not too often', () => {
  const read = withTrigger(newHabit(), 'after');
  const avoided = withAim(read, 'avoid');
  assert.deepEqual([avoided.goal, avoided.trigger], [{ times: 1, period: 'week', atMost: true }, null]);
  assert.equal(withAim(avoided, 'avoid'), avoided, 'nothing changed');
  assert.deepEqual(withAim(avoided, 'do').goal, goalFor('daily'));
  assert.equal(withAim(avoided, 'none').goal, null);
  assert.equal(withWay(avoided, 'count').goal, null, 'there is no limit to a number');
  assert.equal(targetText(avoided), 'at most once a week');
  assert.equal(targetText({ ...avoided, goal: { times: 0, period: 'day', atMost: true } }), 'not at all');
  const twice = { times: 2, period: 'week' as const, atMost: true as const };
  assert.equal(goalText(twice), 'at most 2 times a week');
  assert.equal(limitText(twice, standingOf(twice, progress({ completions: 3 }), '2027-01-20')), '3× this week');
  const never = { times: 0, period: 'day' as const, atMost: true as const };
  assert.equal(limitText(never, standingOf(never, undefined, '2027-01-20')), '');
  assert.equal(levelNote({ goal: twice, attempts: false }, level(0), 6), 'Last time 6 days ago');
  assert.equal(levelOfYear(twice, '2026'), 'of the weeks of 2026 were over your limit');
  assert.equal(levelOfText(twice, 4), 'of the last 4 weeks were over your limit');
});

test('a cue finds the habit of that name', () => {
  const others = [known('read', 'Read')];
  assert.deepEqual(cue('after', ' read', others), { type: 'after', text: ' read', habitId: 'read' });
  assert.deepEqual(cue('after', 'reading', others), { type: 'after', text: 'reading' });
  assert.deepEqual(cue('whenever', 'read', others), { type: 'whenever', text: 'read' });
  const h: HabitInput = { ...newHabit(), goal: goalFor('daily'), trigger: cue('after', ' read', others) };
  assert.deepEqual(tidy(h, others), { ...h, trigger: { type: 'after', text: 'Read', habitId: 'read' } });
  const plain = tidy({ ...withTarget(withWay(h, 'count'), 50), goal: null }, others);
  assert.deepEqual([plain.target, plain.trigger], [null, null], 'without a goal there is nothing to reach');
});

test('an objection of the server leads to the right tab', () => {
  assert.deepEqual(['kind', 'interval', 'days', 'trigger', 'time'].map(tabFor), ['track', 'track', 'target', 'target', 'remind']);
  assert.equal(tabFor('pucks'), undefined, 'is below the tabs');
  assert.deepEqual(TABS, ['track', 'target', 'remind']);
});

test('how a habit is doing', () => {
  const today = '2027-01-20'; // Wednesday
  const at = (goal: HabitInput['goal'], p: Partial<Progress> = {}) => {
    const s = standingOf(goal, progress(p), today);
    return [s.state, standingText(goal, s), isToday(goal, s)];
  };
  assert.deepEqual(at({ times: 1, period: 'day' }), ['open', 'Open today', true]);
  assert.deepEqual(at({ times: 3, period: 'day' }, { completions: 1 }), ['part', '1 of 3 today', true]);
  assert.deepEqual(at({ times: 1, period: 'day' }, { completions: 1 }), ['done', 'Done today', true]);
  assert.deepEqual(at({ times: 1, period: 'day', days: [1] }), ['off', 'Off today', false]);
  assert.deepEqual(at({ times: 2, period: 'week' }, { completions: 2 }), ['done', 'Done this week', false]);
  assert.deepEqual(at(null, { completions: 2 }), ['free', '2× today', false]);
  const never = { times: 0, period: 'day' as const, atMost: true as const };
  assert.deepEqual(at(never), ['avoid', 'Not so far', false]);
  assert.deepEqual(at(never, { completions: 1, lastCompleted: today }), ['avoid', 'Happened today', false]);
  assert.deepEqual(at(never, { lastCompleted: '2027-01-19' }), ['avoid', 'Last time yesterday', false]);
  assert.deepEqual(at(never, { lastCompleted: '2027-01-08' }), ['avoid', 'Not for 12 days', false]);
  const plants = { times: 1, period: 'day' as const, every: 3 };
  assert.deepEqual(at(plants), ['open', 'Open today', true]);
  assert.deepEqual(at(plants, { lastCompleted: today, completions: 1 }), ['done', 'Done today', true]);
  assert.deepEqual(at(plants, { lastCompleted: '2027-01-18' }), ['done', 'Again tomorrow', false]);
  assert.deepEqual(at(plants, { lastCompleted: '2027-01-17' }), ['open', 'Open today', true]);
  assert.deepEqual(at(plants, { lastCompleted: '2027-01-02' }), ['open', 'Open today', true]);
});

test('track, target and remind in words', () => {
  const h: HabitInput = {
    ...withTarget(withWay(newHabit('stretch'), 'time'), 300),
    sets: 2,
    goal: { times: 1, period: 'day', days: [1, 5] },
    trigger: { type: 'after', text: 'work' },
    reminder: { times: ['08:00', '17:00'], text: null, signals: [] },
  };
  const words = () => [kindText(h), trackText(h), targetText(h), remindText(h)];
  assert.deepEqual(words(), ['Body, Stretching', 'Time', 'Mon Fri, 2 rounds of 5 min, after work', 'at 08:00 and 17:00']);
  assert.equal(kindText(newHabit()), 'Other');
  assert.equal(goalText({ times: 3, period: 'day', days: [1] }), 'Mon, 3 times a day');
  assert.equal(signalText([]), 'visually');
  const weekly = { times: 1, period: 'week' as const };
  assert.equal(levelNote({ goal: weekly, attempts: false }, level(87), 1), '');
  assert.equal(levelNote({ goal: weekly, attempts: true }, level(60, 87), 1), '87% with attempts');
  assert.equal(levelNote({ goal: null, attempts: false }, level(83), 0), 'on 25 of 30 days');
  assert.equal(levelNote({ goal: weekly, attempts: false }, level(0), 45), 'Last time 45 days ago');
  assert.equal(levelNote({ goal: weekly, attempts: false }, level(0), null), 'Not so far');
  assert.equal(levelOfYear(weekly, '2026'), 'of your target in 2026');
  assert.equal(levelOfText(null, 30), 'of the last 30 days');
  setLanguage('de');
  assert.deepEqual(words(), ['Körper, Dehnen', 'Zeit', 'Mo Fr, 2 Runden je 5 min, nach work', 'um 08:00 und 17:00']);
  assert.equal(goalText({ times: 1, period: 'day', every: 3 }), 'alle 3 Tage');
});

test('languages: plural forms, and English where a text or a language is missing', () => {
  assert.equal(longDay('2027-01-02', '2027-01-20'), 'Saturday, January 2');
  assert.equal(longDay('2026-12-31', '2027-01-20'), 'Thursday, December 31, 2026');
  assert.equal(t('web.habits.imported', { n: 1 }), '1 habit added');
  assert.equal(t('web.habits.imported', { n: 2 }), '2 habits added');
  setLanguage('tlh');
  assert.equal(t('web.nav.log'), 'Log');
  assert.equal(ago(new Date(Date.now() - 5 * 60_000).toISOString()), '5 minutes ago');
  assert.equal(ago(new Date(Date.now() - 3 * 3_600_000).toISOString()), '3 hours ago');
  assert.equal(ago(new Date(Date.now() - 3 * 86_400_000).toISOString()), '3 days ago');
  assert.equal(ago(new Date().toISOString()), 'just now');
});

test('what came of a habiton, in words', () => {
  const none = { duration: null, count: null, unit: null };
  assert.equal(resultText(none), '', 'a tap, or nobody knows');
  assert.equal(resultText({ ...none, duration: 43 }), '43 s');
  assert.equal(resultText({ ...none, count: 1000, unit: 'words' }), '1000 words');
  assert.equal(resultText({ ...none, count: 30, unit: 'times' }), '30×');
});
