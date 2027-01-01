// How far a habit is. Pure calculation, the database only delivers completions per day.
import { addDays, periodStart, weekday } from './calendar.ts';
import type { Goal, HabitInput } from './types.ts';

/** Completions per calendar day. */
export type Days = Map<string, number>;

/** Whether a set adds to the goal. The same rule as in the query in log.ts and in the firmware. */
export const counts = (s: { value: number; target: number | null; finished?: boolean }) =>
  s.finished !== false && (s.target === null || s.value >= s.target);

function sum(days: Days, from: string, to: string): number {
  let n = 0;
  for (const [day, count] of days) if (day >= from && day <= to) n += count;
  return n;
}

export function lastDay(days: Days, today: string): string | null {
  let last: string | null = null;
  for (const [day, count] of days) if (count > 0 && day <= today && (!last || day > last)) last = day;
  return last;
}

export function progressOf(days: Days, goal: Goal | null, today: string) {
  const start = periodStart(today, goal?.period ?? 'day');
  return { date: today, periodStart: start, completions: sum(days, start, today), lastCompleted: lastDay(days, today) };
}

/** The list looks back this far, and so does the page of a habit at first. */
export const LOOK_BACK = 30;
/** One month is not a habit yet, and neither is it none. */
const MIN_PERIODS = 3;
/** Without a goal, every day on which it happened counts. */
const ANY_DAY: Goal = { times: 1, period: 'day' };
export const ANY_WEEK: Goal = { times: 1, period: 'week' };

/** What happened per day: how often it was done, and how often at least tried. */
export interface Tally {
  done: Days;
  tried: Days;
}
/** Rounds belong together. Whoever did two of three has tried. */
export function tallyOf(sets: { day: string; all: number; counted: number }[], rounds: number): Tally {
  const done = new Map(sets.map((x) => [x.day, Math.floor(x.counted / rounds)]));
  return { done, tried: new Map(sets.map((x) => [x.day, Math.max(done.get(x.day) ?? 0, Math.ceil(x.all / rounds))])) };
}
/** Whether somebody can try it and not get there. A glass of water is either drunk or not. */
export const canFallShort = (h: Pick<HabitInput, 'goal' | 'target' | 'sets' | 'mode'>) =>
  !!h.goal && !h.goal.atMost && (h.target !== null || h.sets > 1 || h.mode === 'interval');

export interface Level {
  /** 0 to 100 */
  percent: number;
  /** The same, as if every attempt had worked out. */
  withAttempts: number;
  /** How many days, weeks or months went into it, and how many of them were all there was to do. */
  periods: number;
  full: number;
}

/** The first day that matters for the level, so that whoever asks for the log asks for enough of it. */
export function levelStart(goal: Goal | null, from: string, today: string): string {
  const { every, period } = goal ?? ANY_WEEK;
  if (every) return addDays(from, 1 - every);
  let start = periodStart(today, period);
  for (let i = 0; i < MIN_PERIODS || start > from; i++) start = periodStart(addDays(start, -1), period);
  return start;
}

/** What one day, week or month adds, from 0 to 1. It ends on that day. */
function shareOf(days: Days, goal: Goal, end: string): number {
  const done = sum(days, goal.every ? addDays(end, 1 - goal.every) : periodStart(end, goal.period), end);
  return goal.atMost ? +(done > goal.times) : Math.min(1, done / goal.times);
}
const isDue = (goal: Goal, day: string) => !goal.days || goal.days.includes(weekday(day));
function percentOf(shares: number[]): number {
  const mean = shares.reduce((a, b) => a + b, 0) / (shares.length || 1);
  // Almost all of it is not all of it.
  return mean === 1 ? 100 : Math.min(99, Math.round(mean * 100));
}

/** Which days to look at, both included. Today may be one of them or not. */
export interface Span {
  from: string;
  to: string;
  today: string;
}

/**
 * How much of a habit it is, measured by the goal of today: what was done, divided by what was due.
 * For a habit to avoid, how many of the periods went over the limit. Without a goal, on how many days it happened.
 * A week belongs to the span in which it ends. The current day, week or month is left out until it is decided.
 */
export function levelOf({ done, tried }: Tally, aim: Goal | null, { from, to, today }: Span, least = 0): Level {
  const goal = aim ?? ANY_DAY;
  const before = (day: string) => addDays(periodStart(day, goal.period), -1);
  const shares: number[] = [];
  const attempts: number[] = [];
  for (let end = to >= today ? today : before(addDays(to, 1)); end >= from || shares.length < least; end = before(end)) {
    if (!isDue(goal, end)) continue;
    const share = shareOf(done, goal, end);
    if (end === today && share < 1) continue;
    shares.push(share);
    attempts.push(shareOf(tried, goal, end));
  }
  return {
    percent: percentOf(shares),
    withAttempts: percentOf(attempts),
    periods: shares.length,
    full: shares.filter((x) => x === 1).length,
  };
}
/** The level of the last days. At least three weeks or months go into it, otherwise one month would be all or nothing. */
export const recentLevel = (tally: Tally, goal: Goal | null, from: string, today: string): Level =>
  levelOf(tally, goal, { from, to: today, today }, (goal ?? ANY_DAY).period === 'day' ? 0 : MIN_PERIODS);
