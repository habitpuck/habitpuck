// The three tables that leave HabitPuck. What is in them is promised in contract/data.md.
import { addDays, type Period, periodStart } from '../shared/calendar.ts';
import { domainOf } from '../shared/kinds.ts';
import { counts, type Days, isAttempt, isDue, shareOf } from '../shared/progress.ts';
import type { Goal, Habit, Habiton, HabitonRow, HabitRow, ProgressRow } from '../shared/types.ts';
import type { Part } from './log.ts';
import type { Store } from './store.ts';

export const HABITON_FIELDS: (keyof HabitonRow)[] = [
  ...(['id', 'habitId', 'habit', 'domain', 'kind', 'aim', 'trackMode', 'day', 'startedAt', 'endedAt', 'loggedAt'] as const),
  ...(['duration', 'count', 'unit', 'onTarget', 'status', 'source', 'puck', 'changedAt'] as const),
];
export const HABIT_FIELDS: (keyof HabitRow)[] = [
  ...(['habitId', 'habit', 'domain', 'kind', 'aim', 'trackMode', 'unit', 'goal', 'period', 'days', 'every', 'since', 'until'] as const),
];
export const PROGRESS_FIELDS: (keyof ProgressRow)[] = [
  ...(['habitId', 'habit', 'domain', 'kind', 'aim', 'period', 'start', 'done', 'attempts', 'goal', 'onTarget'] as const),
  ...(['duration', 'count', 'unit'] as const),
];

const WEEKDAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
const aimOf = (g: Goal | null) => (!g ? 'track' : g.atMost ? 'break' : 'build');
const about = (h: Habit) => ({ habitId: h.id, habit: h.name, domain: domainOf(h.kind), kind: h.kind, aim: aimOf(h.goal) }) as const;
/** What is being counted. Without a word for it, it is times. */
const unitOf = (h: Habit) => (h.mode === 'count' ? (h.unit ?? 'times') : null);
const isTimed = (h: Habit) => ['countdown', 'stopwatch', 'interval'].includes(h.mode);

export function habitonRows({ habits, pucks, log }: Store, user: string, part?: Part): HabitonRow[] {
  const known = new Map(habits.all(user, true).map((h) => [h.id, about(h)]));
  const names = new Map(pucks.all(user).map((p) => [p.id, p.name]));
  return log.list(user, part).flatMap((h) => {
    const habit = known.get(h.habitId);
    if (!habit) return [];
    const row = { ...h, ...habit, puck: names.get(h.puck ?? '') ?? null };
    return [Object.fromEntries(HABITON_FIELDS.map((f) => [f, row[f]])) as unknown as HabitonRow];
  });
}

export function habitRows({ habits, log }: Store, user: string): HabitRow[] {
  const first = new Map<string, string>();
  for (const h of log.list(user)) if (!first.has(h.habitId)) first.set(h.habitId, h.day);
  return habits.all(user, true).map((h) => {
    const began = first.get(h.id) ?? h.created;
    return {
      ...about(h),
      trackMode: h.mode,
      unit: unitOf(h),
      goal: h.goal?.times ?? null,
      period: h.goal?.period ?? null,
      days: h.goal?.days?.map((d) => WEEKDAYS[d - 1]).join(' ') ?? null,
      every: h.goal?.every ?? null,
      since: [began, h.created].sort()[0],
      until: h.archivedOn ?? null,
    };
  });
}

/** Whether a goal was reached or a limit was kept. Null while that can still change. */
function verdict(goal: Goal, done: Days, end: string, today: string): boolean | null {
  const share = shareOf(done, goal, end);
  const fine = goal.atMost ? share === 0 : share >= 1;
  return end >= today && fine === !!goal.atMost ? null : fine;
}
const add = (numbers: (number | null)[]) => numbers.reduce((n: number, x) => n + (x ?? 0), 0);

/** Every day, week or month from the first day to the last, the empty ones too. */
function periods(from: string, to: string, period: Period) {
  const all: { start: string; end: string }[] = [];
  // So far is always the next one.
  const far = { day: 1, week: 7, month: 31 }[period];
  for (let start = periodStart(from, period); start <= to; ) {
    const next = periodStart(addDays(start, far), period);
    all.push({ start, end: addDays(next, -1) });
    start = next;
  }
  return all;
}

function progressOf(h: Habit, { since, until }: HabitRow, habitons: Habiton[], today: string): ProgressRow[] {
  const finished = habitons.filter((x) => x.status === 'finished');
  const period = h.goal?.period ?? 'day';
  const byPeriod = Map.groupBy(finished, (x) => periodStart(x.day, period));
  const done: Days = new Map();
  for (const x of finished.filter(counts)) done.set(x.day, (done.get(x.day) ?? 0) + 1);
  const unit = unitOf(h);
  return periods(since, until ?? today, period).map(({ start, end }) => {
    const here = byPeriod.get(start) ?? [];
    const goal = h.goal && isDue(h.goal, start) ? h.goal : null;
    return {
      ...about(h),
      ...{ period, start, done: here.filter(counts).length, attempts: here.filter(isAttempt).length },
      ...{ goal: goal?.times ?? null, onTarget: goal && verdict(goal, done, end, today) },
      duration: isTimed(h) ? add(here.map((x) => x.duration)) : null,
      count: unit ? add(here.filter((x) => x.unit === unit).map((x) => x.count)) : null,
      unit,
    };
  });
}
export function progressRows(store: Store, user: string, { from = '', to = '9999' }: Part = {}): ProgressRow[] {
  const today = store.settings.today(user);
  const rows = new Map(habitRows(store, user).map((r) => [r.habitId, r]));
  const habitons = Map.groupBy(store.log.list(user), (h) => h.habitId);
  return store.habits
    .all(user, true)
    .flatMap((h) => {
      const row = rows.get(h.id);
      return row ? progressOf(h, row, habitons.get(h.id) ?? [], today) : [];
    })
    .filter((r) => r.start >= from && r.start <= to);
}
