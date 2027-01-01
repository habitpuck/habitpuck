// How a habit has been going: a calendar of the last weeks. Changing the habit is one click further.
import { useEffect, useState } from 'preact/hooks';
import { addDays, weekday } from '../../../shared/calendar.ts';
import type { GoalRow } from '../../../shared/progress.ts';
import { domains } from '../../generated/library.ts';
import { call, type Habit, type Session, type State } from '../common/api.ts';
import { Disc, Icon } from '../common/look.tsx';
import { Name } from '../common/name.tsx';
import { amount, kindText, longDay, standingText, streakText, t, targetText, trackText, weekdays } from '../common/text.ts';
import { domainOf, isAvoided, isOnce, standingOf } from './habit.ts';
import { type Day, lookBack } from './look-back.ts';

const RANGES = [30, 60, 90];

function Cell({ x, today }: { x: Day; today: string }) {
  const first = x.day.endsWith('-01');
  const month = new Date(`${x.day}T00:00:00Z`).toLocaleDateString(document.documentElement.lang, { month: 'short', timeZone: 'UTC' });
  const words = {
    full: t(x.avoid ? 'web.look.happened' : 'web.look.done'),
    part: t('web.look.part'),
    none: t('web.look.none'),
  }[x.state];
  const often = x.times > 1 ? `, ${t('amount.times', { n: x.times })}` : '';
  return (
    <td>
      <span class={`look ${x.state}${x.day === today ? ' today' : ''}`} title={`${longDay(x.day, today)}: ${words}${often}`}>
        {first && <small>{month}</small>}
        <span>{Number(x.day.slice(8))}</span>
        {x.state === 'full' && <Icon name={x.avoid ? 'avoid' : 'check'} size={11} />}
        <span class="hidden">{`${words}${often}`}</span>
      </span>
    </td>
  );
}

function Calendar({ days, today }: { days: Day[]; today: string }) {
  const blank = weekday(days[0].day) - 1;
  const cells: (Day | null)[] = [...Array<null>(blank).fill(null), ...days];
  while (cells.length % 7) cells.push(null);
  const weeks = Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7));
  const long = weekdays('long');
  return (
    <table class="calendar">
      <caption class="hidden">{t('web.look.calendar')}</caption>
      <thead>
        <tr>
          {weekdays().map((d, i) => (
            <th key={d} scope="col" abbr={long[i]}>
              {d}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {weeks.map((week) => (
          <tr key={week.find(Boolean)?.day}>
            {/* biome-ignore lint/suspicious/noArrayIndexKey: a weekday is nothing but its place in the week */}
            {week.map((x, i) => (x ? <Cell key={i} x={x} today={today} /> : <td key={i} />))}
          </tr>
        ))}
      </tbody>
    </table>
  );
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
  const [past, setPast] = useState<{ sessions: Session[]; goals: GoalRow[] } | null>(null);
  const from = addDays(s.today, 1 - range);
  // Also with every new state of the server, because something may have been added.
  useEffect(() => {
    let current = true;
    Promise.all([
      call<Session[]>('GET', `/api/sessions?from=${from}&to=${s.today}`),
      call<GoalRow[]>('GET', `/api/habits/${h.id}/goals`),
    ]).then(
      ([sessions, goals]) => current && setPast({ sessions, goals }),
      (e) => current && fail(e.message),
    );
    return () => {
      current = false;
    };
  }, [s, h.id, from, fail]);

  const avoid = isAvoided(h);
  const { days, full, times, total } = lookBack(h, past?.goals ?? [], past?.sessions ?? [], from, s.today);
  const progress = s.progress.find((p) => p.id === h.id);
  const standing = standingOf(h.goal, progress, s.today);
  const facts: [string, string][] = [
    [t(avoid ? 'web.look.daysHappened' : 'web.look.daysDone'), t('web.look.ofDays', { n: full, days: range })],
    isOnce(h.mode) ? [t('web.look.total'), t('amount.times', { n: times })] : [t('web.look.total'), amount(h, total)],
    [t('web.log.today'), standingText(h.goal, standing)],
    [t('web.look.streak'), streakText(h.goal, progress?.streak ?? 0)],
  ];
  const rename = (name: string) => {
    const { id, archived: _, ...input } = h;
    act(() => call('PUT', `/api/habits/${id}`, { ...input, name }));
  };
  return (
    <section class="habit-page">
      <p>
        <button type="button" class="quiet back" onClick={back}>
          {t('web.look.back')}
        </button>
      </p>
      <header class="form-head">
        <Disc kind={h.kind} mode={h.mode} size={112} avoid={avoid} />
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
          {RANGES.map((n) => (
            <button type="button" key={n} aria-pressed={n === range} onClick={() => setRange(n)}>
              {t('web.look.days', { n })}
            </button>
          ))}
        </fieldset>
        <button type="button" class="primary" onClick={edit}>
          {t('web.look.edit')}
        </button>
      </div>
      {past && (
        <div class="look-back" style={{ '--c': domains[domainOf(h.kind)].color }}>
          <div>
            <Calendar days={days} today={s.today} />
            <ul class="legend">
              <li>
                <span class="look full">
                  <Icon name={avoid ? 'avoid' : 'check'} size={11} />
                </span>
                {t(avoid ? 'web.look.happened' : 'web.look.done')}
              </li>
              {!avoid && (
                <li>
                  <span class="look part" />
                  {t('web.look.part')}
                </li>
              )}
            </ul>
          </div>
          <dl>
            {facts
              .filter(([, value]) => value)
              .map(([name, value]) => (
                <div key={name}>
                  <dt>{name}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
          </dl>
        </div>
      )}
    </section>
  );
}
