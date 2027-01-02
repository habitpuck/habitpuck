// Everything that turns data into words. The texts themselves are in locales/.
import type { Level } from '../../../shared/progress.ts';
import { type Key, locales, type Text } from '../../generated/locales.ts';
import { domainOf, isOnce, rhythmOf, type Standing, wayOf } from '../habits/habit.ts';
import { boards, VIRTUAL } from '../pucks/boards.ts';
import type { Goal, Habit, HabitInput, Habiton, IntervalPlan, Trigger } from './api.ts';

let lang = 'en';
export const language = () => lang;
export function setLanguage(l: string) {
  lang = l in locales ? l : 'en';
  if (typeof document !== 'undefined') document.documentElement.lang = lang;
}
export const languages = Object.entries(locales).map(([id, texts]) => ({ id, name: String(texts['language.name'] ?? id) }));

/** The text for a key in the current language. `n` also picks the plural form. */
export function t(key: Key, values: Record<string, string | number> = {}): string {
  const found: Text = locales[lang][key] ?? locales.en[key] ?? key;
  const text = typeof found === 'string' ? found : (found[new Intl.PluralRules(lang).select(Number(values.n))] ?? found.other);
  return text.replace(/\{(\w+)\}/g, (_, name) => String(values[name] ?? ''));
}
/** The first letter as a capital, for texts that may also stand inside a sentence. */
export const capital = (s: string) => s.charAt(0).toLocaleUpperCase(lang) + s.slice(1);

// 2024-01-01 was a Monday.
export const weekdays = (style: 'short' | 'long' = 'short') =>
  [1, 2, 3, 4, 5, 6, 7].map((d) => new Date(Date.UTC(2024, 0, d)).toLocaleDateString(lang, { weekday: style, timeZone: 'UTC' }));
/** With the year only if it is another one than today's. */
export const longDay = (day: string, today: string) =>
  new Date(`${day}T00:00:00Z`).toLocaleDateString(lang, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
    year: day.slice(0, 4) === today.slice(0, 4) ? undefined : 'numeric',
  });
/** "December", or "December 2026" if that is not this year. */
export const monthName = (day: string, today: string) =>
  new Date(`${day}T00:00:00Z`).toLocaleDateString(lang, {
    month: 'long',
    timeZone: 'UTC',
    year: day.slice(0, 4) === today.slice(0, 4) ? undefined : 'numeric',
  });
