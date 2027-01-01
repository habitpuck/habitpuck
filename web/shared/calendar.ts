// Calendar days are plain strings like 2027-01-20.
export type Period = 'day' | 'week' | 'month';

export const DAY = 86_400_000;
const num = (d: string) => Date.parse(`${d}T00:00:00Z`);
export const addDays = (d: string, n: number) => new Date(num(d) + n * DAY).toISOString().slice(0, 10);
export const daysBetween = (from: string, to: string) => Math.round((num(to) - num(from)) / DAY);
export const weekday = (d: string) => new Date(num(d)).getUTCDay() || 7; // ISO, 1 is Monday

export function periodStart(d: string, p: Period): string {
  if (p === 'week') return addDays(d, 1 - weekday(d));
  if (p === 'month') return `${d.slice(0, 7)}-01`;
  return d;
}

/** Minutes east of UTC at that moment. */
export function offsetMinutes(at: number, zone: string): number {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: zone, timeZoneName: 'longOffset' }).formatToParts(at);
  const name = parts.find((p) => p.type === 'timeZoneName')?.value ?? '';
  const [, sign, hours, minutes] = /GMT([+-])(\d\d):(\d\d)/.exec(name) ?? ['', '+', '0', '0'];
  return (sign === '-' ? -1 : 1) * (Number(hours) * 60 + Number(minutes));
}

export const localIso = (at: Date, zone: string): string => {
  const off = offsetMinutes(at.getTime(), zone);
  const a = Math.abs(off);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${new Date(at.getTime() + off * 60_000).toISOString().slice(0, 19)}${off < 0 ? '-' : '+'}${pad(Math.floor(a / 60))}:${pad(a % 60)}`;
};
export const localDay = (at: Date, zone: string) => localIso(at, zone).slice(0, 10);
