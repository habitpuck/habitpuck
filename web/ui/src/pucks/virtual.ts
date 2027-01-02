// Which virtual pucks live in this browser. Each has a slot with its own storage, like a real
// one has its own memory. The server does not know about slots, for it they are pucks like any other.
const MAX = 6;
const STATE = 'habitpuck-virtual';
/** Every mode of the server has pucks of its own, so looking at the demo does not make them forget who they are. */
let place = STATE;
export const liveIn = (mode: string) => {
  place = mode === 'production' ? STATE : `${STATE}-${mode}`;
};
const name = (key: string, slot: number) => (slot ? `${key}-${slot}` : key);
const stateKey = (slot: number) => name(place, slot);
const idKey = (slot: number) => name(`${place}-id`, slot);

/** Browser storage may be switched off. Then a puck lives as long as the page. */
const fallback = new Map<string, string>();
function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return fallback.get(key) ?? null;
  }
}
function write(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    if (value === null) fallback.delete(key);
    else fallback.set(key, value);
  }
}

export const memory = (slot: number) => ({ load: () => read(stateKey(slot)), save: (s: string) => write(stateKey(slot), s) });
/** The id that the server gave this puck, null as long as nobody has added it. */
export const puckIn = (slot: number) => read(idKey(slot));
export const setPuckIn = (slot: number, id: string) => write(idKey(slot), id);
export function forget(slot: number) {
  write(idKey(slot), null);
  write(stateKey(slot), null);
}

const all = Array.from({ length: MAX }, (_, i) => i);
/** Habitons that have not reached a server yet: done, in the middle of their rounds, or not answered. */
export function unsentIn(slot: number): number {
  try {
    const state = JSON.parse(memory(slot).load() ?? '{}');
    // The last two are from 0.1.1. The firmware takes them along when it starts.
    return ['habitons', 'open', 'asked', 'queue', 'unanswered'].reduce((sum, name) => sum + (state[name]?.length ?? 0), 0);
  } catch {
    return 0;
  }
}
/**
 * Pucks from an earlier visit. Those that the server no longer knows are cleared away, unless they
 * still have something to hand in. Then they wait to be added again.
 */
export function slotsFor(known: string[]): { slots: number[]; waiting: number[] } {
  const waiting: number[] = [];
  const slots = all.filter((slot) => {
    const id = puckIn(slot);
    if (id && known.includes(id)) return true;
    if (unsentIn(slot)) {
      write(idKey(slot), null);
      waiting.push(slot);
      return true;
    }
    if (id || memory(slot).load()) forget(slot);
    return false;
  });
  return { slots, waiting };
}
export const freeSlot = (used: number[]) => all.find((slot) => !used.includes(slot));
