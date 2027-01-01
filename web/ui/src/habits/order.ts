// Putting a list in another order. Pure calculation, so it can be tested without a browser.
export interface Box {
  top: number;
  height: number;
}

export function moved<T>(list: T[], from: number, to: number): T[] {
  const rest = list.filter((_, i) => i !== from);
  return [...rest.slice(0, to), list[from], ...rest.slice(to)];
}
/** Puts some of a longer list in another order. Everything else keeps its place. */
export function within<T>(all: T[], some: T[]): T[] {
  const next = some[Symbol.iterator]();
  return all.map((x) => (some.includes(x) ? (next.next().value as T) : x));
}
/** Where a row belongs that has been dragged by dy: as far as its middle has passed the middle of others. */
export function placeFor(rows: Box[], from: number, dy: number): number {
  const middle = (r: Box) => r.top + r.height / 2;
  const at = middle(rows[from]) + dy;
  return rows.filter((r, i) => i !== from && middle(r) < at).length;
}
