// Putting a list in another order, by dragging or with the arrow keys. Works with a mouse, a pen and a finger.
import { useEffect, useRef, useState } from 'preact/hooks';
import { type Box, moved, placeFor } from './order.ts';

interface Drag {
  from: number;
  to: number;
  dy: number;
  /** Where the finger went down, on the page and not on the screen, so that scrolling does not matter. */
  start: number;
  rows: Box[];
}
/** This close to the edge of the window, the page scrolls along. */
const EDGE = 70;

/** `save` resolves once the new order has arrived, and rejects if it has not. Until then the list already shows it. */
export function useReorder(ids: string[], save: (ids: string[]) => Promise<unknown>) {
  const list = useRef<HTMLUListElement>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [wanted, setWanted] = useState<string[] | null>(null);
  const known = ids.join();
  // What the server says is right, as soon as it says something new.
  // biome-ignore lint/correctness/useExhaustiveDependencies: known is the reason, not an ingredient
  useEffect(() => setWanted(null), [known]);
  const order = wanted && [...wanted].sort().join() === [...ids].sort().join() ? wanted : ids;

  const put = (from: number, to: number) => {
    if (to === from || to < 0 || to >= order.length) return;
    const next = moved(order, from, to);
    setWanted(next);
    save(next).catch(() => setWanted(null));
  };
  useEffect(() => {
    if (!drag) return;
    const cancel = (e: KeyboardEvent) => e.key === 'Escape' && setDrag(null);
    addEventListener('keydown', cancel);
    return () => removeEventListener('keydown', cancel);
  }, [drag]);

  /** Everything the handle of a row needs. */
  const handle = (i: number) => ({
    onPointerDown: (e: PointerEvent) => {
      if (e.button || !list.current) return;
      (e.currentTarget as Element).setPointerCapture(e.pointerId);
      const rows = [...list.current.children].map((x) => {
        const { top, height } = x.getBoundingClientRect();
        return { top: top + scrollY, height };
      });
      setDrag({ from: i, to: i, dy: 0, start: e.pageY, rows });
    },
    onPointerMove: (e: PointerEvent) => {
      if (drag?.from !== i) return;
      if (e.clientY < EDGE) scrollBy(0, -12);
      else if (e.clientY > innerHeight - EDGE) scrollBy(0, 12);
      const dy = e.pageY - drag.start;
      setDrag({ ...drag, dy, to: placeFor(drag.rows, i, dy) });
    },
    onPointerUp: () => {
      if (drag?.from !== i) return;
      setDrag(null);
      put(i, drag.to);
    },
    onPointerCancel: () => setDrag(null),
    onKeyDown: (e: KeyboardEvent) => {
      const by = { ArrowUp: -1, ArrowDown: 1 }[e.key];
      if (!by) return;
      e.preventDefault();
      put(i, i + by);
    },
  });
  /** How a row looks while something is being dragged: it follows the finger, or makes room. */
  const row = (i: number) => {
    if (!drag) return {};
    if (i === drag.from) return { class: 'dragged', style: { transform: `translateY(${drag.dy}px)` } };
    const { from, to, rows } = drag;
    const shift = i > from && i <= to ? -rows[from].height : i < from && i >= to ? rows[from].height : 0;
    return { class: 'aside', style: { transform: `translateY(${shift}px)` } };
  };
  return { list, order, handle, row };
}
