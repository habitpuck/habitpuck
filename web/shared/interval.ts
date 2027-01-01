// Interval timers: how long one takes. The same rule as in firmware/core/interval.cpp.
import type { IntervalPlan } from './types.ts';

const SECONDS = { seconds: 1, minutes: 60, counts: 1 };

/** The steps of the last round. There is nothing left to rest for at the very end. */
function lastRound({ steps }: IntervalPlan) {
  const end = steps.findLastIndex((s) => s.type !== 'rest');
  return steps.slice(0, end + 1);
}
const sum = (steps: { length: number }[]) => steps.reduce((n, s) => n + s.length, 0);

/** The whole plan in seconds. */
export const totalSeconds = (p: IntervalPlan) => (sum(p.steps) * (p.rounds - 1) + sum(lastRound(p))) * SECONDS[p.unit];
