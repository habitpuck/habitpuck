// Checks everything that comes in. What passes here has the shape of the contract.
import { totalSeconds } from '../shared/interval.ts';
import { KINDS } from '../shared/kinds.ts';
import { canFallShort } from '../shared/progress.ts';
import type {
  Announcement,
  Capabilities,
  DeviceInfo,
  DeviceStatus,
  Goal,
  Habit,
  HabitFile,
  HabitInput,
  Habiton,
  IntervalPlan,
  RawHabiton,
  Reminder,
  SetupFile,
  Signal,
  Step,
  SyncRequest,
  Trigger,
} from '../shared/types.ts';
import { habitonsFrom, type Session } from './sessions.ts';

/** Carries a code. The web app turns it into words, see web.error.* in locales/. */
export class Invalid extends Error {}

type Raw = Record<string, unknown>;
const need = (ok: unknown, code: string) => {
  if (!ok) throw new Invalid(code);
};
const raw = (v: unknown): Raw => (typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Raw) : {});
const int = (v: unknown, min: number, max: number): v is number => Number.isInteger(v) && (v as number) >= min && (v as number) <= max;
const text = (v: unknown, max: number): v is string => typeof v === 'string' && v.trim().length > 0 && v.length <= max;
const matches = (v: unknown, pattern: RegExp): v is string => typeof v === 'string' && pattern.test(v);
const listOf = <T>(v: unknown, max: number, fits: (x: unknown) => x is T): v is T[] => Array.isArray(v) && v.length <= max && v.every(fits);

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const STAMP = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d+)?(Z|[+-]\d\d:\d\d)$/;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const isSlug = (v: unknown): v is string => matches(v, SLUG) && v.length <= 40;
const isTime = (v: unknown): v is string => matches(v, TIME);
const isDay = (v: unknown): v is number => int(v, 1, 7);
const isSignal = (v: unknown): v is Signal => v === 'sound' || v === 'vibration';

export const MODES = ['check', 'countdown', 'stopwatch', 'count', 'interval', 'motion'];
const PERIODS = ['day', 'week', 'month'];

function goal(v: unknown): Goal {
  const g = raw(v);
  const atMost = g.atMost === true;
  need(int(g.times, atMost ? 0 : 1, 100) && PERIODS.includes(g.period as string), 'goal');
  const plain = { times: g.times, period: g.period } as Goal;
  if (atMost) return { ...plain, atMost };
  if (g.period !== 'day') return plain;
  if (g.every !== undefined) {
    need(int(g.every, 2, 90) && g.times === 1 && g.days === undefined, 'every');
    return { ...plain, every: g.every as number };
  }
  if (g.days === undefined) return plain;
  if (!listOf(g.days, 7, isDay) || !g.days.length) throw new Invalid('days');
  const days = [...new Set(g.days)].sort();
  return days.length < 7 ? { ...plain, days } : plain;
}

function trigger(v: unknown): Trigger | null {
  if (v === null || v === undefined) return null;
  const t = raw(v);
  if ((t.type !== 'whenever' && t.type !== 'after' && t.type !== 'before') || !text(t.text, 40)) throw new Invalid('trigger');
  return { type: t.type, text: t.text.trim(), ...(isSlug(t.habitId) ? { habitId: t.habitId } : {}) };
}

function signals(v: unknown): Signal[] {
  if (!listOf(v, 2, isSignal)) throw new Invalid('signals');
  return [...new Set(v)].sort();
}

function reminder(v: unknown): Reminder | null {
  if (v === null || v === undefined) return null;
  const r = raw(v);
  if (!listOf(r.times, 8, isTime) || !r.times.length) throw new Invalid('time');
  const words = r.text || null;
  if (words !== null && !text(words, 60)) throw new Invalid('words');
  return { times: [...new Set(r.times)].sort(), text: words?.trim() ?? null, signals: signals(r.signals) };
}

