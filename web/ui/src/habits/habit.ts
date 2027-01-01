// What the web app knows about habits, without any page. Tested in tests/habit.test.ts.
import { addDays, daysBetween, weekday } from '../../../shared/calendar.ts';
import { domains, kinds } from '../../generated/library.ts';
import type { Domain, Goal, Habit, HabitInput, IntervalPlan, Kind, Mode, Progress, Step, StepType, Trigger } from '../common/api.ts';

export const DOMAINS = Object.keys(domains) as Domain[];
export const domainOf = (k: Kind): Domain => kinds[k].domain;
export const kindsOf = (d: Domain) => (Object.keys(kinds) as Kind[]).filter((k) => domainOf(k) === d);
export const isOn = (h: Pick<HabitInput, 'pucks'>, puck: string) => !h.pucks || h.pucks.includes(puck);

// --- track ---------------------------------------------------------------------
/** How a habit is recorded. Time is one way: with a length to reach it runs down, without one it runs up. */
export const WAYS = ['check', 'count', 'time', 'interval', 'motion'] as const;
export type Way = (typeof WAYS)[number];
export const wayOf = (m: Mode): Way => (m === 'countdown' || m === 'stopwatch' ? 'time' : m);

export function withWay(h: HabitInput, way: Way): HabitInput {
  if (way === wayOf(h.mode)) return h;
  return {
    ...h,
    mode: way === 'time' ? 'stopwatch' : way,
    unit: null,
    interval: way === 'interval' ? planFor(h.kind) : null,
    target: null,
    sets: 1,
    endSignals: way === 'interval' ? ['sound', 'vibration'] : [],
    stopOnMotion: false,
    // There is no limit to minutes or words, only to how often something happens.
    goal: isAvoided(h) && !isOnce(way) ? null : h.goal,
  };
}
/** What one go has to reach, null if anything counts. */
export function withTarget(h: HabitInput, target: number | null): HabitInput {
  const sets = target === null ? 1 : h.sets;
  if (wayOf(h.mode) !== 'time') return { ...h, target, sets };
  if (target === null) return { ...h, mode: 'stopwatch', target, sets, endSignals: [] };
  // Nobody watches a countdown until it is over.
  return { ...h, mode: 'countdown', target, sets, endSignals: h.mode === 'countdown' ? h.endSignals : ['sound', 'vibration'] };
}
/** The time runs out by itself, so there is an end to signal. Everything else ends when the user says so. */
export const hasEnd = (m: Mode) => m === 'countdown' || m === 'interval';
/** One tap or one movement is all there is to it. Only that can have a limit. */
export const isOnce = (m: Mode | Way) => m === 'check' || m === 'motion';

// --- target --------------------------------------------------------------------
/** What for: nothing in particular, often enough, or not too often. */
export const AIMS = ['none', 'do', 'avoid'] as const;
export type Aim = (typeof AIMS)[number];
export const aimOf = (g: Goal | null): Aim => (!g ? 'none' : g.atMost ? 'avoid' : 'do');

/** How people say how often. Every one of them becomes a goal. */
export const RHYTHMS = ['daily', 'often', 'days', 'week', 'every', 'month'] as const;
export type Rhythm = (typeof RHYTHMS)[number];

export function rhythmOf(g: Goal): Rhythm {
  if (g.every) return 'every';
  if (g.days) return 'days';
  if (g.period !== 'day') return g.period;
  return g.times > 1 ? 'often' : 'daily';
}
export function goalFor(r: Rhythm): Goal {
  const starts: Record<Rhythm, Goal> = {
    daily: { times: 1, period: 'day' },
    often: { times: 3, period: 'day' },
    days: { times: 1, period: 'day', days: [1, 2, 3, 4, 5] },
    week: { times: 3, period: 'week' },
    every: { times: 1, period: 'day', every: 3 },
    month: { times: 2, period: 'month' },
  };
  return starts[r];
}

/** A habit to avoid. Everything that asks for something to be done does not apply to it. */
export const isAvoided = (h: Pick<HabitInput, 'goal'>) => h.goal?.atMost === true;
export function withAim(h: HabitInput, aim: Aim): HabitInput {
  if (aim === aimOf(h.goal)) return h;
  if (aim !== 'avoid') return { ...h, goal: aim === 'do' ? goalFor('daily') : null };
  return { ...h, goal: { times: 1, period: 'week', atMost: true }, trigger: null };
}

export const TRIGGERS = ['none', 'after', 'before', 'whenever'] as const;
export type TriggerType = (typeof TRIGGERS)[number];
export const withTrigger = (h: HabitInput, type: TriggerType): HabitInput =>
  type === 'none' ? { ...h, trigger: null } : { ...h, trigger: { type, text: h.trigger?.text ?? '' } };
