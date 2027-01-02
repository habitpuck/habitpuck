// How a habit has been going: the numbers first, then a calendar. Changing the habit is one click further.
import { useEffect, useState } from 'preact/hooks';
import { addDays } from '../../../shared/calendar.ts';
import { canFallShort, LOOK_BACK, levelStart, type Span } from '../../../shared/progress.ts';
import { domains } from '../../generated/library.ts';
import { call, type Habit, type Habiton, type State } from '../common/api.ts';
import { Disc, Icon } from '../common/look.tsx';
import { Name } from '../common/name.tsx';
import { amount, kindText, levelOfText, levelOfYear, standingText, t, targetText, trackText } from '../common/text.ts';
import { domainOf, isAvoided, isOnce, standingOf } from './habit.ts';
import { type Day, daysFor, lookBack, together, yearSpan } from './look-back.ts';
import { MAX_GUESTS, Mark, Months } from './months.tsx';

const RANGES = [LOOK_BACK, 60, 90];
/** The last so many days, or a calendar year. No range is as long as the year 1000. */
const isYear = (range: number) => range > 1000;

/** From the year of the first habiton to this one, newest first. */
function yearsOf(first: string | null, today: string): number[] {
  const now = Number(today.slice(0, 4));
  const then = Math.min(now, Number(first?.slice(0, 4) ?? now));
  return Array.from({ length: now - then + 1 }, (_, i) => now - i);
}

/** Other habits to lay over the calendar, and what they have to do with this one. */
function Compare(p: {
  habit: Habit;
  others: Habit[];
  picked: string[];
  pick: (ids: string[]) => void;
  own: Day[];
  days: Day[][];
  today: string;
}) {
  const { habit, others, picked, pick, own, days, today } = p;
  const names = new Map(others.map((o) => [o.id, o.name]));
  if (!others.length) return null;
  return (
    <section class="compare">
      <h2>{t('web.compare.title')}</h2>
      <div class="chips">
        {others.map((o) => {
          const slot = picked.indexOf(o.id);
          const on = slot >= 0;
          return (
            <button
              type="button"
              key={o.id}
              aria-pressed={on}
              disabled={!on && picked.length >= MAX_GUESTS}
              onClick={() => pick(on ? picked.filter((x) => x !== o.id) : [...picked, o.id])}
            >
              {on && <Mark slot={slot} state="full" />}
              {o.name}
            </button>
          );
        })}
      </div>
      {picked.length > 0 && (
        <>
          <ul class="results">
            {picked.map((id, i) => {
              const both = together(own, days[i], today);
              const name = names.get(id) ?? '';
              return (
                <li key={id}>
                  <Mark slot={i} state="full" />
                  <span>
                    {both
                      ? t('web.compare.result', { name, habit: habit.name, with: both.with, without: both.without })
                      : t('web.compare.tooFew', { name })}
                  </span>
                </li>
              );
            })}
          </ul>
          <p class="hint">{t('web.compare.hint')}</p>
        </>
      )}
    </section>
  );
}

/** What is on the screen belongs to the days that were loaded, not to the tab that was clicked a moment ago. */
interface Loaded {
  year: boolean;
  span: Span;
  habitons: Habiton[];
}
interface Props {
  s: State;
  habit: Habit;
  act: (f: () => Promise<unknown>) => void;
  edit: () => void;
  back: () => void;
  fail: (m: string) => void;
}
export function HabitPage({ s, habit: h, act, edit, back, fail }: Props) {
  const [range, setRange] = useState(RANGES[0]);
  const [picked, setPicked] = useState<string[]>([]);
  const [past, setPast] = useState<Loaded | null>(null);
  const { today } = s;
  const year = isYear(range);
  const first = s.levels[h.id]?.first ?? null;
  const { from, to } = year ? yearSpan(range, first, today) : { from: addDays(today, 1 - range), to: today };
  const start = levelStart(h.goal, from, today);
  // Also with every new state of the server, because something may have been added.
  useEffect(() => {
    let current = true;
    call<Habiton[]>('GET', `/api/data/v1/habitons.json?from=${start}&to=${to}`).then(
      (habitons) => current && setPast({ year, span: { from, to, today: s.today }, habitons }),
      (e) => current && fail(e.message),
    );
    return () => {
      current = false;
    };
  }, [s, year, start, from, to, fail]);

  const rename = (name: string) => {
    const { id, archived: _, ...input } = h;
    act(() => call('PUT', `/api/habits/${id}`, { ...input, name }));
  };
  const tab = (n: number, label: string) => (
    <button type="button" key={n} aria-pressed={n === range} onClick={() => setRange(n)}>
      {label}
    </button>
  );
  return (
    <section class="habit-page">
      <p>
        <button type="button" class="quiet back" onClick={back}>
          {t('web.look.back')}
        </button>
      </p>
      <header class="form-head">
        <Disc kind={h.kind} mode={h.mode} size={112} avoid={isAvoided(h)} />
        <div>
          <h1>
            <Name key={h.id} name={h.name} set={rename} />
          </h1>
          <p class="facts">{[kindText(h), trackText(h), targetText(h)].filter(Boolean).join(', ')}</p>
        </div>
      </header>
      <div class="title">
        <fieldset class="tabs">
          <legend class="hidden">{t('web.look.range')}</legend>
          {RANGES.map((n) => tab(n, t('web.look.days', { n })))}
          {yearsOf(first, today).map((n) => tab(n, String(n)))}
        </fieldset>
        <button type="button" class="primary" onClick={edit}>
          {t('web.look.edit')}
        </button>
      </div>
      {past && <Past s={s} h={h} {...past} picked={picked} pick={setPicked} />}
    </section>
  );
}

