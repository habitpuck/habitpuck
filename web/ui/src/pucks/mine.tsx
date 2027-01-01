// The page of a puck: how it is doing, and the habits on it.
import { useRef, useState } from 'preact/hooks';
import { call, type Habit, type Puck, type State } from '../common/api.ts';
import { Disc, Face, Icon } from '../common/look.tsx';
import { Name } from '../common/name.tsx';
import { ago, allOf, boardName, t } from '../common/text.ts';
import { isOn, isToday, standingOf } from '../habits/habit.ts';
import { HabitList, Menu } from '../habits/habit-list.tsx';
import { download, readHabits } from '../library/share.ts';
import { isVirtual } from './boards.ts';
import { Abilities } from './setup.tsx';

type Act = (f: () => Promise<unknown>) => void;
const archive = (act: Act, h: Habit, on: boolean) => act(() => call('PUT', `/api/habits/${h.id}/archived`, { archived: on }));

function Manage({ puck, remove }: { puck: Puck; remove: () => void }) {
  const [sure, setSure] = useState(false);
  return (
    <details class="manage">
      <summary>{t('web.puck.manage')}</summary>
      <Abilities can={puck.capabilities} />
      {sure ? (
        <div class="inline">
          <p>{t('web.puck.removeHint')}</p>
          <button type="button" class="primary" onClick={remove}>
            {t('web.puck.remove')}
          </button>
          <button type="button" onClick={() => setSure(false)}>
            {t('web.form.cancel')}
          </button>
        </div>
      ) : (
        <button type="button" class="quiet" onClick={() => setSure(true)}>
          {t('web.puck.remove')}
        </button>
      )}
    </details>
  );
}

/** Two ways to the first habit, and to every further one. */
function Start({ go, load }: { go: Go; load: () => void }) {
  return (
    <>
      <div class="ways">
        <button type="button" onClick={() => go('new')}>
          <Icon name="plus" size={34} />
          <strong>{t('web.habits.create')}</strong>
          <span>{t('web.habits.createHint')}</span>
        </button>
        <button type="button" onClick={() => go('library')}>
          <Icon set="kind" name="learn" size={34} />
          <strong>{t('web.library.pick')}</strong>
          <span>{t('web.library.pickHint')}</span>
        </button>
      </div>
      <p>
        <button type="button" class="quiet" onClick={load}>
          {t('web.habits.importFile')}
        </button>
      </p>
    </>
  );
}

/** Everything that belongs to today, as pieces for the face. */
function dayOf(s: State, habits: Habit[]) {
  const all = habits.map(({ id, kind, goal }) => {
    const p = s.progress.find((x) => x.id === id);
    return { kind, goal, standing: standingOf(goal, p, s.today) };
  });
  const daily = all.filter((x) => isToday(x.goal, x.standing));
  const done = all.filter((x) => x.standing.state === 'done' && (x.goal?.period !== 'day' || x.standing.completions > 0));
  return {
    daily: daily.length,
    left: daily.filter((x) => x.standing.state !== 'done').length,
    done: done.map((x) => x.kind),
    total: new Set([...daily, ...done]).size,
  };
}

/** To another page, see route.ts. */
type Go = (page: 'new' | 'library' | 'habit', id?: string) => void;

/** The table of habits, with what can be done to all of them and to each one. */
function Habits({ s, puck, habits, go, act, load }: { s: State; puck: Puck; habits: Habit[]; go: Go; act: Act; load: () => void }) {
  const move = (i: number, by: number) => {
    // Swaps with the neighbour on this puck. Habits of other pucks in between keep their place.
    const ids = s.habits.filter((h) => !h.archived).map((h) => h.id);
    const a = ids.indexOf(habits[i].id);
    const b = ids.indexOf(habits[i + by].id);
    [ids[a], ids[b]] = [ids[b], ids[a]];
    act(() => call('PUT', '/api/habits/order', ids));
  };
  const menu = (h: Habit, i: number) => (
    <Menu label={t('web.habits.actions', { name: h.name })}>
      <button type="button" disabled={i === 0} onClick={() => move(i, -1)}>
        {t('web.habits.up')}
      </button>
      <button type="button" disabled={i === habits.length - 1} onClick={() => move(i, 1)}>
        {t('web.habits.down')}
      </button>
      <button type="button" onClick={() => download([h])}>
        {t('web.habits.export')}
      </button>
      <button type="button" onClick={() => archive(act, h, true)}>
        {t('web.habits.archive')}
      </button>
    </Menu>
  );
  if (!habits.length) {
    return (
      <>
        <div class="title">
          <h2>{t('web.nav.habits')}</h2>
        </div>
        <Start go={go} load={load} />
      </>
    );
  }
  return (
    <>
      <div class="title">
        <h2>{t('web.nav.habits')}</h2>
        <div class="actions">
          <button type="button" class="primary" onClick={() => go('new')}>
            <Icon name="plus" size={20} />
            {t('web.habits.create')}
          </button>
          <button type="button" onClick={() => go('library')}>
            {t('web.library.pick')}
          </button>
          <Menu label={t('web.habits.more')}>
            <button type="button" onClick={load}>
              {t('web.habits.import')}
            </button>
            <button type="button" onClick={() => download(habits)}>
              {t('web.habits.exportAll')}
            </button>
          </Menu>
        </div>
      </div>
      <HabitList key={puck.id} habits={habits} s={s} open={(h) => go('habit', h.id)} menu={menu} />
    </>
  );
}