/** "yesterday", "12 days ago" */
export const daysAgo = (n: number) => new Intl.RelativeTimeFormat(lang, { numeric: 'auto' }).format(-n, 'day');
export const boardName = (id: string) => (id === VIRTUAL ? t('web.setup.virtual') : (boards.find((b) => b.id === id)?.name ?? id));
/** "5 minutes ago", in the user's language. */
export function ago(stamp: string): string {
  const minutes = Math.round((Date.parse(stamp) - Date.now()) / 60_000);
  if (minutes > -1) return t('web.puck.now');
  const say = new Intl.RelativeTimeFormat(lang, { numeric: 'auto' });
  if (minutes > -60) return say.format(minutes, 'minute');
  return minutes > -36 * 60 ? say.format(Math.round(minutes / 60), 'hour') : say.format(Math.round(minutes / 1440), 'day');
}
export const allOf = (names: string[]) => new Intl.ListFormat(lang, { type: 'conjunction' }).format(names);
const joined = (parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(', ');

/** What was done. Empty for a tap, and if nobody knows. */
export function resultText(h: Pick<Habiton, 'duration' | 'count' | 'unit'>): string {
  if (h.count !== null) return amount({ mode: 'count', unit: h.unit === 'times' ? null : h.unit }, h.count);
  return h.duration === null ? '' : duration(h.duration);
}
/** What is to be done in one go: "1000 words", "15 min". */
export function amount(h: Pick<HabitInput, 'mode' | 'unit'>, v: number | null): string {
  if (v === null || isOnce(h.mode)) return '';
  if (h.mode === 'count') return h.unit ? `${v.toLocaleString(lang, { useGrouping: 'min2' })} ${h.unit}` : t('amount.times', { n: v });
  return duration(v);
}
export function duration(v: number): string {
  if (v < 120) return t('amount.seconds', { n: v });
  return t('amount.minutes', { n: v % 60 === 0 ? v / 60 : `${Math.floor(v / 60)}:${String(v % 60).padStart(2, '0')}` });
}

// --- track, target, remind -------------------------------------------------------
export function kindText(h: Pick<HabitInput, 'kind'>): string {
  const domain = t(`domain.${domainOf(h.kind)}`);
  const kind = t(`kind.${h.kind}`);
  return kind === t('kind.other') ? domain : `${domain}, ${kind}`;
}
/** "3 rounds of 20 + 5 min" */
export function stepsText(p: IntervalPlan): string {
  const amount = t(`amount.${p.unit}`, { n: p.steps.map((s) => s.length).join(' + ') });
  return p.rounds === 1 ? amount : t('amount.rounds', { sets: p.rounds, amount });
}
export function trackText(h: HabitInput): string {
  if (h.interval) return joined([t('web.way.interval'), stepsText(h.interval)]);
  return h.unit ? t('web.track.counts', { unit: h.unit }) : t(`web.way.${wayOf(h.mode)}`);
}

export function goalText(g: Goal): string {
  if (g.atMost) return g.times ? t(`web.goal.atMost.${g.period}`, { n: g.times }) : t('web.goal.never');
  if (g.every) return t('web.goal.every', { n: g.every });
  const names = weekdays();
  const days = g.days?.map((d) => names[d - 1]).join(' ');
  if (days) return g.times > 1 ? `${days}, ${t('web.goal.day', { n: g.times })}` : days;
  return rhythmOf(g) === 'daily' ? t('web.goal.daily') : t(`web.goal.${g.period}`, { n: g.times });
}
/** What one go has to reach, e.g. "3 rounds of 10 cards". */
export function amountText(h: HabitInput): string {
  if (h.target === null) return '';
  if (h.sets === 1) return amount(h, h.target);
  return t('amount.rounds', { sets: h.sets, amount: h.mode === 'count' && !h.unit ? String(h.target) : amount(h, h.target) });
}
export const triggerText = (x: Trigger | null) => (x ? t(`web.cue.${x.type}`, { what: x.text }) : '');
/** Empty if it is only tracked. */
export const targetText = (h: HabitInput) => joined([h.goal && goalText(h.goal), amountText(h), triggerText(h.trigger)]);
export const remindText = (h: HabitInput) => (h.reminder ? t('web.cue.time', { what: allOf(h.reminder.times) }) : '');
/** How the puck makes itself noticed, on top of its display. */
export const signalText = (signals: string[]) =>
  signals.length ? allOf(signals.map((s) => t(`web.signal.${s as 'sound' | 'vibration'}`))) : t('web.signal.visual');

/** "Not for 12 days" */
function sinceText(days: number | null): string {
  if (days === null) return t('web.avoid.never');
  return days ? t('web.avoid.since', { n: days }) : t('web.avoid.today');
}
/** How much of the limit is used up, for habits to avoid. */
export const limitText = (g: Goal | null, s: Standing) =>
  g?.atMost && g.times ? t(`web.avoid.count.${g.period}`, { n: s.completions }) : '';
export function standingText(g: Goal | null, s: Standing): string {
  if (g?.atMost) return sinceText(s.since);
  if (!g) return s.completions ? t('web.standing.noGoal', { n: s.completions }) : '';
  if (g.every && s.state === 'done' && !s.completions) return t('web.standing.later', { n: s.nextIn });
  if (s.state === 'done') return t(`web.standing.${g.period}.done`);
  if (s.state === 'off') return t('web.standing.off');
  return g.times === 1 ? t(`web.standing.${g.period}.open`) : t(`web.standing.${g.period}.part`, { n: s.completions, goal: g.times });
}
/** What one line says about a habit: how it is tracked, and the target behind it. */
export function planText(h: HabitInput): string {
  const target = targetText(h);
  return target ? `${trackText(h)} (${target})` : trackText(h);
}
/** What stands next to the percentage in the list. Without one it is all there is to say. */
export function levelNote(h: Pick<Habit, 'goal' | 'attempts'>, x: Level, since: number | null): string {
  const last = since === null ? t('web.avoid.never') : t('web.level.last', { when: daysAgo(since) });
  if (h.goal?.atMost || !(x.percent || x.withAttempts)) return last;
  if (!h.goal) return t('web.level.days', { n: x.full, days: x.periods });
  return h.attempts ? t('web.level.attempts', { n: x.withAttempts }) : '';
}
/** What the percentage is a share of. */
export const levelOfText = (g: Goal | null, n: number) =>
  g ? t(`web.level.${g.atMost ? 'avoid' : 'do'}.${g.period}`, { n }) : t('web.level.any', { n });
export const levelOfYear = (g: Goal | null, year: string) =>
  g?.atMost ? t(`web.level.avoidYear.${g.period}`, { year }) : t(g ? 'web.level.doYear' : 'web.level.anyYear', { year });