const STEPS = ['work', 'rest', 'in', 'hold', 'out'];
function step(v: unknown): Step {
  const s = raw(v);
  const label = s.name ?? null;
  need(STEPS.includes(s.type as string) && int(s.length, 1, 3600) && (label === null || text(label, 20)), 'interval');
  return { type: s.type, name: label && (label as string).trim(), length: s.length } as Step;
}
function interval(v: unknown): IntervalPlan {
  const p = raw(v);
  if (!Array.isArray(p.steps) || p.steps.length > 8) throw new Invalid('interval');
  const plan = { unit: p.unit, rounds: p.rounds, steps: p.steps.map(step) } as IntervalPlan;
  need(['seconds', 'minutes', 'counts'].includes(plan.unit) && int(plan.rounds, 1, 99), 'interval');
  // Only breaks would be no habit, and nothing lasts longer than a day.
  need(plan.steps.some((s) => s.type !== 'rest') && totalSeconds(plan) <= 86_400, 'interval');
  return plan;
}

function name(v: unknown): string {
  if (typeof v !== 'string' || !v.trim() || v.trim().length > 40) throw new Invalid('name');
  return v.trim();
}
export const puckName = name;

/** What belongs to the mode. The rest is empty, whatever was sent. */
function how(b: Raw) {
  const mode = b.mode as string;
  need(MODES.includes(mode), 'mode');
  const counted = mode === 'count';
  const target = mode === 'countdown' || counted ? (b.target ?? null) : null;
  need((target === null && mode !== 'countdown') || int(target, 1, 86_400), 'target');
  const unit = (counted && b.unit) || null;
  need(unit === null || text(unit, 20), 'unit');
  return {
    mode,
    target: target as number | null,
    unit: unit && (unit as string).trim(),
    interval: mode === 'interval' ? interval(b.interval) : null,
    // Only where there is an end to wait for.
    endSignals: mode === 'countdown' || mode === 'interval' ? signals(b.endSignals) : [],
    stopOnMotion: (mode === 'countdown' || mode === 'stopwatch') && b.stopOnMotion === true,
  };
}

/** A habit to avoid is only ever noted, so there is nothing to start or to add up. */
const avoided = (b: Raw): Raw => ({ ...b, mode: b.mode === 'motion' ? 'motion' : 'check', sets: 1, trigger: null });

export function habitInput(v: unknown): HabitInput {
  const given = raw(v);
  const aim = given.goal === null ? null : goal(given.goal);
  const b = aim?.atMost ? avoided(given) : given;
  need(KINDS.includes(b.kind as string), 'kind');
  need(int(b.sets, 1, 20), 'sets');
  const pucks = b.pucks ?? null;
  if (pucks !== null && !(listOf(pucks, 50, isSlug) && pucks.length)) throw new Invalid('pucks');
  const track = how(b);
  // Rounds need something to reach.
  const way = { ...track, goal: aim, sets: track.target === null ? 1 : (b.sets as number) };
  return {
    name: name(b.name),
    kind: b.kind as string,
    ...way,
    trigger: trigger(b.trigger),
    reminder: reminder(b.reminder),
    attempts: b.attempts === true && canFallShort(way),
    pucks: pucks && [...new Set(pucks as string[])],
  };
}

/** Files outlive versions. Older ones had other places for times and motion, newer ones may know more kinds. */
function fromAnyVersion(v: unknown): Raw {
  const h = raw(v);
  const old = raw(h.trigger);
  const times =
    old.type === 'time' ? { trigger: null, reminder: { times: old.times, text: null, signals: raw(h.reminder).signals ?? [] } } : {};
  const moved = h.mode === 'check' && h.stopOnMotion === true ? { mode: 'motion' } : {};
  return { ...h, ...times, ...moved, kind: KINDS.includes(h.kind as string) ? h.kind : 'other' };
}

