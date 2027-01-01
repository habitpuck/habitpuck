// Controls for testing: things a browser cannot do by itself. Each one says what it is for.
import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import { Icon } from '../common/look.tsx';
import { t } from '../common/text.ts';
import { BATTERY, type Firmware } from './firmware.ts';

function Control(p: { icon: ComponentChildren; label: string; hint: string; on?: boolean; act: () => void }) {
  return (
    <>
      <dt>
        <button type="button" aria-pressed={p.on} onClick={p.act}>
          {p.icon}
          {p.label}
        </button>
      </dt>
      <dd>{p.hint}</dd>
    </>
  );
}

export function Bench({ firmware, wifi }: { firmware: Firmware; wifi: { current: boolean } }) {
  const [online, setOnline] = useState(true);
  const [fast, setFast] = useState(false);
  const [eight, setEight] = useState(false);
  const [battery, setBattery] = useState(BATTERY);
  const cut = () => {
    wifi.current = !online;
    setOnline(!online);
    if (!online) firmware._hp_wake();
  };
  const speed = () => {
    firmware._hp_speed(fast ? 1 : 20);
    setFast(!fast);
  };
  const crowd = () => {
    firmware._hp_per_page(eight ? 6 : 8);
    setEight(!eight);
  };
  const charge = (percent: number) => {
    setBattery(percent);
    firmware._hp_battery(percent);
  };
  return (
    <details class="bench" open>
      <summary>{t('web.bench.title')}</summary>
      <p>{t('web.bench.hint')}</p>
      <dl>
        <Control
          icon={<Icon name="vibration" size={18} />}
          label={t('web.bench.move')}
          hint={t('web.bench.moveHint')}
          act={() => firmware._hp_motion()}
        />
        <Control
          icon={<Icon set="mode" name="stopwatch" size={18} />}
          label={t(fast ? 'web.bench.slow' : 'web.bench.fast')}
          hint={t('web.bench.fastHint')}
          on={fast}
          act={speed}
        />
        <Control
          icon={<Icon name="offline" size={18} />}
          label={t(online ? 'web.bench.offline' : 'web.bench.online')}
          hint={t('web.bench.offlineHint')}
          on={!online}
          act={cut}
        />
        <Control
          icon={<Icon name="puck" size={18} />}
          label={t(eight ? 'web.bench.six' : 'web.bench.eight')}
          hint={t('web.bench.eightHint')}
          on={eight}
          act={crowd}
        />
        <dt>
          <input
            type="range"
            min="0"
            max="100"
            aria-label={t('web.bench.battery', { n: battery })}
            value={battery}
            onInput={(e) => charge(e.currentTarget.valueAsNumber)}
          />
        </dt>
        <dd>
          {t('web.bench.battery', { n: battery })}. {t('web.bench.batteryHint')}
        </dd>
      </dl>
    </details>
  );
}