function Head({
  s,
  puck,
  here,
  habits,
  act,
  remove,
  connect,
}: {
  s: State;
  puck: Puck;
  here: boolean;
  habits: Habit[];
  act: Act;
  remove: () => void;
  connect: () => void;
}) {
  const day = dayOf(s, habits);
  const rest = day.daily ? 'web.today.done' : 'web.today.free';
  const verdict = day.left ? t('web.today.open', { n: day.left }) : t(rest);
  const facts = [
    boardName(puck.board),
    puck.battery === null ? '' : t('web.puck.battery', { n: puck.battery }),
    puck.lastSync ? t('web.puck.synced', { when: ago(puck.lastSync) }) : t('web.puck.never'),
  ];
  return (
    <header class="mine">
      <Face done={day.done} total={day.total} />
      <div>
        <h1>
          <Name key={puck.id} name={puck.name} set={(name) => act(() => call('PUT', `/api/pucks/${puck.id}`, { name }))} />
        </h1>
        <p class="state">{habits.length ? verdict : t('web.habits.empty')}</p>
        <p class="facts">{facts.filter(Boolean).join(', ')}</p>
        {isVirtual(puck) && puck.linked && !here && <p class="note">{t('web.puck.elsewhere')}</p>}
        {!puck.linked && (
          <p class="note">
            {t('web.puck.unlinked')}{' '}
            <button type="button" class="link" onClick={connect}>
              {t('web.puck.connect')}
            </button>
          </p>
        )}
        <Manage key={puck.id} puck={puck} remove={remove} />
      </div>
    </header>
  );
}

interface Props {
  s: State;
  puck: Puck;
  here: boolean;
  go: Go;
  act: Act;
  select: (id: string) => void;
  /** `place` is the puck that a new device takes the place of. */
  addPuck: (place?: string) => void;
  removePuck: (id: string) => void;
  notify: (m: string) => void;
  fail: (m: string) => void;
}
export function Mine({ s, puck, here, go, act, select, addPuck, removePuck, notify, fail }: Props) {
  const file = useRef<HTMLInputElement>(null);
  const several = s.pucks.length > 1;
  const active = s.habits.filter((h) => !h.archived);
  const habits = active.filter((h) => isOn(h, puck.id));
  const nowhere = active.filter((h) => h.pucks?.length === 0);
  const archived = s.habits.filter((h) => h.archived);

  const load = async (f?: File) => {
    if (!f) return;
    try {
      const r = await readHabits(f, several ? puck.id : undefined);
      const left = r.skipped.length ? t('web.habits.skipped', { names: allOf(r.skipped) }) : '';
      const other = r.changed.length ? t('web.habits.changed', { names: allOf(r.changed) }) : '';
      notify([t('web.habits.imported', { n: r.habits }), other, left].filter(Boolean).join('. '));
      act(async () => {});
    } catch (e) {
      fail((e as Error).message);
    }
  };
  const take = ({ id, archived: _, ...h }: Habit) => act(() => call('PUT', `/api/habits/${id}`, { ...h, pucks: [puck.id] }));

  return (
    <section>
      {several && (
        <fieldset class="tabs">
          <legend class="hidden">{t('web.nav.pucks')}</legend>
          {s.pucks.map((p) => (
            <button type="button" key={p.id} aria-pressed={p.id === puck.id} onClick={() => select(p.id)}>
              {p.name}
            </button>
          ))}
        </fieldset>
      )}
      <Head s={s} puck={puck} here={here} habits={habits} act={act} remove={() => removePuck(puck.id)} connect={() => addPuck(puck.id)} />
      <input
        ref={file}
        type="file"
        accept=".json,application/json"
        hidden
        onChange={(e) => {
          void load(e.currentTarget.files?.[0]);
          e.currentTarget.value = '';
        }}
      />
      <Habits s={s} puck={puck} habits={habits} go={go} act={act} load={() => file.current?.click()} />
      <Shelf title={t('web.where.none')} habits={nowhere} label={t('web.where.put', { puck: puck.name })} use={take} />
      <Shelf title={t('web.habits.archived')} habits={archived} label={t('web.habits.restore')} use={(h) => archive(act, h, false)} />
      <p class="another">
        <button type="button" onClick={() => addPuck()}>
          <Icon name="puck" size={20} />
          {t('web.puck.add')}
        </button>
      </p>
    </section>
  );
}

/** Habits that are not in use, with one way back. */
function Shelf({ title, habits, label, use }: { title: string; habits: Habit[]; label: string; use: (h: Habit) => void }) {
  if (!habits.length) return null;
  return (
    <>
      <h2>{title}</h2>
      <ul class="list faded">
        {habits.map((h) => (
          <li key={h.id}>
            <span class="row plain">
              <Disc kind={h.kind} mode={h.mode} size={40} rim={false} />
              <strong>{h.name}</strong>
            </span>
            <button type="button" class="tool text" onClick={() => use(h)}>
              {label}
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}
