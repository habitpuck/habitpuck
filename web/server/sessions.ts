// What the log was up to 0.1.1: a row for every round, with the target of that day, and called a session.
// Only for updates and for files from back then, so nothing in here ever changes.
import type { Habiton, IntervalPlan } from '../shared/types.ts';

export interface Session {
  id: string;
  habitId: string;
  /** With the offset from UTC. */
  finishedAt: string;
  value: number;
  target: number | null;
  finished: boolean;
  mode: string;
  unit: string | null;
  puck: string | null;
}
interface Plan {
  id: string;
  sets: number;
  interval: IntervalPlan | null;
}

const counted = (s: Session) => s.finished && (s.target === null || s.value >= s.target);

/** An interval timer was logged with its breaks. Whoever stopped early gets the time as it was. */
function workOf(s: Session, plan: IntervalPlan | null | undefined): number {
  if (s.mode !== 'interval' || !plan || s.value !== s.target) return s.value;
  const seconds = plan.unit === 'minutes' ? 60 : 1;
  const work = plan.steps.reduce((n, x) => n + (x.type === 'rest' ? 0 : x.length), 0);
  return Math.min(s.value, work * plan.rounds * seconds);
}
/** The same clock, so many seconds earlier. */
function earlier(stamp: string, seconds: number): string {
  const local = new Date(Date.parse(`${stamp.slice(0, 19)}Z`) - seconds * 1000);
  return local.toISOString().slice(0, 19) + stamp.slice(19);
}

/** Rounds that belong together become one. */
function join(rounds: Session[], planned: number, plan: IntervalPlan | null | undefined): Habiton {
  const [first] = rounds;
  const last = rounds.reduce((a, b) => (Date.parse(b.finishedAt) > Date.parse(a.finishedAt) ? b : a));
  const start = rounds.map((s) => earlier(s.finishedAt, s.value)).reduce((a, b) => (Date.parse(b) < Date.parse(a) ? b : a));
  const tap = first.mode === 'check' || first.mode === 'motion';
  const number = first.mode === 'count';
  const total = rounds.reduce((n, s) => n + workOf(s, plan), 0);
  return {
    id: first.id,
    habitId: first.habitId,
    trackMode: first.mode,
    day: last.finishedAt.slice(0, 10),
    startedAt: tap || number ? null : start,
    endedAt: last.finishedAt,
    loggedAt: last.finishedAt,
    duration: tap || number ? null : total,
    count: number ? total : null,
    unit: number ? (first.unit ?? 'times') : null,
    onTarget: tap || first.target === null ? null : rounds.length >= planned && rounds.every(counted),
    status: 'finished',
    source: first.puck ? 'puck' : 'web',
    puck: first.puck,
    changedAt: null,
  };
}

export function habitonsFrom(sessions: Session[], habits: Plan[]): Habiton[] {
  const together = Map.groupBy(sessions, (s) => [s.habitId, s.finishedAt.slice(0, 10), s.mode, s.unit].join(' '));
  return [...together.values()].flatMap((day) => {
    const habit = habits.find((h) => h.id === day[0].habitId);
    const planned = day[0].target === null ? 1 : (habit?.sets ?? 1);
    // Those that were enough come first. So there are as many whole ones as there used to be.
    const sorted = day.toSorted((a, b) => +counted(b) - +counted(a) || Date.parse(a.finishedAt) - Date.parse(b.finishedAt));
    const groups = Array.from({ length: Math.ceil(sorted.length / planned) }, (_, i) => sorted.slice(i * planned, (i + 1) * planned));
    return groups.map((rounds) => join(rounds, planned, habit?.interval));
  });
}
