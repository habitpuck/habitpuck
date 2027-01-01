// How far a habit is. Pure calculation, the database only delivers completions per day.
import { addDays, daysBetween, periodStart, weekday } from './calendar.ts';
import type { Goal } from './types.ts';

/** A goal and the day from which it applies. Changing a goal must not rewrite the past. */
export interface GoalRow {
  from: string;
  sets: number;
  goal: Goal | null;
}
/** Completions per calendar day. */
export type Days = Map<string, number>;

/** Whether a set adds to the goal. The same rule as in the query in log.ts and in the firmware. */
export const counts = (s: { value: number; target: number | null; finished?: boolean }) =>
  s.finished !== false && (s.target === null || s.value >= s.target);

export const goalAt = (history: GoalRow[], day: string) => history.findLast((g) => g.from <= day);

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

/** Completions in a row that came no later than they were due. Days off in between are part of the rhythm. */
function chain(days: Days, every: number, today: string): number {
  const done = [...days]
    .filter(([day, n]) => n > 0 && day <= today)
    .map(([day]) => day)
    .sort()
    .reverse();
  let streak = 0;
  let next = today;
  for (const day of done) {
    if (daysBetween(day, next) > every) break;
    streak++;
    next = day;
  }
  return streak;
}

/** Finished periods in a row in which something happened no more often than it may. Too often now, and there are none. */
function within(days: Days, history: GoalRow[], today: string): number {
  let count = 0;
  for (let day = today; ; ) {
    const goal = goalAt(history, day)?.goal;
    if (!goal?.atMost) return count;
    const start = periodStart(day, goal.period);
    if (sum(days, start, day) > goal.times) return count;
    if (day !== today) count++;
    day = addDays(start, -1);
  }
}

/** Periods in a row in which the goal of that time was met. The current one cannot break it. */
export function streak(days: Days, history: GoalRow[], today: string): number {
  const now = goalAt(history, today)?.goal;
  if (now?.every) return chain(days, now.every, today);
  if (now?.atMost) return within(days, history, today);
  let count = 0;
  for (let day = today; ; ) {
    const goal = goalAt(history, day)?.goal;
    if (!goal || goal.every || goal.atMost) return count;
    const start = periodStart(day, goal.period);
    const scheduled = goal.period !== 'day' || !goal.days || goal.days.includes(weekday(day));
    if (scheduled) {
      if (sum(days, start, day) >= goal.times) count++;
      else if (day !== today) return count;
    }
    day = addDays(start, -1);
  }
}

export function progressOf(days: Days, history: GoalRow[], today: string) {
  const goal = goalAt(history, today)?.goal ?? null;
  const start = periodStart(today, goal?.period ?? 'day');
  return {
    date: today,
    periodStart: start,
    completions: sum(days, start, today),
    streak: goal ? streak(days, history, today) : 0,
    lastCompleted: lastDay(days, today),
  };
}
