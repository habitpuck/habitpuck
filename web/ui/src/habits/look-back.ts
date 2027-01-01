// What became of a habit, day by day. Pure calculation, so it can be tested without a browser.
import { addDays, daysBetween } from '../../../shared/calendar.ts';
import { counts, type GoalRow, goalAt } from '../../../shared/progress.ts';
import type { Habit, Session } from '../common/api.ts';

export interface Day {
  day: string;
  /** full: done, or happened. part: tried, or not often enough for that day. */
  state: 'full' | 'part' | 'none';
  /** How often, as far as it counts. */
  times: number;
  /** It was something to avoid at that time. */
  avoid: boolean;
}

/** What one day had to reach. Before the first goal there was none, so any time is enough. */
function ruleOf(goals: GoalRow[], day: string) {
  const row = goalAt(goals, day);
  const goal = row?.goal;
  // Only a goal per day says how often a day needs it.
  return { sets: row?.sets ?? 1, needed: goal?.period === 'day' && !goal.atMost ? goal.times : 1, avoid: !!goal?.atMost };
}

/** Every day is judged by the goal it had then. */
export function lookBack(h: Habit, goals: GoalRow[], sessions: Session[], from: string, to: string) {
  const own = sessions.filter((x) => x.habitId === h.id);
  const days = Array.from({ length: daysBetween(from, to) + 1 }, (_, i): Day => {
    const day = addDays(from, i);
    const { sets, needed, avoid } = ruleOf(goals, day);
    const all = own.filter((x) => x.day === day);
    const times = Math.floor(all.filter(counts).length / sets);
    return { day, times, avoid, state: times >= needed ? 'full' : all.length ? 'part' : 'none' };
  });
  return {
    days,
    full: days.filter((d) => d.state === 'full' && d.avoid === !!h.goal?.atMost).length,
    times: days.reduce((n, d) => n + d.times, 0),
    // Words to words, minutes to minutes: what was recorded in another way before is left out.
    total: own.filter((x) => counts(x) && x.mode === h.mode && x.unit === h.unit).reduce((n, x) => n + x.value, 0),
  };
}
