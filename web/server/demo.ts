// A made-up year, 2026, to try out and test everything that looks back. The same every time.
import { addDays, daysBetween, localIso, offsetMinutes, weekday } from '../shared/calendar.ts';
import type { HabitInput, RawHabiton } from '../shared/types.ts';
import type { Store } from './store.ts';

const YEAR = 2026;
const FIRST = `${YEAR}-01-01`;
const LAST = `${YEAR}-12-31`;
const ZONE = 'Europe/Berlin';
const DAYS = Array.from({ length: daysBetween(FIRST, LAST) + 1 }, (_, i) => addDays(FIRST, i));
const month = (day: string) => Number(day.slice(5, 7));
const isWeekend = (day: string) => weekday(day) > 5;

/** Numbers that look random but are always the same (mulberry32). */
function dice(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let x = Math.imul(a ^ (a >>> 15), 1 | a);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}
type Dice = ReturnType<typeof dice>;

/** Exactly n of these days. A higher weight makes a day more likely, 0 rules it out. */
function pick(days: string[], n: number, weight: (day: string) => number, roll: Dice): string[] {
  return days
    .map((day) => ({ day, key: roll() ** (1 / Math.max(weight(day), 1e-9)) }))
    .sort((a, b) => b.key - a.key)
    .slice(0, n)
    .map((x) => x.day)
    .sort();
}

// --- when --------------------------------------------------------------------
/** 300 of 365 days. Two weeks of holidays and Christmas are free, the rest are gaps as they happen. */
function writingDays(roll: Dice) {
  const away = (day: string) => (day >= `${YEAR}-07-20` && day <= `${YEAR}-08-02`) || (day >= `${YEAR}-12-24` && day <= `${YEAR}-12-26`);
  const free = DAYS.filter(away);
  const gaps = pick(
    DAYS.filter((d) => !away(d)),
    65 - free.length,
    (d) => (isWeekend(d) ? 2 : 1),
    roll,
  );
  const off = new Set([...free, ...gaps]);
  return DAYS.filter((d) => !off.has(d));
}
/** 250 days, eager in January and lazy in summer. On 37 of them it does not work out, less often as the year goes on, until December. */
function plankDays(roll: Dice) {
  const eager = [0, 6, 4, 3, 2.5, 2, 1.2, 0.8, 1, 2, 2.5, 3, 2];
  const days = pick(DAYS, 250, (d) => eager[month(d)], roll);
  const failed = new Set(pick(days, 37, (d) => (month(d) === 12 ? 9 : 14 - month(d)), roll));
  return days.map((day) => ({ day, done: !failed.has(day) }));
}
/** 29 days, almost all of them in January and November. */
function meditationDays(roll: Dice) {
  const perMonth: Record<number, number> = { 1: 11, 3: 1, 5: 1, 9: 2, 10: 1, 11: 10, 12: 3 };
  return Object.entries(perMonth).flatMap(([m, n]) =>
    pick(
      DAYS.filter((d) => month(d) === Number(m)),
      n,
      () => 1,
      roll,
    ),
  );
}
/** Every second or third day, now and then two days in a row. */
function stretchDays(roll: Dice) {
  const days: string[] = [];
  let gap = 1;
  for (let day = FIRST; day <= LAST; day = addDays(day, gap)) {
    days.push(day);
    const x = roll();
    gap = x < 0.14 && gap !== 1 ? 1 : x < 0.58 ? 2 : 3;
  }
  return days;
}
/** Nine evenings, only Fridays and Saturdays. */
const DRINKS = ['02-14', '04-03', '05-30', '06-19', '07-10', '07-25', '09-12', '12-11', '12-26'].map((d) => `${YEAR}-${d}`);
/** One to four cups on 318 days. Hardly any writing without coffee: that is there to be found. */
function cups(roll: Dice, writing: Set<string>) {
  const days = pick(DAYS, 318, (d) => (writing.has(d) ? 3 : 1), roll);
  return days.flatMap((day) =>
    Array.from({ length: 1 + Math.floor(roll() * (isWeekend(day) ? 2 : 4)) }, (_, i) => ({ day, hour: 7.5 + i * 2.5 })),
  );
}
/** On Sundays as a rule, now and then on a Wednesday as well. Six weeks without. */
function pianoDays(roll: Dice) {
  const sundays = DAYS.filter((d) => weekday(d) === 7);
  const wednesdays = DAYS.filter((d) => weekday(d) === 3);
  return [...pick(sundays, sundays.length - 6, () => 1, roll), ...pick(wednesdays, 14, () => 1, roll)].sort();
}

