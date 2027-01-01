// Every finished set, newest first. Only for corrections, charts are the job of other programs.
import { useEffect, useState } from 'preact/hooks';
import { counts } from '../../../shared/progress.ts';
import { call, type Habit, type Session, type State } from '../common/api.ts';
import { Disc } from '../common/look.tsx';
import { amount, longDay, t } from '../common/text.ts';
import { isAvoided } from '../habits/habit.ts';

/** As many as the server sends at once, see sessions() in store.ts. */
const RECENT = 200;

function Entry({ session, habit, remove }: { session: Session; habit?: Habit; remove: () => void }) {
  const value = amount(session, session.value);
  const short = session.target !== null && session.value < session.target;
  const text = () => {
    if (counts(session)) return value;
    return short ? t('web.log.short', { value, target: amount(session, session.target) }) : t('web.log.unfinished', { value });
  };
  return (
    <li class={counts(session) ? undefined : 'missed'}>
      <span class="row plain">
        {habit && <Disc kind={habit.kind} mode={habit.mode} size={40} rim={false} avoid={isAvoided(habit)} />}
        <span>
          <strong>{habit?.name ?? session.habitId}</strong>
          <small>{text()}</small>
        </span>
      </span>
      {session.device && <small class="from">{session.device}</small>}
      <time>{session.finishedAt.slice(11, 16)}</time>
      <button type="button" class="tool text" onClick={remove}>
        {t('web.log.delete')}
      </button>
    </li>
  );
}

export function Log({ s, act }: { s: State; act: (f: () => Promise<unknown>) => void }) {
  const [sessions, setSessions] = useState<Session[] | null>(null);
  const [all, setAll] = useState(false);
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new state means that something may have been added
  useEffect(() => {
    call<Session[]>('GET', all ? '/api/export.json' : '/api/sessions').then(setSessions, () => setSessions([]));
  }, [s, all]);
  const days = [...new Set(sessions?.map((x) => x.day))];
  return (
    <section>
      <div class="title">
        <h1>{t('web.nav.log')}</h1>
        {days.length > 0 && (
          <a class="button" href="/api/export.csv">
            {t('web.log.csv')}
          </a>
        )}
      </div>
      {sessions && !days.length && <p>{t('web.log.empty')}</p>}
      {days.map((day) => (
        <div key={day} class="day">
          <h2>{day === s.today ? t('web.log.today') : longDay(day, s.today)}</h2>
          <ul class="list">
            {sessions
              ?.filter((x) => x.day === day)
              .map((x) => (
                <Entry
                  key={x.id}
                  session={x}
                  habit={s.habits.find((h) => h.id === x.habitId)}
                  remove={() => act(() => call('DELETE', `/api/sessions/${x.id}`))}
                />
              ))}
          </ul>
        </div>
      ))}
      {!all && sessions?.length === RECENT && (
        <button type="button" onClick={() => setAll(true)}>
          {t('web.log.all')}
        </button>
      )}
    </section>
  );
}
