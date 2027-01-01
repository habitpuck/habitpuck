// The habits of a puck as a table: what is tracked, the target, the reminder, and how each one is doing.
import type { ComponentChildren } from 'preact';
import { useRef } from 'preact/hooks';
import type { Habit, Progress, State } from '../common/api.ts';
import { Disc, Icon } from '../common/look.tsx';
import {
  amountText,
  capital,
  goalText,
  kindText,
  limitText,
  remindText,
  signalText,
  standingText,
  streakText,
  t,
  trackText,
  triggerText,
} from '../common/text.ts';
import { isAvoided, type Standing, standingOf } from './habit.ts';

export function Menu({ label, children }: { label: string; children: ComponentChildren }) {
  const box = useRef<HTMLDetailsElement>(null);
  const close = () => box.current?.removeAttribute('open');
  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: only closes the menu after one of its buttons was used
    <details
      class="menu"
      ref={box}
      onClick={(e) => (e.target as Element).closest('button') && close()}
      onFocusOut={(e) => !box.current?.contains(e.relatedTarget as Node) && close()}
    >
      <summary aria-label={label} title={label}>
        <Icon name="more" size={22} />
      </summary>
      <div>{children}</div>
    </details>
  );
}

/** Without a target there is nothing to be open or done, so there is no sign for it. */
const MARK = { done: 'check', part: 'open', open: 'open', off: 'minus', free: '', avoid: 'avoid' } as const;
/** Says it with a sign and with words. The colour of the rim only repeats it. */
export function Status({ standing, text, more }: { standing: Standing; text: string; more?: string }) {
  if (!text) return <span class="status" />;
  const sign = MARK[standing.state];
  return (
    <span class={`status ${standing.state}`}>
      {sign && (
        <span class="status-mark">
          <Icon name={sign} size={13} />
        </span>
      )}
      <span>
        {text}
        {more && <small>{more}</small>}
      </span>
    </span>
  );
}

/** The three answers of the form, in the order of its tabs. */
function Steps({ h }: { h: Habit }) {
  const more = [amountText(h), triggerText(h.trigger)].filter(Boolean).join(', ');
  return (
    <>
      <span class="cell" data-step={t('web.tab.track')}>
        {trackText(h)}
      </span>
      <span class={h.goal ? 'cell' : 'cell none'} data-step={t('web.tab.target')}>
        {h.goal ? capital(goalText(h.goal)) : t('web.aim.none')}
        {more && <small>{more}</small>}
      </span>
      <span class={h.reminder ? 'cell' : 'cell none'} data-step={t('web.tab.remind')}>
        {capital(remindText(h)) || t('web.remind.none')}
        {h.reminder && (
          <small class="signalled">
            <Icon name="bell" size={14} />
            {signalText(h.reminder.signals)}
          </small>
        )}
      </span>
    </>
  );
}

function Row({ h, p, s, open }: { h: Habit; p?: Progress; s: State; open: () => void }) {
  const standing = standingOf(h.goal, p, s.today);
  const avoid = isAvoided(h);
  const full = h.goal?.every && standing.state === 'done';
  const done = full ? 1 : standing.completions + (p?.setsToday ?? 0) / h.sets;
  return (
    <button type="button" class="row" onClick={open}>
      <Disc kind={h.kind} mode={h.mode} avoid={avoid} size={64} parts={h.goal?.times || 1} filled={avoid || !h.goal ? 0 : done} />
      <span class="cell what">
        <strong>{h.name}</strong>
        <small>{kindText(h)}</small>
        {s.pucks.length > 1 && !h.pucks && <small>{t('web.where.badge')}</small>}
      </span>
      <Steps h={h} />
      <Status
        standing={standing}
        text={standingText(h.goal, standing)}
        more={limitText(h.goal, standing) || streakText(h.goal, p?.streak ?? 0)}
      />
    </button>
  );
}

export function HabitList({
  habits,
  s,
  open,
  menu,
}: {
  habits: Habit[];
  s: State;
  /** Shows how it has been going. */
  open: (h: Habit) => void;
  menu: (h: Habit, i: number) => ComponentChildren;
}) {
  return (
    <>
      <div class="list-head" aria-hidden="true">
        <span>{t('web.nav.habits')}</span>
        <span>{t('web.tab.track')}</span>
        <span>{t('web.tab.target')}</span>
        <span>{t('web.tab.remind')}</span>
        <span>{t('web.log.today')}</span>
      </div>
      <ul class="list habits">
        {habits.map((h, i) => (
          <li key={h.id}>
            <Row h={h} s={s} p={s.progress.find((x) => x.id === h.id)} open={() => open(h)} />
            {menu(h, i)}
          </li>
        ))}
      </ul>
    </>
  );
}
