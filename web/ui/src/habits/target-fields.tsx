// The second tab, optional: what for, how often, how much, and what starts it.
import { useState } from 'preact/hooks';
import { canFallShort } from '../../../shared/progress.ts';
import type { Capabilities, Goal, Habit, HabitInput } from '../common/api.ts';
import { NumberField, Options, SignalFields, Tick } from '../common/fields.tsx';
import { Icon } from '../common/look.tsx';
import { t, weekdays } from '../common/text.ts';
import {
  AIMS,
  aimOf,
  cue,
  goalFor,
  isAvoided,
  isOnce,
  RHYTHMS,
  type Rhythm,
  rhythmOf,
  TRIGGERS,
  wayOf,
  withAim,
  withTarget,
  withTrigger,
} from './habit.ts';

interface Props {
  h: HabitInput;
  set: (h: HabitInput) => void;
}

function Days({ days, set }: { days: number[]; set: (d: number[]) => void }) {
  const long = weekdays('long');
  return (
    <fieldset class="days">
      <legend class="hidden">{t('web.rhythm.days')}</legend>
      {weekdays().map((name, i) => {
        const day = i + 1;
        const on = days.includes(day);
        return (
          <button
            type="button"
            key={day}
            aria-pressed={on}
            aria-label={long[i]}
            onClick={() => set(on ? days.filter((d) => d !== day) : [...days, day].sort())}
          >
            {name}
            {on && <Icon name="check" size={11} />}
          </button>
        );
      })}
    </fieldset>
  );
}

function RhythmFields({ goal, set }: { goal: Goal; set: (g: Goal) => void }) {
  // Kept apart from the goal, so that typing "1" on the way to "10" does not change the choice.
  const [rhythm, setRhythm] = useState(rhythmOf(goal));
  const pick = (r: Rhythm) => {
    setRhythm(r);
    set(goalFor(r));
  };
  const times = (n: number) => set({ ...goal, times: n });
  return (
    <>
      <Options
        name="rhythm"
        label={t('web.when.often')}
        value={rhythm}
        pick={pick}
        options={RHYTHMS.map((r) => ({ id: r, label: t(`web.rhythm.${r}`) }))}
      />
      {rhythm === 'days' && <Days days={goal.days ?? []} set={(days) => set({ ...goal, days })} />}
      {rhythm === 'every' && (
        <div class="sentence">
          <span>{t('web.when.every')}</span>
          <NumberField label={t('web.rhythm.every')} min={2} max={90} value={goal.every ?? 0} set={(every) => set({ ...goal, every })} />
          <span>{t('web.when.everyDays')}</span>
        </div>
      )}
      {rhythm !== 'daily' && rhythm !== 'every' && (
        <div class="sentence">
          <NumberField label={t('web.when.often')} max={100} value={goal.times} set={times} />
          <span>{t(`web.when.times.${goal.period}`, { n: goal.times })}</span>
        </div>
      )}
      {rhythm === 'every' && <p class="hint">{t('web.when.everyHint')}</p>}
    </>
  );
}

const PERIODS = ['day', 'week', 'month'] as const;
/** For habits to avoid: never, or no more often than that. */
function LimitFields({ goal, set }: { goal: Goal; set: (g: Goal) => void }) {
  const [some, setSome] = useState(goal.times > 0);
  const pick = (x: 'never' | 'some') => {
    setSome(x === 'some');
    set(x === 'some' ? { times: 1, period: 'week', atMost: true } : { times: 0, period: 'day', atMost: true });
  };
  return (
    <>
      <Options
        name="limit"
        label={t('web.avoid.howOften')}
        value={some ? 'some' : 'never'}
        pick={pick}
        options={[
          { id: 'never', label: t('web.avoid.not') },
          { id: 'some', label: t('web.avoid.some'), hint: t('web.avoid.someHint') },
        ]}
      />
      {some && (
        <div class="sentence">
          <span>{t('web.avoid.atMost')}</span>
          <NumberField label={t('web.avoid.howOften')} max={100} value={goal.times} set={(times) => set({ ...goal, times })} />
          <select
            aria-label={t('web.avoid.period')}
            value={goal.period}
            onChange={(e) => set({ ...goal, period: e.currentTarget.value as Goal['period'] })}
          >
            {PERIODS.map((x) => (
              <option key={x} value={x}>
                {t(`web.when.times.${x}`, { n: goal.times })}
              </option>
            ))}
          </select>
        </div>
      )}
    </>
  );
}

function Time({ h, set }: Props) {
  const target = h.target ?? 0;
  const [minutes, setMinutes] = useState(target >= 120 && target % 60 === 0);
  const factor = minutes ? 60 : 1;
  const change = (inMinutes: boolean) => {
    set({ ...h, target: Math.round((target / factor) * (inMinutes ? 60 : 1)) });
    setMinutes(inMinutes);
  };
  return (
    <>
      <NumberField
        label={t('web.target.number')}
        step="any"
        min={0}
        value={target / factor}
        set={(n) => set({ ...h, target: Math.round(n * factor) })}
      />
      <select aria-label={t('web.how.unit')} value={minutes ? 'min' : 's'} onChange={(e) => change(e.currentTarget.value === 'min')}>
        <option value="s">{t('web.how.seconds')}</option>
        <option value="min">{t('web.how.minutes')}</option>
      </select>
    </>
  );
}