/** A cue may be another habit. Then the puck can offer this one right after it. */
export function cue(type: Trigger['type'], text: string, others: Habit[]): Trigger {
  const same = (o: Habit) => o.name.toLowerCase() === text.trim().toLowerCase();
  const habit = type === 'whenever' ? undefined : others.find(same);
  return { type, text, ...(habit ? { habitId: habit.id } : {}) };
}
/** Ready to be saved: a linked habit is called what it is called, whatever was typed. */
export function tidy(h: HabitInput, others: Habit[]): HabitInput {
  // Without a goal there is nothing to reach and nothing to start.
  if (!h.goal) return { ...withTarget(h, null), trigger: null };
  const linked = others.find((o) => o.id === h.trigger?.habitId);
  return h.trigger && linked ? { ...h, trigger: { ...h.trigger, text: linked.name } } : h;
}

// --- remind --------------------------------------------------------------------
export const withReminder = (h: HabitInput, on: boolean): HabitInput => ({
  ...h,
  reminder: on ? (h.reminder ?? { times: ['18:00'], text: null, signals: ['sound', 'vibration'] }) : null,
});

/** The parts of the form, in the order of its tabs. */
export const TABS = ['track', 'target', 'remind'] as const;
export type Tab = (typeof TABS)[number];
const PLACES: Record<Tab, string[]> = {
  track: ['kind', 'mode', 'unit', 'interval'],
  target: ['goal', 'target', 'sets', 'every', 'days', 'trigger'],
  remind: ['time', 'words'],
};
/** Where to look for what the server objects to. */
export const tabFor = (code: string) => TABS.find((x) => PLACES[x].includes(code));

// --- interval timers -----------------------------------------------------------
export const STEP_TYPES = ['work', 'rest', 'in', 'hold', 'out'] as const satisfies readonly StepType[];
const step = (type: StepType, length: number): Step => ({ type, name: null, length });
/** Starting points for an interval timer, to be changed at will. */
export const PLANS = {
  work: { unit: 'minutes', rounds: 3, steps: [step('work', 20), step('rest', 5)] },
  workout: { unit: 'seconds', rounds: 6, steps: [step('work', 40), step('rest', 20)] },
  box: { unit: 'counts', rounds: 8, steps: [step('in', 4), step('hold', 4), step('out', 4), step('hold', 4)] },
} as const satisfies Record<string, IntervalPlan>;
export type PlanName = keyof typeof PLANS;
export const planOf = (name: PlanName): IntervalPlan => structuredClone(PLANS[name]) as IntervalPlan;
export function planFor(kind: Kind): IntervalPlan {
  if (domainOf(kind) === 'emotion') return planOf('box');
  return planOf(domainOf(kind) === 'body' ? 'workout' : 'work');
}
/** What probably comes after a step. */
export function nextStep(steps: Step[]): Step {
  const last = steps.at(-1);
  const follows: Record<StepType, StepType> = { work: 'rest', rest: 'work', in: 'hold', hold: 'out', out: 'hold' };
  return last ? step(follows[last.type], last.length) : step('work', 1);
}

/** As it is described in the library, mode by mode. */
export function withMode(h: HabitInput, mode: Mode, target: number | null = null): HabitInput {
  return withTarget(withWay(h, wayOf(mode)), target);
}
export const newHabit = (kind: Kind = 'other', pucks: string[] | null = null): HabitInput => ({
  name: '',
  kind,
  goal: null,
  trigger: null,
  reminder: null,
  mode: 'check',
  target: null,
  unit: null,
  interval: null,
  sets: 1,
  endSignals: [],
  stopOnMotion: false,
  attempts: false,
  pucks,
});

// --- how it is going ---------------------------------------------------------
export interface Standing {
  state: 'done' | 'part' | 'open' | 'off' | 'free' | 'avoid';
  completions: number;
  /** Days until it is due again. Only with a goal that counts from the last time. */
  nextIn: number;
  /** Days since the last time, null if there was none. */
  since: number | null;
}
export function standingOf(g: Goal | null, p: Progress | undefined, today: string): Standing {
  const completions = p?.completions ?? 0;
  const since = p?.lastCompleted ? daysBetween(p.lastCompleted, today) : null;
  const plain = { completions, nextIn: 0, since };
  if (!g) return { state: 'free', ...plain };
  if (g.atMost) return { state: 'avoid', ...plain };
  if (g.every) {
    const next = p?.lastCompleted ? daysBetween(today, addDays(p.lastCompleted, g.every)) : 0;
    return { ...plain, state: next > 0 ? 'done' : 'open', nextIn: Math.max(0, next) };
  }
  if (completions >= g.times) return { state: 'done', ...plain };
  if (g.days && !g.days.includes(weekday(today))) return { state: 'off', ...plain };
  return { state: completions ? 'part' : 'open', ...plain };
}
/** Whether it belongs to today: open now, or done today. Something done two days ago does not. */
export const isToday = (g: Goal | null, s: Standing) =>
  g?.period === 'day' && !['off', 'avoid'].includes(s.state) && !(s.state === 'done' && !s.completions);
