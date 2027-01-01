// The puck needs the POSIX form of a time zone, e.g. <+01>-1<+02>,M3.5.0,M10.5.0/3 for Berlin.
import { DAY, offsetMinutes } from '../shared/calendar.ts';

interface Change {
  at: number;
  before: number;
  after: number;
}
const two = (n: number) => String(n).padStart(2, '0');

/** When the clocks change in this year. */
function changesIn(year: number, zone: string): Change[] {
  const changes: Change[] = [];
  for (let day = Date.UTC(year, 0, 1); day < Date.UTC(year + 1, 0, 1); day += DAY) {
    const before = offsetMinutes(day, zone);
    if (before === offsetMinutes(day + DAY, zone)) continue;
    let low = day;
    let high = day + DAY;
    while (high - low > 1000) {
      const middle = low + Math.floor((high - low) / 2000) * 1000;
      if (offsetMinutes(middle, zone) === before) low = middle;
      else high = middle;
    }
    changes.push({ at: high, before, after: offsetMinutes(high, zone) });
  }
  return changes;
}

/** POSIX counts west of Greenwich as positive, the name in brackets does not. */
function offset(minutes: number): string {
  const size = Math.abs(minutes);
  return `${minutes > 0 ? '-' : ''}${Math.floor(size / 60)}${size % 60 ? `:${two(size % 60)}` : ''}`;
}
function name(minutes: number): string {
  const size = Math.abs(minutes);
  return `<${minutes < 0 ? '-' : '+'}${two(Math.floor(size / 60))}${size % 60 ? two(size % 60) : ''}>`;
}
/** Month, week and weekday of a change, plus its local time unless that is two o'clock. */
function rule(c: Change, year: number): string {
  const wall = new Date(c.at + c.before * 60_000);
  const day = wall.getUTCDate();
  const last = new Date(Date.UTC(year, wall.getUTCMonth() + 1, 0)).getUTCDate();
  // "Last" and "fourth" look alike in some years. Zones in use mean the last one from the 22nd on.
  const week = day + 7 > last || day >= 22 ? 5 : Math.ceil(day / 7);
  const minutes = wall.getUTCHours() * 60 + wall.getUTCMinutes();
  const time = minutes === 120 ? '' : `/${Math.floor(minutes / 60)}${minutes % 60 ? `:${two(minutes % 60)}` : ''}`;
  return `M${wall.getUTCMonth() + 1}.${week}.${wall.getUTCDay()}${time}`;
}

export function posixTimezone(zone: string, year = new Date().getUTCFullYear()): string {
  const now = offsetMinutes(Date.UTC(year, 0, 1), zone);
  const changes = changesIn(year, zone);
  if (changes.length !== 2) return `${name(now)}${offset(now)}`;
  const [on, off] = changes[0].after > changes[0].before ? changes : [changes[1], changes[0]];
  const summer = on.after - off.after === 60 ? '' : offset(on.after);
  return `${name(off.after)}${offset(off.after)}${name(on.after)}${summer},${rule(on, year)},${rule(off, year)}`;
}