/** A number or a time may have to be reached. Without that, anything counts. */
function Amount({ h, set, can }: Props & { can: Capabilities }) {
  const timed = wayOf(h.mode) === 'time';
  const what = timed ? 'Time' : 'Count';
  return (
    <>
      <h3>{t('web.target.amount')}</h3>
      <Options
        name="amount"
        label={t('web.target.amount')}
        value={h.target === null ? 'any' : 'fixed'}
        pick={(x) => set(withTarget(h, x === 'any' ? null : timed ? 600 : 10))}
        options={[
          { id: 'any', label: t(`web.target.any${what}`), hint: t(`web.target.any${what}Hint`) },
          { id: 'fixed', label: t(`web.target.fixed${what}`), hint: t(`web.target.fixed${what}Hint`) },
        ]}
      />
      {h.target !== null && (
        <>
          <div class="sentence">
            {timed ? (
              <Time h={h} set={set} />
            ) : (
              <>
                <NumberField label={t('web.target.number')} max={86_400} value={h.target} set={(target) => set({ ...h, target })} />
                <span>{h.unit ?? t('web.how.times')}</span>
              </>
            )}
            {h.sets > 1 && (
              <>
                <span>{t('web.how.roundsBefore')}</span>
                <NumberField label={t('web.how.rounds')} max={20} value={h.sets} set={(sets) => set({ ...h, sets: sets || 1 })} />
                <span>{t('web.how.rounds')}</span>
              </>
            )}
          </div>
          <Tick checked={h.sets > 1} set={(on) => set({ ...h, sets: on ? 3 : 1 })}>
            {t('web.how.manyRounds')}
          </Tick>
        </>
      )}
      {h.mode === 'countdown' && (
        <>
          <h3>{t('web.how.end')}</h3>
          <SignalFields value={h.endSignals} can={can} set={(endSignals) => set({ ...h, endSignals })} />
          <p class="hint">{t('web.how.asks')}</p>
        </>
      )}
    </>
  );
}

function Cue({ h, set, others }: Props & { others: Habit[] }) {
  const { trigger } = h;
  return (
    <>
      <h3>{t('web.when.trigger')}</h3>
      <Options
        name="trigger"
        label={t('web.when.trigger')}
        value={trigger?.type ?? 'none'}
        pick={(x) => set(withTrigger(h, x))}
        options={TRIGGERS.map((x) => ({ id: x, label: t(`web.trigger.${x}`), hint: t(`web.trigger.${x}Hint`) }))}
      />
      {trigger && (
        <label class="field">
          <span>{t(`web.trigger.${trigger.type}`)}</span>
          <input
            type="text"
            required
            maxLength={40}
            list={trigger.type === 'whenever' ? undefined : 'other-habits'}
            placeholder={t(`web.trigger.${trigger.type}Example`)}
            value={trigger.text}
            onInput={(e) => set({ ...h, trigger: cue(trigger.type, e.currentTarget.value, others) })}
          />
          <datalist id="other-habits">
            {others.map((o) => (
              <option key={o.id} value={o.name} />
            ))}
          </datalist>
          {trigger.type === 'after' && trigger.habitId && <small class="hint">{t('web.trigger.linked')}</small>}
        </label>
      )}
    </>
  );
}

export function TargetFields({ h, set, can, others }: Props & { can: Capabilities; others: Habit[] }) {
  const aim = aimOf(h.goal);
  return (
    <>
      <h3>{t('web.target.aim')}</h3>
      <Options
        name="aim"
        label={t('web.target.aim')}
        value={aim}
        pick={(x) => set(withAim(h, x))}
        options={AIMS.map((x) => {
          const off = x === 'avoid' && !isOnce(h.mode);
          return { id: x, label: t(`web.aim.${x}`), hint: t(off ? 'web.aim.avoidOnly' : `web.aim.${x}Hint`), disabled: off };
        })}
      />
      {h.goal && isAvoided(h) && (
        <>
          <h3>{t('web.avoid.howOften')}</h3>
          <LimitFields goal={h.goal} set={(goal) => set({ ...h, goal })} />
        </>
      )}
      {h.goal && aim === 'do' && (
        <>
          <h3>{t('web.when.often')}</h3>
          <RhythmFields goal={h.goal} set={(goal) => set({ ...h, goal })} />
        </>
      )}
      {aim === 'do' && (h.mode === 'count' || wayOf(h.mode) === 'time') && <Amount key={wayOf(h.mode)} h={h} set={set} can={can} />}
      {aim === 'do' && <Cue h={h} set={set} others={others} />}
      {canFallShort(h) && (
        <details class="more" open={h.attempts}>
          <summary>{t('web.target.advanced')}</summary>
          <div>
            <Tick checked={h.attempts} set={(attempts) => set({ ...h, attempts })}>
              {t('web.target.attempts')}
            </Tick>
            <p class="hint">{t('web.target.attemptsHint')}</p>
          </div>
        </details>
      )}
    </>
  );
}
