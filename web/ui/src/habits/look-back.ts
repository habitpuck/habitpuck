// What became of a habit, day by day. Pure calculation, so it can be tested without a browser.
import { addDays, daysBetween, periodStart } from '../../../shared/calendar.ts';
import { ANY_WEEK, counts, type Level, levelOf, recentLevel, type Span, type Tally, tallyOf } from '../../../shared/progress.ts';
import type { Habit, Session } from '../common/api.ts';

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

function tallyFor(h: Habit, sessions: Session[]): Tally {
  const perDay = new Map<string, Session[]>();
  for (const x of sessions) if (x.habitId === h.id) perDay.set(x.day, [...(perDay.get(x.day) ?? []), x]);
  return tallyOf(
    [...perDay].map(([day, all]) => ({ day, all: all.length, counted: all.filter(counts).length })),
    h.sets,
  );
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
export const daysFor = (h: Habit, sessions: Session[], span: Span) => daysOf(h, tallyFor(h, sessions), span);

/** Every day is judged by the habit as it is today. The sessions may begin before the first day, the level needs that. */
export function lookBack(h: Habit, sessions: Session[], span: Span, year = false) {
  const { from, to, today } = span;
  const tally = tallyFor(h, sessions);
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
    // Words to words, minutes to minutes: what was recorded in another way before is left out.
    total: sessions
      .filter((x) => x.habitId === h.id && x.day >= from && x.day <= to && counts(x) && x.mode === h.mode && x.unit === h.unit)
      .reduce((n, x) => n + x.value, 0),
    level: level(h.goal),
    weeks: level(ANY_WEEK),
  };
}
/** The last day of a month, or of the span if that comes first. */
function lastOf(start: string, to: string): string {
  const last = addDays(periodStart(addDays(start, 31), 'month'), -1);
  return last < to ? last : to;
}

/** A year starts with the month of the first entry, because before that nobody wrote anything down. */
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
