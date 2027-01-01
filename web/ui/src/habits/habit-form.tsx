// A habit in three tabs: track, target, remind. Only the first one is needed, all three can be used at any time.
import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import { type Capabilities, call, type Domain, type Habit, type HabitInput, type Puck, Refused } from '../common/api.ts';
import { Options, Tick } from '../common/fields.tsx';
import { Disc, Icon } from '../common/look.tsx';
import { Name } from '../common/name.tsx';
import { capital, remindText, t, targetText, trackText } from '../common/text.ts';
import { isVirtual } from '../pucks/boards.ts';
import { domainOf, isAvoided, kindsOf, newHabit, TABS, type Tab, tabFor, tidy } from './habit.ts';
import { RemindFields } from './remind-fields.tsx';
import { TargetFields } from './target-fields.tsx';
import { TrackFields } from './track-fields.tsx';

function Tabs({
  open,
  pick,
  answers,
  done,
}: {
  open: Tab;
  pick: (x: Tab) => void;
  answers: Record<Tab, string>;
  done: Record<Tab, boolean>;
}) {
  const go = (e: KeyboardEvent) => {
    const by = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!by) return;
    e.preventDefault();
    const next = TABS[(TABS.indexOf(open) + by + TABS.length) % TABS.length];
    pick(next);
    document.getElementById(`tab-${next}`)?.focus();
  };
  return (
    <div class="steps-tabs" role="tablist" aria-label={t('web.tab.label')} onKeyDown={go}>
      {TABS.map((x, i) => (
        <button
          type="button"
          key={x}
          id={`tab-${x}`}
          role="tab"
          aria-selected={x === open}
          aria-controls="tab-panel"
          tabIndex={x === open ? 0 : -1}
          onClick={() => pick(x)}
        >
          <span class={done[x] ? 'step-mark done' : 'step-mark'}>{done[x] ? <Icon name="check" size={16} /> : i + 1}</span>
          <span class="step-title">{t(`web.tab.${x}`)}</span>
          <span class="step-answer">{answers[x]}</span>
        </button>
      ))}
    </div>
  );
}

/** What the pucks that show this habit can do together. Without any puck yet, everything is possible. */
function abilities(pucks: Puck[], h: HabitInput): Capabilities {
  const shown = pucks.filter((p) => !h.pucks || h.pucks.includes(p.id));
  const some = (k: keyof Capabilities) => !shown.length || shown.some((p) => p.capabilities[k]);
  return {
    ...(pucks[0]?.capabilities ?? { touch: true, buttons: true, battery: true, clock: true, light: false, display: 0 }),
    sound: some('sound'),
    vibration: some('vibration'),
    motion: some('motion'),
  };
}

function Where({ h, set, pucks }: { h: HabitInput; set: (h: HabitInput) => void; pucks: Puck[] }) {
  const own = h.pucks ?? [];
  return (
    <fieldset class="where">
      <h3>{t('web.where.title')}</h3>
      <Options
        name="where"
        label={t('web.where.title')}
        value={h.pucks ? 'some' : 'all'}
        pick={(x) => set({ ...h, pucks: x === 'all' ? null : pucks.slice(0, 1).map((p) => p.id) })}
        options={[
          { id: 'all', label: t('web.where.all'), hint: t('web.where.allHint') },
          { id: 'some', label: t('web.where.some') },
        ]}
      />
      {h.pucks &&
        pucks.map((p) => (
          <Tick
            key={p.id}
            checked={own.includes(p.id)}
            set={(on) => set({ ...h, pucks: on ? [...own, p.id] : own.filter((x) => x !== p.id) })}
          >
            {p.name}
          </Tick>
        ))}
    </fieldset>
  );
}