/** A file with habits to share, see HabitFile in the contract. */
export function habitFile(v: unknown): HabitFile {
  const b = raw(v);
  if (b.format !== 'habitpuck/habits' || b.version !== 1 || !Array.isArray(b.habits)) throw new Invalid('file');
  need(b.habits.length > 0 && b.habits.length <= 50, 'file');
  // Ids mean nothing in another database.
  const local = (h: HabitInput): HabitInput => {
    const { trigger: cue } = h;
    return { ...h, pucks: null, trigger: cue && { type: cue.type, text: cue.text } };
  };
  // A puck cannot do what it does not know, so these stay out. Any other mistake is one.
  const known = b.habits.filter((h) => MODES.includes(raw(h).mode as string));
  return {
    habits: known.map((h) => local(habitInput(fromAnyVersion(h)))),
    skipped: b.habits.filter((h) => !known.includes(h)).map((h) => name(raw(h).name)),
    changed: known.filter((h) => !KINDS.includes(raw(h).kind as string)).map((h) => name(raw(h).name)),
  };
}

const PUCK = /^[a-z0-9]{1,40}$/;
/** Everything that somebody has set up, see SetupFile in the contract. */
export function setupFile(v: unknown): SetupFile {
  const b = raw(v);
  const list = (x: unknown): unknown[] => {
    if (!Array.isArray(x)) throw new Invalid('setup');
    return x;
  };
  need(b.format === 'habitpuck/setup' && (b.version === 1 || b.version === 2), 'setup');
  const id = (x: unknown): string => {
    if (!isSlug(x)) throw new Invalid('setup');
    return x;
  };
  const pucks = list(b.pucks).map((x) => {
    const p = raw(x);
    if (!matches(p.id, PUCK) || !text(p.board, 40) || !isAble(p.capabilities)) throw new Invalid('setup');
    return { id: p.id, name: name(p.name), board: p.board, capabilities: p.capabilities };
  });
  const habits = list(b.habits).map((x): Habit => {
    const h = raw(x);
    // Somebody may have taken it off every puck.
    const places = Array.isArray(h.pucks) ? h.pucks.filter((p) => pucks.some((y) => y.id === p)) : null;
    const input = habitInput({ ...fromAnyVersion(h), pucks: null });
    const since = { created: isDate(h.created) ? h.created : '' };
    const until = h.archived === true ? { archived: true, ...(isDate(h.archivedOn) ? { archivedOn: h.archivedOn } : {}) } : {};
    return { ...input, id: id(h.id), pucks: places, ...since, ...until };
  });
  /** Each of them is as it should be, or the file is no good. */
  const every = <T>(x: unknown, fits: (y: unknown) => y is T) => {
    const all = list(x ?? []);
    if (!all.every(fits)) throw new Invalid('setup');
    return all;
  };
  // Until version 2 there were sessions.
  const habitons = b.version === 1 ? habitonsFrom(every(b.sessions, isSession), habits) : every(b.habitons, isHabiton);
  return { settings: settingsInput(b.settings), pucks, habits, habitons };
}

const isStamp = (v: unknown): v is string => matches(v, STAMP) && !Number.isNaN(Date.parse(v));
const isDate = (v: unknown): v is string => matches(v, /^\d{4}-\d\d-\d\d$/) && !Number.isNaN(Date.parse(v));
const isFrom = (puck: unknown): puck is string | null => puck === null || matches(puck, PUCK);
/** A number, or null for nothing. */
const isAmount = (v: unknown, whole: boolean) => v === null || (Number.isFinite(v) && (v as number) > 0 && (!whole || Number.isInteger(v)));
const isOptional = (v: unknown, fits: (x: unknown) => boolean) => v === null || fits(v);

