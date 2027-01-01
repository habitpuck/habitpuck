// The shared look: icons, habits as discs, and the face. Colours and drawings come from design/.
import { domains, icons, kinds } from '../../generated/library.ts';
import { domainOf } from '../habits/habit.ts';
import type { Kind, Mode } from './api.ts';
import { t } from './text.ts';

export function Icon({ set = 'control', name, size = 24 }: { set?: 'domain' | 'kind' | 'mode' | 'control'; name: string; size?: number }) {
  // Our own drawings from design/icons, built into the page
  return (
    <span class="icon" style={{ width: size, height: size }} aria-hidden="true" dangerouslySetInnerHTML={{ __html: icons[set][name] }} />
  );
}

function Rim({ parts, filled, color }: { parts: number; filled: number; color: string }) {
  const r = 45;
  const around = 2 * Math.PI * r;
  const gap = parts > 1 ? Math.min(6, 60 / parts) : 0;
  const step = around / parts;
  const arc = (i: number, share: number, stroke: string) =>
    share > 0 && (
      <circle
        key={`${i}${stroke}`}
        cx="50"
        cy="50"
        r={r}
        fill="none"
        stroke={stroke}
        stroke-width="10"
        stroke-dasharray={`${Math.max(0, (step - gap) * share)} ${around}`}
        stroke-dashoffset={-(i * step + gap / 2)}
        transform="rotate(-90 50 50)"
      />
    );
  const all = Array.from({ length: parts }, (_, i) => i);
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true">
      <circle cx="50" cy="50" r="50" fill="var(--ink)" />
      {all.map((i) => arc(i, 1, 'var(--groove)'))}
      {all.map((i) => arc(i, Math.max(0, Math.min(1, filled - i)), color))}
    </svg>
  );
}

/** The same picture as on the puck: rim for progress, disc for the kind, badge for the mode. `blank` is one that is not chosen yet, `avoid` one that is not to be done. */
export function Disc(p: {
  kind: Kind;
  mode: Mode;
  size: number;
  parts?: number;
  filled?: number;
  rim?: boolean;
  blank?: boolean;
  avoid?: boolean;
}) {
  const { kind, mode, size, parts = 1, filled = 0, rim = true } = p;
  const c = p.blank ? { color: 'var(--groove)', on: 'var(--chalk)' } : domains[domainOf(kind)];
  return (
    <span class="disc" style={{ width: size, height: size }} aria-hidden="true">
      {rim && <Rim parts={parts} filled={filled} color={c.color} />}
      <span class="core" style={{ inset: rim ? '19%' : '0', background: c.color, color: c.on }}>
        {!p.blank && <Icon set="kind" name={kind} size={size * (rim ? 0.4 : 0.62)} />}
      </span>
      {!p.blank && (
        <span class={rim ? 'badge' : 'badge plain'} style={{ width: size * 0.3, height: size * 0.3 }}>
          <Icon set={p.avoid ? 'control' : 'mode'} name={p.avoid ? 'avoid' : mode} size={size * 0.19} />
        </span>
      )}
    </span>
  );
}

/** Today as a face. Every finished habit adds a piece to the smile, a finished day closes the ring. */
export function Face({ done, total }: { done: Kind[]; total: number }) {
  const r = 206;
  const around = 2 * Math.PI * r;
  const n = Math.max(total, 1);
  const step = around / n;
  // Round ends stick out by half the line width on both sides. With very many habits there is no room for them.
  const round = step > 80;
  const between = n > 1 ? 58 : 0;
  const gap = round ? between : step * 0.2;
  const order = Object.keys(kinds);
  const pieces = [...done].sort((a, b) => order.indexOf(a) - order.indexOf(b));
  return (
    <svg class="face" viewBox="0 0 512 512" role="img" aria-label={t('web.today.face', { done: done.length, total: n })}>
      <circle cx="256" cy="256" r="240" fill="var(--ink)" />
      <circle cx="256" cy="256" r={r} fill="none" stroke="var(--groove)" stroke-width="44" />
      <g transform={`rotate(${90 + (180 * done.length) / n} 256 256) scale(1 -1) translate(0 -512)`} class="smile">
        {pieces.map((k, i) => (
          <circle
            // biome-ignore lint/suspicious/noArrayIndexKey: a piece is nothing but its place in the smile
            key={i}
            cx="256"
            cy="256"
            r={r}
            fill="none"
            stroke={domains[domainOf(k)].color}
            stroke-width="44"
            stroke-linecap={round ? 'round' : 'butt'}
            stroke-dasharray={`${step - gap} ${around}`}
            stroke-dashoffset={-(i * step + gap / 2)}
          />
        ))}
      </g>
      {done.length >= n ? (
        <path d="M160 238q34-52 68 0M284 238q34-52 68 0" fill="none" stroke="var(--chalk)" stroke-width="24" stroke-linecap="round" />
      ) : (
        <g fill="var(--chalk)">
          <circle cx="194" cy="226" r="34" />
          <circle cx="318" cy="226" r="34" />
        </g>
      )}
    </svg>
  );
}
