// Addresses as people type them: without http://, with a path behind them, copied from somewhere.
/** The address up to the port, or null if it cannot be one. `open` is an address that is known to work, e.g. the one in the address bar. */
export function addressOf(text: string, open?: string): string | null {
  const typed = text.trim();
  const isFull = /^[a-z][a-z0-9+.-]*:\/\//i.test(typed);
  const full = isFull ? typed : `http://${typed.replace(/^\/+/, '')}`;
  if (!URL.canParse(full)) return null;
  const url = new URL(full);
  if (!/^https?:$/.test(url.protocol)) return null;
  // The same place as the open one, so it is also reached in the same way.
  if (!isFull && open && new URL(open).host === url.host) return new URL(open).origin;
  return url.origin;
}
