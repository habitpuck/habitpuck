// Building blocks of the forms. A choice always shows a check mark, never only a colour.
import type { ComponentChildren } from 'preact';
import type { Capabilities, Signal } from './api.ts';
import { Icon } from './look.tsx';
import { t } from './text.ts';

export interface Option<T extends string> {
  id: T;
  label: string;
  hint?: string;
  disabled?: boolean;
  icon?: ComponentChildren;
}
/** One of several. `tiles` puts the picture above the word, otherwise it stands beside it. */
export function Options<T extends string>(p: {
  name: string;
  label: string;
  options: Option<T>[];
  value: T | null;
  pick: (id: T) => void;
  tiles?: boolean;
}) {
  return (
    <div class={p.tiles ? 'options tiles' : 'options'} role="radiogroup" aria-label={p.label}>
      {p.options.map((o) => (
        <label key={o.id} class="option">
          <input type="radio" name={p.name} value={o.id} checked={p.value === o.id} disabled={o.disabled} onChange={() => p.pick(o.id)} />
          {o.icon}
          <span class="option-text">
            <strong>{o.label}</strong>
            {o.hint && <small>{o.hint}</small>}
          </span>
          <span class="chosen">
            <Icon name="check" size={14} />
          </span>
        </label>
      ))}
    </div>
  );
}

export function Tick(p: { checked: boolean; set: (on: boolean) => void; disabled?: boolean; children: ComponentChildren }) {
  return (
    <label class="tick">
      <input type="checkbox" checked={p.checked} disabled={p.disabled} onChange={(e) => p.set(e.currentTarget.checked)} />
      <span>{p.children}</span>
    </label>
  );
}

export function NumberField(p: { label: string; value: number; set: (n: number) => void; min?: number; max?: number; step?: string }) {
  return (
    <input
      type="number"
      aria-label={p.label}
      required
      min={p.min ?? 1}
      max={p.max}
      step={p.step}
      value={p.value || ''}
      onInput={(e) => p.set(e.currentTarget.valueAsNumber || 0)}
    />
  );
}

/** The display always takes part. Sound and vibration come on top, if a puck has them. */
export function SignalFields(p: { value: Signal[]; can: Pick<Capabilities, Signal>; set: (s: Signal[]) => void }) {
  const toggle = (s: Signal, on: boolean) => p.set(on ? [...p.value, s] : p.value.filter((x) => x !== s));
  return (
    <div class="signals">
      <p class="signal">
        <Icon name="light" size={22} />
        <span>
          {t('web.form.visual')}
          <small>{t('web.form.visualHint')}</small>
        </span>
      </p>
      {(['sound', 'vibration'] as const).map((s) => (
        <div key={s} class="signal">
          <Icon name={s} size={22} />
          <Tick checked={p.can[s] && p.value.includes(s)} disabled={!p.can[s]} set={(on) => toggle(s, on)}>
            {t(`web.form.${s}`)}
            {!p.can[s] && <small>{t(`web.form.cannot.${s}`)}</small>}
          </Tick>
        </div>
      ))}
    </div>
  );
}
