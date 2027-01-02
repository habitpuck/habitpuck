// The habits of a puck: what is planned, and how much of a habit it has become.
import type { ComponentChildren } from 'preact';
import { useRef } from 'preact/hooks';
import type { Habit, Progress, State } from '../common/api.ts';
import { Disc, Icon } from '../common/look.tsx';
import { capital, kindText, levelNote, limitText, planText, remindText, signalText, standingText, t } from '../common/text.ts';
import { isAvoided, standingOf } from './habit.ts';
import { useReorder } from './reorder.ts';

/** `named` shows the label instead of three dots. */
export function Menu({ label, named, children }: { label: string; named?: boolean; children: ComponentChildren }) {
  const box = useRef<HTMLDetailsElement>(null);
  const close = () => box.current?.removeAttribute('open');
  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: only closes the menu after something in it was used
    <details
      class="menu"
      ref={box}
      onClick={(e) => (e.target as Element).closest('button, a') && close()}
      onFocusOut={(e) => !box.current?.contains(e.relatedTarget as Node) && close()}
    >
      {named ? (
        <summary class="button">{label}</summary>
      ) : (
        <summary aria-label={label} title={label}>
          <Icon name="more" size={22} />
        </summary>
      )}
      <div>{children}</div>
    </details>
  );
}

/** The large number, and the attempts behind it. The bar says the same thing as the words. */
function LevelCell({ h, s, since }: { h: Habit; s: State; since: number | null }) {
  const x = s.levels[h.id];
  if (!x) return <span class="cell" />;
  const some = x.percent > 0 || x.withAttempts > 0 || isAvoided(h);
  return (
    <span class="cell how">
      {some && (
        <>
          <strong>{t('web.level.percent', { n: x.percent })}</strong>
          <span class="bar" aria-hidden="true">
            {h.attempts && <i class="tried" style={{ width: `${x.withAttempts}%` }} />}
            <i style={{ width: `${x.percent}%` }} />
          </span>
        </>
      )}
      <small>{levelNote(h, x, since)}</small>
    </span>
  );
}

function Row({ h, p, s, open }: { h: Habit; p?: Progress; s: State; open: () => void }) {
  const standing = standingOf(h.goal, p, s.today);
  const avoid = isAvoided(h);
  const full = h.goal?.every && standing.state === 'done';
  const done = full ? 1 : standing.completions;
  const reminder = h.reminder && `${capital(remindText(h))}, ${signalText(h.reminder.signals)}`;
  return (
    <button type="button" class="row" onClick={open}>
      <Disc kind={h.kind} mode={h.mode} avoid={avoid} size={64} parts={h.goal?.times || 1} filled={avoid || !h.goal ? 0 : done} />
      <span class="cell what">
        <strong>{h.name}</strong>
        {reminder && (
          <span class="reminds" title={reminder}>
            <Icon name="bell" size={16} />
            <span class="hidden">{reminder}</span>
          </span>
        )}
        <small>{planText(h)}</small>
        {s.pucks.length > 1 && !h.pucks && <small>{t('web.where.badge')}</small>}
        {/* What the disc shows with its picture and its rim. */}
        <span class="hidden">{[kindText(h), standingText(h.goal, standing), limitText(h.goal, standing)].filter(Boolean).join(', ')}</span>
      </span>
      <LevelCell h={h} s={s} since={standing.since} />
    </button>
  );
}

interface ListProps {
  habits: Habit[];
  s: State;
  /** Shows how it has been going. */
  open: (h: Habit) => void;
  menu: (h: Habit) => ComponentChildren;
  reorder: (ids: string[]) => Promise<unknown>;
}
export function HabitList({ habits, s, open, menu, reorder }: ListProps) {
  const { list, order, handle, row } = useReorder(
    habits.map((h) => h.id),
    reorder,
  );
  const shown = order.flatMap((id) => habits.filter((h) => h.id === id));
  const several = shown.length > 1;
  return (
    <>
      <div class={several ? 'list-head sortable' : 'list-head'} aria-hidden="true">
        <span>{t('web.nav.habits')}</span>
        <span>
          {t('web.level.name')} <small>{t('web.level.recent')}</small>
        </span>
      </div>
      <ul class="list habits" ref={list}>
        {shown.map((h, i) => (
          <li key={h.id} {...row(i)}>
            {several && (
              <button
                type="button"
                class="grip"
                title={t('web.habits.moveHint')}
                aria-label={t('web.habits.move', { name: h.name, n: i + 1, all: shown.length })}
                {...handle(i)}
              >
                <Icon name="grip" size={28} />
              </button>
            )}
            <Row h={h} s={s} p={s.progress.find((x) => x.id === h.id)} open={() => open(h)} />
            {menu(h)}
          </li>
        ))}
      </ul>
    </>
  );
}
