// What the pages share: the state of the server, and the virtual pucks of this browser.
import { useCallback, useEffect, useState } from 'preact/hooks';
import { call, type State } from './common/api.ts';
import { setLanguage } from './common/text.ts';
import { forget, freeSlot, liveIn, puckIn, slotsFor } from './pucks/virtual.ts';

const REFRESH_MS = 30_000;

/** A new container only knows UTC. Take over the zone of the browser once. */
async function adoptTimezone(s: State) {
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  if (s.habits.length || s.settings.timezone !== 'UTC' || !zone || zone === 'UTC') return;
  s.settings.timezone = zone;
  await call('PUT', '/api/settings', s.settings);
}

/** Fetched again now and then, and whenever something may have changed. */
export function useServer() {
  const [s, setS] = useState<State | null>(null);
  const [error, setError] = useState('');
  const load = useCallback(async () => {
    try {
      const next = await call<State>('GET', '/api/state');
      await adoptTimezone(next);
      setLanguage(next.settings.language);
      setS(next);
      setError('');
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);
  useEffect(() => {
    const refresh = () => {
      if (!document.hidden) void load();
    };
    void load();
    document.addEventListener('visibilitychange', refresh);
    const timer = setInterval(refresh, REFRESH_MS);
    return () => {
      document.removeEventListener('visibilitychange', refresh);
      clearInterval(timer);
    };
  }, [load]);
  /** Why the state could not be fetched, empty if it was. */
  return { s, load, broken: error };
}

/** The virtual pucks here, and those of them that nobody has added yet. */
export function useVirtualPucks(s: State | null) {
  const [slots, setSlots] = useState<number[] | null>(null);
  const [waiting, setWaiting] = useState<number[]>([]);
  useEffect(() => {
    if (!s || slots) return;
    const { mode, virtualPucks } = s.server;
    liveIn(mode);
    const earlier = slotsFor(s.pucks.map((p) => p.id));
    // The test puck of the demo waits for the first browser. It needs no setup, the server knows what to do.
    const lent = mode === 'demo' && !earlier.slots.length && s.pucks.some((p) => !p.linked);
    // Where no virtual puck may be added, those with something to hand in stay as they are until it is allowed again.
    const may = (slot: number) => virtualPucks || !earlier.waiting.includes(slot);
    setSlots(lent ? [0] : earlier.slots.filter(may));
    setWaiting(earlier.waiting.filter(may));
  }, [s, slots]);

  const all = slots ?? [];
  const free = freeSlot(all);
  const fresh = waiting[0];
  const drop = (slot: number | undefined) => {
    if (slot === undefined) return;
    forget(slot);
    setSlots(all.filter((x) => x !== slot));
  };
  return {
    ready: slots !== null,
    slots: all,
    fresh,
    slotOf: (puck?: string) => all.find((slot) => puckIn(slot) === puck),
    /** Undefined if there is no room for another one. */
    start:
      free === undefined
        ? undefined
        : () => {
            setSlots([...all, free]);
            setWaiting([free]);
          },
    /** It has a name now and stays. */
    keep: () => setWaiting(waiting.slice(1)),
    /** Changed my mind, it goes again. */
    discard: () => {
      drop(fresh);
      setWaiting(waiting.slice(1));
    },
    drop,
  };
}
