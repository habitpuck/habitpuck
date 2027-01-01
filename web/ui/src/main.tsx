import { render } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { call, type Habit, type State } from './common/api.ts';
import { t } from './common/text.ts';
import { HabitForm } from './habits/habit-form.tsx';
import { HabitPage } from './habits/habit-page.tsx';
import { Library } from './library/library.tsx';
import { Log } from './log/log.tsx';
import { Mine } from './pucks/mine.tsx';
import { Drawer } from './pucks/puck.tsx';
import { Setup } from './pucks/setup.tsx';
import { unsentIn } from './pucks/virtual.ts';
import { type Page, useRoute } from './route.ts';
import { FirstSetup } from './server.tsx';
import { Language, Settings } from './settings.tsx';
import { useServer, useVirtualPucks } from './state.ts';
import '../generated/tokens.css';
import './style.css';

type View = 'puck' | 'log' | 'settings';
const NOTE_MS = 4000;

const Alert = ({ text }: { text: string }) =>
  text ? (
    <p class="error" role="alert">
      {text}
    </p>
  ) : null;

function Nav({ s, view, go, speak }: { s: State; view?: View; go: (v: View) => void; speak: (language: string) => void }) {
  const puck: [View, string] = ['puck', t(s.pucks.length > 1 ? 'web.nav.pucks' : 'web.nav.puck')];
  const log: [View, string][] = s.pucks.length ? [['log', t('web.nav.log')]] : [];
  const pages: [View, string][] = s.server.fresh ? [] : [puck, ...log, ['settings', t('web.nav.settings')]];
  return (
    <nav aria-label={t('web.nav.label')}>
      <span class="brand">HabitPuck</span>
      {(s.server.fresh || !s.pucks.length) && view !== 'settings' && <Language pick={speak} />}
      {pages.map(([v, label]) => (
        <button type="button" key={v} aria-current={view === v ? 'page' : undefined} onClick={() => go(v)}>
          {label}
        </button>
      ))}
    </nav>
  );
}

/** What is highlighted in the menu. Nothing, while another puck is being added. */
function viewOf(page: Page, adding: boolean): View | undefined {
  if (page === 'log' || page === 'settings') return page;
  return adding ? undefined : 'puck';
}

function App() {
  const { s, load, broken } = useServer();
  const virtual = useVirtualPucks(s);
  const [note, setNote] = useState('');
  /** What went wrong with the last thing the user did. Stays until they do the next. */
  const [error, setError] = useState('');
  /** Goes up whenever pucks should fetch something new. */
  const [version, setVersion] = useState(0);

  useEffect(() => {
    if (!note) return;
    const timer = setTimeout(() => setNote(''), NOTE_MS);
    return () => clearTimeout(timer);
  }, [note]);
  const { route, go, replace, leave } = useRoute(() => {
    setError('');
    if (route.page === 'add') virtual.discard(); // not added after all
  });
  /** The puck that was looked at last. Forms and the library belong to it as well. */
  const current = useRef('');
  if (route.page === 'puck' && route.id) current.current = route.id;

  if (!s || !virtual.ready) {
    return (
      <main class="loading">
        <Alert text={broken} />
      </main>
    );
  }

  const changed = (said = '') => {
    if (said) setNote(said);
    setError('');
    setVersion((v) => v + 1);
    void load();
  };
  const act = (f: () => Promise<unknown>) => {
    f().then(
      () => changed(),
      (e) => setError(e.message),
    );
  };

  const { fresh } = s.server;
  const { page: at, id } = route;
  const setup = at === 'add' || (!s.pucks.length && at !== 'settings') || virtual.fresh !== undefined;
  const puck = s.pucks.find((p) => p.id === current.current) ?? s.pucks[0];
  const added = (puck: string) => {
    virtual.keep();
    replace('puck', puck);
    void load();
  };
  const removePuck = (id: string) => {
    const slot = virtual.slotOf(id);
    act(async () => {
      await call('DELETE', `/api/pucks/${id}`);
      virtual.drop(slot);
      replace('puck');
    });
  };
  const visit = (page: Page, id?: string) => {
    setError('');
    if (setup) virtual.discard();
    go(page, id);
  };
  const close = () => {
    setError('');
    leave();
  };
  const saved = (said: string) => {
    changed(said);
    leave();
  };

  const puckPage = () => (
    <Mine
      s={s}
      puck={puck}
      here={virtual.slotOf(puck.id) !== undefined}
      go={visit}
      act={act}
      select={(id) => visit('puck', id)}
      addPuck={(place) => visit('add', place)}
      removePuck={removePuck}
      notify={setNote}
      fail={setError}
    />
  );
  const setupPage = () => {
    const waiting = virtual.fresh !== undefined;
    const unsent = virtual.fresh === undefined ? 0 : unsentIn(virtual.fresh);
    const own = { pucks: s.pucks, place: at === 'add' ? id : '', waiting, unsent, start: virtual.start, virtual: s.server.virtualPucks };
    const cancel = () => {
      virtual.discard();
      if (at === 'add') close();
    };
    return <Setup {...own} onError={setError} onCancel={s.pucks.length ? cancel : undefined} onAdded={added} />;
  };
  const habitForm = (habit?: Habit) => (
    <HabitForm key={id} habit={habit} habits={s.habits} pucks={s.pucks} puck={puck.id} onDone={saved} onCancel={close} />
  );
  const page = () => {
    if (setup) return setupPage();
    const habit = s.habits.find((h) => h.id === id);
    switch (at) {
      case 'log':
        return <Log s={s} act={act} />;
      case 'settings':
        return <Settings s={s} act={act} notify={setNote} fail={setError} />;
      case 'new':
        return habitForm();
      case 'library':
        return (
          <Library habits={s.habits} puck={s.pucks.length > 1 ? puck.id : undefined} onError={setError} onDone={saved} onCancel={close} />
        );
      case 'edit':
        return habit ? habitForm(habit) : puckPage();
      case 'habit':
        return habit ? <HabitPage s={s} habit={habit} act={act} edit={() => visit('edit', id)} back={close} fail={setError} /> : puckPage();
      default:
        return puckPage();
    }
  };
  return (
    <div class="shell">
      <main>
        <Nav
          s={s}
          view={viewOf(at, setup && s.pucks.length > 0)}
          go={(v) => visit(v, v === 'puck' ? puck?.id : undefined)}
          speak={(language) => act(() => call('PUT', '/api/settings', { ...s.settings, language }))}
        />
        {s.server.mode !== 'production' && <p class="note">{t(`web.${s.server.mode}`)}</p>}
        <Alert text={error || broken} />
        {note && (
          <p class="note" role="status">
            {note}
          </p>
        )}
        {fresh ? <FirstSetup server={s.server} done={changed} fail={setError} /> : page()}
      </main>
      {!fresh && virtual.slots.length > 0 && (
        <Drawer
          slots={virtual.slots}
          fresh={virtual.fresh}
          pucks={s.pucks}
          version={version}
          dev={s.server.mode === 'development'}
          onSynced={load}
        />
      )}
    </div>
  );
}

const root = document.getElementById('app');
if (root) render(<App />, root);