// --- what --------------------------------------------------------------------
const base: HabitInput = {
  name: '',
  kind: 'other',
  goal: { times: 1, period: 'day' },
  trigger: null,
  reminder: null,
  mode: 'countdown',
  target: null,
  unit: null,
  interval: null,
  sets: 1,
  endSignals: ['sound', 'vibration'],
  stopOnMotion: false,
  attempts: false,
  pucks: null,
};
const silent = { endSignals: [] };
const HABITS = {
  writing: { ...base, ...silent, name: 'Creative writing', kind: 'write', mode: 'count', target: 1000, unit: 'words' },
  plank: { ...base, name: 'Plank', kind: 'strength', target: 60, attempts: true },
  meditation: { ...base, name: 'Meditation', kind: 'mindful', target: 600 },
  stretch: { ...base, name: 'Shoulder stretch', kind: 'stretch', target: 120, goal: { times: 1, period: 'day', every: 3 } },
  alcohol: { ...base, ...silent, name: 'Alcohol', kind: 'nourish', mode: 'check', goal: { times: 1, period: 'month', atMost: true } },
  coffee: { ...base, ...silent, name: 'Coffee', kind: 'nourish', mode: 'check', goal: null },
  piano: { ...base, ...silent, name: 'Play piano', kind: 'music', mode: 'stopwatch', goal: null },
} satisfies Record<string, HabitInput>;
type HabitName = keyof typeof HABITS;
interface Entry extends Omit<RawHabiton, 'habitId'> {
  endedAt: string;
  habit: HabitName;
}

/** Every habiton of the year, oldest first. */
export function demoYear(): Entry[] {
  const roll = dice(YEAR);
  const between = (a: number, b: number) => a + roll() * (b - a);
  /** `hour` is the time on the wall, 21.5 is half past nine in the evening. */
  const entry = (habit: HabitName, day: string, hour: number, result: Partial<Entry> = {}): Entry => {
    const { mode, target, unit } = HABITS[habit];
    const utc = Date.parse(`${day}T00:00:00Z`) + hour * 3_600_000 - offsetMinutes(Date.parse(`${day}T12:00:00Z`), ZONE) * 60_000;
    const hex = Array.from({ length: 12 }, () => Math.floor(roll() * 16).toString(16)).join('');
    const id = `20260000-0000-4000-8000-${hex}`;
    const at = (seconds: number) => localIso(new Date(utc - seconds * 1000), ZONE);
    const duration = mode === 'countdown' || mode === 'stopwatch' ? (result.duration ?? target) : null;
    return {
      ...{ id, habit, trackMode: mode, startedAt: duration ? at(duration) : null, endedAt: at(0), loggedAt: at(0), duration },
      ...{ count: mode === 'count' ? target : null, unit, onTarget: target === null ? null : true, status: 'finished', ...result },
    };
  };
  /** Either let go too early, or the time ran out without having held it all the way. */
  const failure = (): Partial<Entry> => {
    if (roll() >= 0.7) return { onTarget: false };
    const duration = Math.floor(between(24, 59));
    roll(); // One more, or everything after it would be another year.
    return { duration, onTarget: false };
  };

  const writing = writingDays(roll);
  return [
    ...writing.map((d) => entry('writing', d, isWeekend(d) ? between(8.5, 11.5) : between(20, 23))),
    ...plankDays(roll).map(({ day, done }) =>
      entry('plank', day, isWeekend(day) ? between(8, 10) : between(6.5, 7.5), done ? {} : failure()),
    ),
    ...meditationDays(roll).map((d) => entry('meditation', d, between(21, 22.7))),
    ...stretchDays(roll).map((d) => entry('stretch', d, roll() < 0.6 ? between(12.2, 13.5) : between(17, 19))),
    ...DRINKS.map((d) => entry('alcohol', d, between(19, 23.4))),
    ...cups(roll, new Set(writing)).map(({ day, hour }) => entry('coffee', day, hour + roll())),
    ...pianoDays(roll).map((d) => entry('piano', d, between(16, 19), { duration: Math.round(between(8, 45)) * 60 })),
  ].sort((a, b) => Date.parse(a.endedAt) - Date.parse(b.endedAt));
}

/** Waits for a browser to take it in hand, see Pucks.lend. */
const PUCK = {
  id: 'test-puck',
  name: 'Test puck',
  board: 'sim',
  capabilities: {
    sound: true,
    vibration: true,
    light: false,
    touch: true,
    buttons: true,
    motion: true,
    battery: true,
    clock: true,
    display: 466,
  },
};

/** Fills an empty database. Everything in it is as old as the year. */
export function fillDemo(store: Store, user: string) {
  if (store.habits.all(user, true).length) return;
  const { database, settings, habits, log, pucks } = store;
  const { now } = database;
  database.now = () => new Date(`${FIRST}T08:00:00Z`);
  database.tx(() => {
    settings.save(user, { ...settings.of(user), timezone: ZONE });
    pucks.restore(user, [PUCK]);
    const ids = Object.fromEntries(Object.entries(HABITS).map(([name, h]) => [name, habits.save(user, h)]));
    for (const { habit, ...x } of demoYear()) log.add(user, PUCK.id, { ...x, habitId: ids[habit] });
  });
  database.now = now;
}
