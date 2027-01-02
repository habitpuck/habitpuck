// What became of a habit, day by day. Pure calculation, so it can be tested without a browser.
import { addDays, daysBetween, periodStart } from '../../../shared/calendar.ts';
import { ANY_WEEK, counts, type Level, levelOf, recentLevel, type Span, type Tally } from '../../../shared/progress.ts';
import type { Habit, Habiton } from '../common/api.ts';

export interface Day {
  day: string;
  /** full: done, or happened. part: tried, or not often enough for that day. */
  state: 'full' | 'part' | 'none';
  /** How often, as far as it counts. */
  times: number;
}
export interface Month {
  /** Its first day, also if the span begins later. */
  start: string;
  days: Day[];
  level: Level;
}

const finishedOf = (h: Habit, habitons: Habiton[]) => habitons.filter((x) => x.habitId === h.id && x.status === 'finished');
function tallyFor(h: Habit, habitons: Habiton[]): Tally {
  const tally: Tally = { done: new Map(), tried: new Map() };
  for (const x of finishedOf(h, habitons)) {
    tally.tried.set(x.day, (tally.tried.get(x.day) ?? 0) + 1);
    if (counts(x)) tally.done.set(x.day, (tally.done.get(x.day) ?? 0) + 1);
  }
  return tally;
}
function daysOf(h: Habit, { done, tried }: Tally, { from, to }: Span): Day[] {
  // Only a goal per day says how often a day needs it.
  const needed = h.goal?.period === 'day' && !h.goal.atMost ? h.goal.times : 1;
  return Array.from({ length: daysBetween(from, to) + 1 }, (_, i): Day => {
    const day = addDays(from, i);
    const times = done.get(day) ?? 0;
    return { day, times, state: times >= needed ? 'full' : tried.has(day) ? 'part' : 'none' };
  });
}
/** The same days for another habit, to lay them next to each other. */
export const daysFor = (h: Habit, habitons: Habiton[], span: Span) => daysOf(h, tallyFor(h, habitons), span);

/** Every day is judged by the habit as it is today. The log may begin before the first day, the level needs that. */
export function lookBack(h: Habit, habitons: Habiton[], span: Span, year = false) {
  const { from, to, today } = span;
  const tally = tallyFor(h, habitons);
  const days = daysOf(h, tally, span);
  const level = (goal: Habit['goal']) => (year ? levelOf(tally, goal, span) : recentLevel(tally, goal, from, today));
  const months: Month[] = [];
  for (const d of days) {
    const start = periodStart(d.day, 'month');
    if (months.at(-1)?.start !== start)
      months.push({ start, days: [], level: levelOf(tally, h.goal, { from: d.day, to: lastOf(start, to), today }) });
    months[months.length - 1].days.push(d);
  }
  const full = days.filter((d) => d.state === 'full').length;
  const isOpen = to === today && days[days.length - 1].state !== 'full';
  return {
    days,
    months,
    full,
    part: days.filter((d) => d.state === 'part').length,
    /** Today only counts once something has come of it, as with the level. */
    of: days.length - +isOpen,
    times: days.reduce((n, d) => n + d.times, 0),
    // Attempts too, as in the data that leaves HabitPuck. Words to words: what was counted in another unit before is left out.
    total: finishedOf(h, habitons)
      .filter((x) => x.day >= from && x.day <= to)
      .reduce((n, x) => n + ((h.mode !== 'count' ? x.duration : x.unit === (h.unit ?? 'times') ? x.count : 0) ?? 0), 0),
    level: level(h.goal),
    weeks: level(ANY_WEEK),
  };
}
/** The last day of a month, or of the span if that comes first. */
function lastOf(start: string, to: string): string {
  const last = addDays(periodStart(addDays(start, 31), 'month'), -1);
  return last < to ? last : to;
}

/** A year starts with the month of the first habiton, because before that nobody wrote anything down. */
export function yearSpan(year: number, first: string | null, today: string): Span {
  const start = `${year}-01-01`;
  const since = first ? periodStart(first, 'month') : start;
  const end = `${year}-12-31`;
  return { from: since > start && since <= end ? since : start, to: end < today ? end : today, today };
}

/** Fewer days than that on either side say nothing. */
const ENOUGH = 5;
/** On how many percent of the days with the one the other was done as well, and on how many of the days without it. */
export function together(one: Day[], other: Day[], today: string): { with: number; without: number } | null {
  const pairs = one
    .map((d, i) => ({ one: d.state === 'full', other: other[i].state === 'full', day: d.day }))
    .filter((x) => x.day !== today);
  const share = (on: boolean) => {
    const days = pairs.filter((x) => x.one === on);
    return days.length < ENOUGH ? null : Math.round((100 * days.filter((x) => x.other).length) / days.length);
  };
  const [yes, no] = [share(true), share(false)];
  return yes === null || no === null ? null : { with: yes, without: no };
}