/** The numbers next to the level, each with its name. Empty ones are left out. */
function factsOf(s: State, h: Habit, today: string | null, x: ReturnType<typeof lookBack>): [string, string][] {
  const avoid = isAvoided(h);
  const progress = s.progress.find((p) => p.id === h.id);
  const facts: [string, string][] = [
    [t(avoid ? 'web.look.daysHappened' : 'web.look.daysDone'), t('web.look.ofDays', { n: x.full, days: x.of })],
    [t('web.look.weeksDone'), h.goal ? '' : t('web.look.ofWeeks', { n: x.weeks.full, weeks: x.weeks.periods })],
    [t('web.look.partOn'), x.part && !avoid ? t('web.look.days', { n: x.part }) : ''],
    [t('web.look.total'), isOnce(h.mode) ? t('amount.times', { n: x.times }) : amount(h, x.total)],
    [t('web.log.today'), today ? standingText(h.goal, standingOf(h.goal, progress, today)) : ''],
  ];
  return facts.filter(([, value]) => value);
}

function Past(p: Loaded & { s: State; h: Habit; picked: string[]; pick: (ids: string[]) => void }) {
  const { s, h, year, span, habitons, picked } = p;
  const { today } = s;
  const avoid = isAvoided(h);
  const past = lookBack(h, habitons, span, year);
  const { days, months, part, level, weeks } = past;
  const others = s.habits.filter((o) => o.id !== h.id && !o.archived);
  const shown = picked.flatMap((id) => others.filter((o) => o.id === id));
  const guestDays = shown.map((o) => daysFor(o, habitons, span));
  const guests = shown.map((o, i) => ({ name: o.name, days: new Map(guestDays[i].map((d) => [d.day, d])) }));
  const facts = factsOf(s, h, year ? null : today, past);
  const share = year
    ? levelOfYear(h.goal, span.from.slice(0, 4))
    : levelOfText(h.goal, !h.goal || h.goal.period === 'day' ? days.length : level.periods);
  return (
    <div class="look-back" style={{ '--c': domains[domainOf(h.kind)].color }}>
      <dl>
        <div class="level">
          <dt>{t('web.level.name')}</dt>
          <dd>
            <strong>{t('web.level.percent', { n: level.percent })}</strong>
            {h.attempts && <small>{t('web.level.attempts', { n: level.withAttempts })}</small>}
            {!h.goal && <small>{t('web.level.weeks', { n: weeks.percent })}</small>}
            <span>{share}</span>
          </dd>
        </div>
        {facts.map(([name, value]) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <Compare habit={h} others={others} picked={shown.map((o) => o.id)} pick={p.pick} own={days} days={guestDays} today={today} />
      <Months months={months} year={year} today={today} avoid={avoid} guests={guests} />
      <ul class="legend">
        <li>
          <span class="look full">
            <Icon name={avoid ? 'avoid' : 'check'} size={11} />
          </span>
          {t(avoid ? 'web.look.happened' : 'web.look.done')}
        </li>
        {(part > 0 || canFallShort(h)) && !avoid && (
          <li>
            <span class="look part" />
            {t('web.look.part')}
          </li>
        )}
      </ul>
    </div>
  );
}