interface Props {
  habit?: Habit;
  habits: Habit[];
  pucks: Puck[];
  /** The one that is being looked at. */
  puck: string;
  onDone: (note: string) => void;
  onCancel: () => void;
}
export function HabitForm({ habit, habits, pucks, puck, onDone, onCancel }: Props) {
  // With several pucks a new habit starts on the one that is being looked at.
  const [h, setH] = useState<HabitInput>(() => {
    if (!habit) return newHabit('other', pucks.length > 1 ? [puck] : null);
    const { id: _, archived: __, ...input } = habit;
    return input;
  });
  const [domain, setDomain] = useState<Domain | null>(habit ? domainOf(habit.kind) : null);
  const [chosen, setChosen] = useState(!!habit);
  const [open, setOpen] = useState<Tab>('track');
  const [error, setError] = useState('');
  /** Goes up to open the field for the name. A new habit starts with it. */
  const [askName, setAskName] = useState(habit ? 0 : 1);

  const others = habits.filter((o) => o.id !== habit?.id && !o.archived);
  const can = abilities(pucks, h);
  const target = targetText(tidy(h, others));

  const change = (x: HabitInput) => {
    setError('');
    setH(x);
  };
  const pickDomain = (d: Domain) => {
    setDomain(d);
    const only = kindsOf(d).length === 1;
    setChosen(only || domainOf(h.kind) === d);
    if (only) change({ ...h, kind: kindsOf(d)[0] });
  };
  /** Says what is wrong, and goes to where it can be put right. */
  const object = (code: string, message: string) => {
    setError(message);
    if (code === 'name') return setAskName(askName + 1);
    const tab = tabFor(code);
    if (tab) setOpen(tab);
  };
  const save = async (e: Event) => {
    e.preventDefault();
    if (!h.name.trim()) return object('name', t('web.error.name'));
    if (!chosen) return object('kind', t('web.error.kind'));
    try {
      await call(habit ? 'PUT' : 'POST', habit ? `/api/habits/${habit.id}` : '/api/habits', tidy(h, others));
      onDone(t('web.form.saved', { name: h.name.trim() }));
    } catch (x) {
      object(x instanceof Refused ? x.code : '', (x as Error).message);
    }
  };

  const panel: Record<Tab, () => ComponentChildren> = {
    track: () => (
      <TrackFields
        h={h}
        set={change}
        pickKind={(kind) => {
          setChosen(true);
          change({ ...h, kind });
        }}
        can={can}
        domain={domain}
        setDomain={pickDomain}
        chosen={chosen}
      />
    ),
    target: () => <TargetFields h={h} set={change} can={can} others={others} />,
    remind: () => <RemindFields h={h} set={change} can={can} virtual={pucks.every(isVirtual)} />,
  };
  const next = TABS[TABS.indexOf(open) + 1];
  return (
    <form class="form" onSubmit={save} noValidate>
      <h1 class="hidden">{t(habit ? 'web.form.editHabit' : 'web.habits.create')}</h1>
      <header class="form-head">
        <Disc kind={h.kind} mode={h.mode} size={112} parts={Math.min(h.goal?.times || 1, 31)} blank={!chosen} avoid={isAvoided(h)} />
        <Name live name={h.name} placeholder={t('web.what.nameExample')} ask={askName} set={(x) => change({ ...h, name: x })} />
      </header>
      <div>
        <Tabs
          open={open}
          pick={setOpen}
          answers={{
            track: chosen ? trackText(h) : t('web.tab.trackAsk'),
            target: capital(target) || t('web.tab.targetAsk'),
            remind: capital(remindText(h)) || t('web.tab.remindAsk'),
          }}
          done={{ track: chosen, target: !!target, remind: !!h.reminder }}
        />
        <div class="step-panel" role="tabpanel" id="tab-panel" aria-labelledby={`tab-${open}`}>
          {panel[open]()}
        </div>
      </div>
      {pucks.length > 1 && <Where h={h} set={change} pucks={pucks} />}
      <div class="sticky">
        {error && (
          <p class="error" role="alert">
            {error}
          </p>
        )}
        <div class="actions">
          <button type="submit" class="primary">
            {t('web.form.saveHabit')}
          </button>
          {next && (
            <button type="button" onClick={() => setOpen(next)}>
              {t('web.form.next', { step: t(`web.tab.${next}`) })}
            </button>
          )}
          <button type="button" class="quiet" onClick={onCancel}>
            {t('web.form.cancel')}
          </button>
        </div>
      </div>
    </form>
  );
}
