// Runs the firmware in the browser: loads it, gives it a board made of browser parts, and draws its display.
import { memory, setPuckIn } from './virtual.ts';

/** What firmware/boards/sim/main.cpp offers. */
export interface Firmware {
  HEAPU8: Uint8Array;
  ccall: (name: string, result: null, types: string[], values: unknown[]) => void;
  _hp_start: () => void;
  _hp_frame: () => number;
  _hp_pixels: () => number;
  _hp_size: () => number;
  _hp_pointer: (x: number, y: number, down: number) => void;
  _hp_button: (n: number) => void;
  _hp_motion: () => void;
  _hp_per_page: (n: number) => void;
  _hp_wake: () => void;
  _hp_battery: (percent: number) => void;
  _hp_speed: (factor: number) => void;
  _hp_asleep: () => number;
}
export const SIZE = 466;
export const BATTERY = 82;
/** Signals as in firmware/hal/hal.h: step, go, done, missed, remind. */
const REMIND = 4;
/** Frequency in Hz and length in seconds for each of them. */
const TONES = [
  [880, 0.16],
  [990, 0.12],
  [740, 0.5],
  [330, 0.25],
  [880, 0.7],
];

let audio: AudioContext | undefined;
function beep(signal: number) {
  const ctx = audio ?? new AudioContext();
  audio = ctx;
  void ctx.resume();
  const [frequency, length] = TONES[signal];
  const tone = ctx.createOscillator();
  const volume = ctx.createGain();
  tone.frequency.value = frequency;
  volume.gain.setValueAtTime(0.18, ctx.currentTime);
  volume.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + length);
  tone.connect(volume).connect(ctx.destination);
  tone.start();
  tone.stop(ctx.currentTime + length);
}

function uuid(): string {
  // randomUUID only exists on https and localhost.
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 15) | 64;
  b[8] = (b[8] & 63) | 128;
  const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

const OFFLINE = { status: 0, text: '' };
async function send(path: string, token: string, data: string) {
  const headers = { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) };
  try {
    const r = await fetch(path, { method: 'POST', headers, body: data });
    return { status: r.status, text: await r.text() };
  } catch {
    return OFFLINE;
  }
}

interface Board {
  slot: number;
  dev: boolean;
  canvas: HTMLCanvasElement;
  /** Shakes when the puck vibrates. */
  body: HTMLElement;
  online: () => boolean;
  onReady: (f: Firmware) => void;
  onAsleep: (asleep: boolean) => void;
  onSynced: () => void;
  onRemind: () => void;
}

/** Starts a puck. The answer stops it again. */
export function run(board: Board, onFail: () => void): () => void {
  const { slot, dev, canvas, body } = board;
  let firmware: Firmware | undefined;
  let stopped = false;
  let frame = 0;
  let background: ReturnType<typeof setInterval> | undefined;

  const post = async (path: string, token: string, data: string) => {
    if (stopped) return;
    const { status, text } = board.online() ? await send(path, token, data) : OFFLINE;
    if (stopped) return;
    const added = status === 200 && path.endsWith('/announce') ? JSON.parse(text).puckId : undefined;
    if (added) setPuckIn(slot, added);
    firmware?.ccall('hp_response', null, ['number', 'string'], [status, text]);
    if (path.endsWith('/sync')) board.onSynced();
  };
  const signal = (kind: number, sound: boolean, vibration: boolean) => {
    if (kind === REMIND) board.onRemind();
    if (sound && navigator.userActivation?.hasBeenActive) beep(kind);
    if (!vibration) return;
    body.classList.remove('buzz');
    void body.offsetWidth; // starts the animation again
    body.classList.add('buzz');
    navigator.vibrate?.(kind === REMIND ? [200, 120, 200] : 80);
  };
  const hp = {
    ...memory(slot),
    uuid,
    signal,
    // The check on start: a browser is asked instead of a circuit board.
    can: { sound: 'AudioContext' in window, vibration: true, light: false, motion: dev, battery: dev },
    post: (path: string, token: string, data: string) => void setTimeout(() => post(path, token, data), 0),
  };

  const start = async () => {
    const url = '/sim/puck.js';
    const { default: load } = await import(/* @vite-ignore */ url);
    const f: Firmware = await load({ hp });
    if (stopped) return;
    firmware = f;
    if (dev) f._hp_battery(BATTERY); // before the start, because the puck reports it right away
    f._hp_start();
    board.onReady(f);
    const ctx = canvas.getContext('2d');
    const draw = () => {
      if (!f._hp_frame()) return;
      const at = f._hp_pixels();
      const n = f._hp_size();
      ctx?.putImageData(new ImageData(new Uint8ClampedArray(f.HEAPU8.slice(at, at + n * n * 4)), n, n), 0, 0);
      board.onAsleep(f._hp_asleep() === 1);
    };
    const loop = () => {
      draw();
      frame = requestAnimationFrame(loop);
    };
    loop();
    // Hidden tabs get no frames, but reminders must still come.
    background = setInterval(() => document.hidden && draw(), 1000);
  };
  start().catch(onFail);
  return () => {
    stopped = true;
    cancelAnimationFrame(frame);
    clearInterval(background);
  };
}
