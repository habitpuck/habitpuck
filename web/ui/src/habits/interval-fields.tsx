// The editor for interval timers: steps, their lengths, and how often to go through them.
import { totalSeconds } from '../../../shared/interval.ts';
import type { IntervalPlan, Step, StepType } from '../common/api.ts';
import { NumberField } from '../common/fields.tsx';
import { Icon } from '../common/look.tsx';
import { duration, stepsText, t } from '../common/text.ts';
import { nextStep, PLANS, type PlanName, planOf, STEP_TYPES } from './habit.ts';

const MAX_STEPS = 8;

function StepRow({ step, n, set, remove }: { step: Step; n: number; set: (s: Step) => void; remove?: () => void }) {
  return (
    <li class="step">
      <select
        aria-label={t('web.interval.type', { n })}
        value={step.type}
        onChange={(e) => set({ ...step, type: e.currentTarget.value as StepType })}
      >
        {STEP_TYPES.map((x) => (
          <option key={x} value={x}>
            {t(`step.${x}`)}
          </option>
        ))}
      </select>
      <NumberField label={t('web.interval.length', { n })} max={3600} value={step.length} set={(length) => set({ ...step, length })} />
      <input
        type="text"
        maxLength={20}
        aria-label={t('web.interval.name', { n })}
        placeholder={t('web.interval.nameHint')}
        value={step.name ?? ''}
        onInput={(e) => set({ ...step, name: e.currentTarget.value || null })}
      />
      {remove && (
        <button type="button" class="tool" aria-label={t('web.interval.remove', { n })} onClick={remove}>
          <Icon name="close" size={14} />
        </button>
      )}
    </li>
  );
}

export function IntervalFields({ plan, set }: { plan: IntervalPlan; set: (p: IntervalPlan) => void }) {
  const { steps } = plan;
  const total = totalSeconds(plan);
  return (
    <>
      <h3>{t('web.interval.templates')}</h3>
      <div class="templates">
        {(Object.keys(PLANS) as PlanName[]).map((x) => (
          <button type="button" key={x} onClick={() => set(planOf(x))}>
            <strong>{t(`web.template.${x}`)}</strong>
            <small>{stepsText(PLANS[x] as unknown as IntervalPlan)}</small>
          </button>
        ))}
      </div>
      <h3>{t('web.interval.steps')}</h3>
      <div class="sentence">
        <span>{t('web.interval.unit')}</span>
        <select
          aria-label={t('web.how.unit')}
          value={plan.unit}
          onChange={(e) => set({ ...plan, unit: e.currentTarget.value as IntervalPlan['unit'] })}
        >
          <option value="seconds">{t('web.how.seconds')}</option>
          <option value="minutes">{t('web.how.minutes')}</option>
          <option value="counts">{t('web.how.counts')}</option>
        </select>
      </div>
      <ol class="steps">
        {steps.map((s, i) => (
          <StepRow
            // biome-ignore lint/suspicious/noArrayIndexKey: a step is identified by its place in the plan
            key={i}
            n={i + 1}
            step={s}
            set={(x) => set({ ...plan, steps: steps.map((y, j) => (j === i ? x : y)) })}
            remove={steps.length > 1 ? () => set({ ...plan, steps: steps.filter((_, j) => j !== i) }) : undefined}
          />
        ))}
      </ol>
      <div class="sentence">
        {steps.length < MAX_STEPS && (
          <button type="button" onClick={() => set({ ...plan, steps: [...steps, nextStep(steps)] })}>
            <Icon name="plus" size={16} />
            {t('web.interval.add')}
          </button>
        )}
        <span>{t('web.interval.repeat')}</span>
        <NumberField label={t('web.how.rounds')} max={99} value={plan.rounds} set={(rounds) => set({ ...plan, rounds })} />
        <span>{t('web.how.rounds')}</span>
      </div>
      <p class="hint">
        {total > 0 && t('web.interval.total', { time: duration(total) })} {steps.at(-1)?.type === 'rest' && t('web.interval.noLastBreak')}
        {plan.unit === 'counts' && t('web.interval.countHint')}
      </p>
    </>
  );
}