/** What fits together: the table in the database refuses the same, see migrations.ts. */
function isConsistent(h: Raw): boolean {
  const empty = (...fields: string[]) => fields.every((f) => h[f] === null);
  const tap = h.trackMode === 'check' || h.trackMode === 'motion';
  if (tap && !empty('startedAt', 'duration', 'count', 'onTarget')) return false;
  if (!tap && h.trackMode !== 'count' && !empty('count')) return false;
  if (h.status === 'canceled' && !empty('duration', 'count', 'onTarget')) return false;
  return (h.count === null) === (h.unit === null);
}
function isRaw(v: unknown): v is RawHabiton {
  const h = raw(v);
  return (
    matches(h.id, UUID) &&
    isSlug(h.habitId) &&
    MODES.includes(h.trackMode as string) &&
    isOptional(h.startedAt, isStamp) &&
    isOptional(h.endedAt, isStamp) &&
    isStamp(h.loggedAt) &&
    isAmount(h.duration, true) &&
    isAmount(h.count, false) &&
    isOptional(h.unit, (x) => text(x, 20)) &&
    isOptional(h.onTarget, (x) => typeof x === 'boolean') &&
    (h.status === 'finished' || h.status === 'canceled') &&
    isConsistent(h)
  );
}
/** A puck always knows when it was. */
export const isHandedIn = (v: unknown): v is RawHabiton => isRaw(v) && v.endedAt !== null;
function isHabiton(v: unknown): v is Habiton {
  const h = raw(v);
  const { source, puck } = h;
  return (
    isRaw(v) &&
    isDate(h.day) &&
    isOptional(h.endedAt, (x) => String(x).startsWith(String(h.day))) &&
    isOptional(h.changedAt, isStamp) &&
    (source === 'puck' || (source === 'web' && puck === null)) &&
    isFrom(puck)
  );
}
/** From files up to 0.1.1. */
function isSession(v: unknown): v is Session {
  const s = raw(v);
  return (
    matches(s.id, UUID) &&
    isSlug(s.habitId) &&
    isStamp(s.finishedAt) &&
    int(s.value, 1, 2 ** 31) &&
    isOptional(s.target, (x) => int(x, 1, 2 ** 31)) &&
    typeof s.finished === 'boolean' &&
    MODES.includes(s.mode as string) &&
    isOptional(s.unit, (x) => text(x, 20)) &&
    isFrom(s.puck)
  );
}

const ABILITIES = ['sound', 'vibration', 'light', 'touch', 'buttons', 'motion', 'battery', 'clock'];
const isAble = (v: unknown): v is Capabilities => {
  const c = raw(v);
  return ABILITIES.every((k) => typeof c[k] === 'boolean') && int(c.display, 1, 10_000);
};
function isStatus(v: unknown): v is DeviceStatus {
  const d = raw(v);
  const { batteryPercent: charge, capabilities } = d;
  return (
    text(d.firmware, 40) &&
    (charge === undefined || charge === null || int(charge, 0, 100)) &&
    (capabilities === undefined || isAble(capabilities))
  );
}
const isDevice = (v: unknown): v is DeviceInfo => isStatus(v) && text(raw(v).board, 40) && isAble(v.capabilities);
export const isAnnouncement = (v: unknown): v is Announcement => {
  const b = raw(v);
  return matches(b.announceId, UUID) && matches(b.code, /^\d{4}$/) && isDevice(b.device);
};
/** Single habitons may still be invalid. They are refused one by one, so that one bad one does not block the rest. */
export const isSyncRequest = (v: unknown): v is SyncRequest => {
  const b = raw(v);
  return (
    isStatus(b.device) &&
    int(b.configRevision, 0, 2 ** 31) &&
    listOf(b.habitons, 100, (h): h is { id: string } => typeof raw(h).id === 'string')
  );
};

export function settingsInput(v: unknown) {
  const b = raw(v);
  const language = String(b.language ?? 'en');
  const timezone = String(b.timezone);
  try {
    new Intl.DateTimeFormat('en', { timeZone: timezone });
  } catch {
    throw new Invalid('timezone');
  }
  need(/^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$/.test(language), 'language');
  return { language, timezone };
}
