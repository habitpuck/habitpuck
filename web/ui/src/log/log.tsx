// Every habiton, newest first.
import { useEffect, useState } from 'preact/hooks';
import { addDays } from '../../../shared/calendar.ts';
import { counts, LOOK_BACK } from '../../../shared/progress.ts';
import { call, type Habit, type Habiton, type State } from '../common/api.ts';
import { Disc } from '../common/look.tsx';
import { longDay, resultText, t } from '../common/text.ts';
import { isAvoided } from '../habits/habit.ts';
import { Menu } from '../habits/habit-list.tsx';

/** What came of it, apart from the habit itself. */
function whatCameOf(h: Habiton): string {
  if (h.status === 'canceled') return t('web.log.canceled');
  return [resultText(h), !counts(h) && t('web.log.attempt')].filter(Boolean).join(', ');
}

function Entry({ habiton: h, habit, remove }: { habiton: Habiton; habit?: Habit; remove: () => void }) {
  return (
    <li class={counts(h) ? undefined : 'missed'}>
      <span class="row plain">
        {habit && <Disc kind={habit.kind} mode={habit.mode} size={40} rim={false} avoid={isAvoided(habit)} />}
        <span>
          <strong>{h.habit}</strong>
          <small>{whatCameOf(h)}</small>
        </span>
      </span>
      {h.puck && <small class="from">{h.puck}</small>}
      {h.endedAt && <time>{h.endedAt.slice(11, 16)}</time>}
      <button type="button" class="tool text" onClick={remove}>
        {t('web.log.delete')}
      </button>
    </li>
  );
}

/** The three tables of contract/data.md. */
function Downloads() {
  return (
    <Menu label={t('web.log.download')} named>
      {(['habitons', 'progress', 'habits'] as const).map((table) => (
        <a key={table} href={`/api/data/v1/${table}.csv`}>
          <strong>{t(`web.log.${table}`)}</strong>
          <small>{t(`web.log.${table}Hint`)}</small>
        </a>
      ))}
    </Menu>
  );
}

export function Log({ s, act }: { s: State; act: (f: () => Promise<unknown>) => void }) {
  const [habitons, setHabitons] = useState<Habiton[] | null>(null);
  const [all, setAll] = useState(false);
  const from = addDays(s.today, 1 - LOOK_BACK);
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new state means that something may have been added
  useEffect(() => {
    call<Habiton[]>('GET', `/api/data/v1/habitons.json${all ? '' : `?from=${from}`}`).then(
      (x) => setHabitons(x.reverse()),
      () => setHabitons([]),
    );
  }, [s, all, from]);
  const days = [...new Set(habitons?.map((x) => x.day))];
  const isMore = !all && Object.values(s.levels).some((x) => x.first && x.first < from);
  return (
    <section>
      <div class="title">
        <h1>{t('web.nav.log')}</h1>
        {(days.length > 0 || isMore) && <Downloads />}
      </div>
      {habitons && !days.length && !isMore && <p>{t('web.log.empty')}</p>}
      {days.map((day) => (
        <div key={day} class="day">
          <h2>{day === s.today ? t('web.log.today') : longDay(day, s.today)}</h2>
          <ul class="list">
            {habitons
              ?.filter((x) => x.day === day)
              .map((x) => (
                <Entry
                  key={x.id}
                  habiton={x}
                  habit={s.habits.find((h) => h.id === x.habitId)}
                  remove={() => act(() => call('DELETE', `/api/habitons/${x.id}`))}
                />
              ))}
          </ul>
        </div>
      ))}
      {habitons && isMore && (
        <button type="button" onClick={() => setAll(true)}>
          {t('web.log.all')}
        </button>
      )}
    </section>
  );
}
