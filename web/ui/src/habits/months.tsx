// Days as a calendar, month by month, with room for other habits below each day.
import { weekday } from '../../../shared/calendar.ts';
import { Icon } from '../common/look.tsx';
import { longDay, monthName, t, weekdays } from '../common/text.ts';
import type { Day, Month } from './look-back.ts';

/** Another habit in the same calendar. Its place and its shape tell which one it is, the colour only repeats it. */
export interface Guest {
  name: string;
  days: Map<string, Day>;
}
export const MAX_GUESTS = 3;

export const Mark = ({ slot, state }: { slot: number; state: Day['state'] }) => (
  <i class={`mark slot-${slot} ${state}`} aria-hidden="true" />
);

const WORDS = { full: 'web.look.done', part: 'web.look.part', none: 'web.look.none' } as const;
const word = (d: Day, avoid: boolean) => t(avoid && d.state === 'full' ? 'web.look.happened' : WORDS[d.state]);

function Cell({ x, today, avoid, guests }: { x: Day; today: string; avoid: boolean; guests: Guest[] }) {
  const often = x.times > 1 ? `, ${t('amount.times', { n: x.times })}` : '';
  const others = guests.map((g) => ({ name: g.name, d: g.days.get(x.day) ?? { ...x, state: 'none' as const, times: 0 } }));
  const words = [`${word(x, avoid)}${often}`, ...others.filter((o) => o.d.state !== 'none').map((o) => `${o.name}: ${word(o.d, false)}`)];
  return (
    <td>
      <span class={`look ${x.state}${x.day === today ? ' today' : ''}`} title={`${longDay(x.day, today)}: ${words.join('; ')}`}>
        <span>{Number(x.day.slice(8))}</span>
        {x.state === 'full' && <Icon name={avoid ? 'avoid' : 'check'} size={11} />}
        <span class="hidden">{words.join('; ')}</span>
      </span>
      {others.length > 0 && (
        <span class="marks">
          {others.map((o, i) => (
            <Mark key={o.name} slot={i} state={o.d.state} />
          ))}
        </span>
      )}
    </td>
  );
}

interface Shown {
  /** All of them belong to the same year, so nobody has to say which. */
  year: boolean;
  today: string;
  avoid: boolean;
  guests: Guest[];
}
function One({ m, year, today, avoid, guests }: Shown & { m: Month }) {
  const cells: (Day | null)[] = [...Array<null>(weekday(m.days[0].day) - 1).fill(null), ...m.days];
  while (cells.length % 7) cells.push(null);
  const weeks = Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7));
  const long = weekdays('long');
  const { percent, periods } = m.level;
  const name = monthName(m.start, year ? m.start : today);
  return (
    <section class="month">
      <h2>
        {name}
        {periods > 0 && <span>{t('web.level.percent', { n: percent })}</span>}
      </h2>
      {periods > 0 && (
        <div class="bar" aria-hidden="true">
          <i style={{ width: `${percent}%` }} />
        </div>
      )}
      <table>
        <caption class="hidden">{name}</caption>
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
              {week.map((x, i) => (x ? <Cell key={i} x={x} today={today} avoid={avoid} guests={guests} /> : <td key={i} />))}
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

/** Two months side by side, or a whole year with smaller days. */
export function Months({ months, ...rest }: Shown & { months: Month[] }) {
  return (
    <div class={rest.year ? 'calendar year' : 'calendar'}>
      {months.map((m) => (
        <One key={m.start} m={m} {...rest} />
      ))}
    </div>
  );
}
