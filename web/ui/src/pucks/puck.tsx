// The virtual pucks of this browser. They all keep running, but out of sight: this page is for setting up, the pucks are for
// tracking. Each one has a handle at the edge that slides it in.
import { useEffect, useRef, useState } from 'preact/hooks';
import type { Puck } from '../common/api.ts';
import { Icon } from '../common/look.tsx';
import { t } from '../common/text.ts';
import { Bench } from './bench.tsx';
import { type Firmware, run, SIZE } from './firmware.ts';
import { puckIn } from './virtual.ts';

/** The buttons at the edge of the case. */
function Buttons({ firmware }: { firmware: Firmware | null }) {
  return (
    <>
      <button
        type="button"
        class="hw left"
        aria-label={t('web.sim.buttonA')}
        title={t('web.sim.buttonA')}
        onClick={() => firmware?._hp_button(0)}
      />
      <button
        type="button"
        class="hw right"
        aria-label={t('web.sim.buttonB')}
        title={t('web.sim.buttonB')}
        onClick={() => firmware?._hp_button(1)}
      />
    </>
  );
}

interface Props {
  slot: number;
  /** In view and in use. */
  front: boolean;
  name: string;
  version: number;
  dev: boolean;
  onSynced: () => void;
  onRemind: () => void;
}
function VirtualPuck({ slot, front, name, version, dev, onSynced, onRemind }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const wifi = useRef(true);
  const tell = useRef({ onSynced, onRemind });
  tell.current = { onSynced, onRemind };
  const [firmware, setFirmware] = useState<Firmware | null>(null);
  const [failed, setFailed] = useState(false);
  const [asleep, setAsleep] = useState(false);

  useEffect(() => {
    if (!canvas.current || !body.current) return;
    const parts = { canvas: canvas.current, body: body.current, online: () => wifi.current };
    const events = { onReady: setFirmware, onAsleep: setAsleep, onSynced: () => tell.current.onSynced() };
    const remind = { onRemind: () => tell.current.onRemind() };
    return run({ slot, dev, ...parts, ...events, ...remind }, () => setFailed(true));
  }, [slot, dev]);
  // Something was changed in the browser: fetch it at once instead of on the next wake-up.
  useEffect(() => {
    if (version) firmware?._hp_wake();
  }, [version, firmware]);
  // Whoever takes it in hand wants to see something.
  useEffect(() => {
    if (front && firmware?._hp_asleep()) firmware._hp_wake();
  }, [front, firmware]);

  const point = (e: PointerEvent & { currentTarget: HTMLCanvasElement }, down: boolean) => {
    if (e.type === 'pointerdown') e.currentTarget.setPointerCapture(e.pointerId);
    const r = e.currentTarget.getBoundingClientRect();
    firmware?._hp_pointer(((e.clientX - r.left) / r.width) * SIZE, ((e.clientY - r.top) / r.height) * SIZE, +down);
  };

  if (failed) return <p class="puck-note">{t('web.sim.failed')}</p>;
  return (
    <div class="sim" hidden={!front}>
      <div class="puck" ref={body}>
        <Buttons firmware={firmware} />
        <canvas
          ref={canvas}
          width={SIZE}
          height={SIZE}
          role="img"
          aria-label={t('web.sim.display', { name })}
          onPointerDown={(e) => point(e, true)}
          onPointerMove={(e) => e.buttons && point(e, true)}
          onPointerUp={(e) => point(e, false)}
          onPointerCancel={(e) => point(e, false)}
        />
      </div>
      <p class="puck-name">{name}</p>
      <p class="puck-note">{t(asleep ? 'web.sim.asleep' : 'web.sim.hint')}</p>
      {dev && firmware && <Bench firmware={firmware} wifi={wifi} />}
    </div>
  );
}

interface DrawerProps {
  slots: number[];
  /** The one that waits to be added. It has to be seen, and nothing else is offered meanwhile. */
  fresh?: number;
  pucks: Puck[];
  version: number;
  dev: boolean;
  onSynced: () => void;
}
export function Drawer({ slots, fresh, pucks, version, dev, onSynced }: DrawerProps) {
  const [open, setOpen] = useState<number>();
  /** Those that have reminded while nobody was looking. */
  const [calling, setCalling] = useState<number[]>([]);
  const front = fresh ?? open;
  const nameOf = (slot: number) => pucks.find((p) => p.id === puckIn(slot))?.name ?? t('web.setup.new');
  const show = (slot?: number) => {
    setOpen(slot);
    setCalling(calling.filter((x) => x !== slot));
  };
  const remind = (slot: number) => {
    if (slot !== front) setCalling([...calling.filter((x) => x !== slot), slot]);
  };
  // A puck that is gone leaves no open drawer behind, and one that has just been added goes to its place at the edge.
  useEffect(() => {
    if (fresh !== undefined || (open !== undefined && !slots.includes(open))) setOpen(undefined);
  }, [fresh, open, slots]);
  useEffect(() => {
    const close = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(undefined);
    document.addEventListener('keydown', close);
    return () => document.removeEventListener('keydown', close);
  }, []);
  useEffect(() => {
    const { classList } = document.body;
    classList.toggle('puck-open', front !== undefined);
    classList.toggle('puck-new', fresh !== undefined);
    return () => classList.remove('puck-open', 'puck-new');
  }, [front, fresh]);
  return (
    <>
      {fresh === undefined && (
        <div class="handles">
          {slots.map((slot) => {
            const calls = calling.includes(slot);
            return (
              <button
                type="button"
                key={slot}
                class={calls ? 'calls' : undefined}
                aria-expanded={slot === open}
                aria-controls="drawer"
                aria-label={t('web.sim.open', { name: nameOf(slot) })}
                onClick={() => show(slot === open ? undefined : slot)}
              >
                <Icon name={calls ? 'bell' : 'puck'} size={22} />
                <span>{nameOf(slot)}</span>
              </button>
            );
          })}
        </div>
      )}
      <p class="hidden" role="status">
        {calling.map((slot) => `${nameOf(slot)} ${t('web.sim.calls')}`).join('. ')}
      </p>
      <aside id="drawer" aria-label={t('web.setup.virtual')} class={front === undefined ? undefined : 'open'} inert={front === undefined}>
        {fresh === undefined && (
          <button type="button" class="put-away" aria-label={t('web.sim.close')} title={t('web.sim.close')} onClick={() => show()}>
            <Icon name="close" size={20} />
          </button>
        )}
        {slots.map((slot) => (
          <VirtualPuck
            key={slot}
            slot={slot}
            front={slot === front}
            name={nameOf(slot)}
            version={version}
            dev={dev}
            onSynced={onSynced}
            onRemind={() => remind(slot)}
          />
        ))}
      </aside>
    </>
  );
}
