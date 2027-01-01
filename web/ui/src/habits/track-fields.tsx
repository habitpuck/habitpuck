// The first tab, the only one that is needed: what it is about, and how it is recorded.
import { domains } from '../../generated/library.ts';
import type { Capabilities, Domain, HabitInput, Kind } from '../common/api.ts';
import { Options, SignalFields, Tick } from '../common/fields.tsx';
import { Icon } from '../common/look.tsx';
import { t } from '../common/text.ts';
import { DOMAINS, kindsOf, WAYS, type Way, wayOf, withWay } from './habit.ts';
import { IntervalFields } from './interval-fields.tsx';

const swatch = (d: Domain, set: 'domain' | 'kind', name: string, size: number) => (
  <span class="swatch" style={{ background: domains[d].color, color: domains[d].on }}>
    <Icon set={set} name={name} size={size} />
  </span>
);
const PICTURE: Record<Way, string> = { check: 'check', count: 'count', time: 'stopwatch', interval: 'interval', motion: 'motion' };

interface Props {
  h: HabitInput;
  set: (h: HabitInput) => void;
}

/** Any word will do. The list only saves some typing. */
function Unit({ h, set }: Props) {
  return (
    <label class="field">
      <span>{t('web.track.unit')}</span>
      <input
        type="text"
        list="units"
        maxLength={20}
        placeholder={t('web.how.times')}
        value={h.unit ?? ''}
        onInput={(e) => set({ ...h, unit: e.currentTarget.value || null })}
      />
      <small class="hint">{t('web.how.unitHint')}</small>
      <datalist id="units">
        {t('web.how.unitIdeas')
          .split(', ')
          .map((x) => (
            <option key={x} value={x} />
          ))}
      </datalist>
    </label>
  );
}

function Recording({ h, set, can }: Props & { can: Capabilities }) {
  return (
    <>
      <h3>{t('web.track.way')}</h3>
      <Options
        name="way"
        label={t('web.track.way')}
        value={wayOf(h.mode)}
        pick={(way) => set(withWay(h, way))}
        options={WAYS.map((way) => {
          const off = way === 'motion' && !can.motion;
          return {
            id: way,
            label: t(`web.way.${way}`),
            hint: t(off ? 'web.form.cannot.motion' : `web.way.${way}Hint`),
            disabled: off,
            icon: (
              <span class="swatch dark">
                <Icon set="mode" name={PICTURE[way]} size={22} />
              </span>
            ),
          };
        })}
      />
      {h.mode === 'count' && <Unit h={h} set={set} />}
      {h.interval && (
        <>
          <IntervalFields plan={h.interval} set={(interval) => set({ ...h, interval })} />
          <h3>{t('web.how.change')}</h3>
          <SignalFields value={h.endSignals} can={can} set={(endSignals) => set({ ...h, endSignals })} />
          <p class="hint">{t('web.how.asks')}</p>
        </>
      )}
      {wayOf(h.mode) === 'time' && (
        <Tick checked={h.stopOnMotion && can.motion} disabled={!can.motion} set={(stopOnMotion) => set({ ...h, stopOnMotion })}>
          {t('web.track.stopOnMotion')}
          {!can.motion && <small>{t('web.form.cannot.motion')}</small>}
        </Tick>
      )}
    </>
  );
}

export function TrackFields({
  h,
  set,
  pickKind,
  can,
  domain,
  setDomain,
  chosen,
}: Props & {
  pickKind: (k: Kind) => void;
  can: Capabilities;
  domain: Domain | null;
  setDomain: (d: Domain) => void;
  /** A kind has been chosen, not only its domain. */
  chosen: boolean;
}) {
  const kinds = domain ? kindsOf(domain) : [];
  return (
    <>
      <h3>{t('web.what.domain')}</h3>
      <Options
        tiles
        name="domain"
        label={t('web.what.domain')}
        value={domain}
        pick={setDomain}
        options={DOMAINS.map((d) => ({ id: d, label: t(`domain.${d}`), icon: swatch(d, 'domain', d, 34) }))}
      />
      {domain && kinds.length > 1 && (
        <>
          <h3>{t('web.what.kind')}</h3>
          <Options
            name="kind"
            label={t('web.what.kind')}
            value={chosen ? h.kind : null}
            pick={pickKind}
            options={kinds.map((k) => ({ id: k, label: t(`kind.${k}`), hint: t(`web.kind.${k}`), icon: swatch(domain, 'kind', k, 24) }))}
          />
        </>
      )}
      {chosen && <Recording h={h} set={set} can={can} />}
    </>
  );
}
