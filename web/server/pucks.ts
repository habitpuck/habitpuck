// Pucks: saying hello, being added, and the one call they make after that.
import { createHash, randomBytes } from 'node:crypto';
import type { Announcement, DeviceInfo, Puck, SetupFile, SyncRequest } from '../shared/types.ts';
import type { Database } from './database.ts';
import { type Habits, isOn } from './habits.ts';
import type { Log } from './log.ts';
import type { Settings } from './settings.ts';
import { posixTimezone } from './timezone.ts';

interface Waiting {
  id: string;
  code: string;
  device: DeviceInfo;
  seen: number;
  accepted?: { puckId: string; token: string };
}
const FORGOTTEN_MS = 60_000;
const GONE_MS = 10_000;
const MAX_WAITING = 20;

const hash = (token: string) => createHash('sha256').update(token).digest('hex');

export class Pucks {
  private db: Database;
  private settings: Settings;
  private habits: Habits;
  private log: Log;
  // Those that said hello and wait for someone to add them. Only in memory, they repeat it every few seconds.
  private waiting = new Map<string, Waiting>();
  constructor(db: Database, settings: Settings, habits: Habits, log: Log) {
    this.db = db;
    this.settings = settings;
    this.habits = habits;
    this.log = log;
  }

  // --- getting to know each other --------------------------------------------
  announce(b: Announcement) {
    const now = this.db.now().getTime();
    for (const [k, w] of this.waiting) if (now - w.seen > FORGOTTEN_MS) this.waiting.delete(k);
    const known = this.waiting.get(b.announceId);
    if (!known && this.waiting.size >= MAX_WAITING) return null;
    const id = known?.id ?? randomBytes(6).toString('hex');
    this.waiting.set(b.announceId, { id, code: b.code, device: b.device, seen: now, accepted: known?.accepted });
    return known?.accepted ? { status: 'accepted', ...known.accepted } : { status: 'waiting' };
  }
  /** The test puck of the demo belongs to the first browser that comes along. Nobody has to compare a code for that. */
  lend(user: string, b: Announcement) {
    const free = this.all(user).find((p) => !p.linked);
    if (!free || !this.announce(b)) return undefined;
    this.accept(user, this.waiting.get(b.announceId)?.id ?? '', free.name, free.id);
    return this.announce(b);
  }
  announcements() {
    const now = this.db.now().getTime();
    return [...this.waiting.values()]
      .filter((w) => !w.accepted && now - w.seen < GONE_MS)
      .map(({ id, code, device }) => ({ id, code, ...device }));
  }
  /** With `replaces` it takes the place of a puck, with everything that is on it. */
  accept(user: string, id: string, name: string, replaces?: string): string | undefined {
    const found = [...this.waiting.values()].find((w) => w.id === id && !w.accepted);
    if (!found) return undefined;
    const added = replaces ? this.replace(user, replaces, name, found.device) : this.add(user, name, found.device);
    if (!added) return undefined;
    found.accepted = { puckId: added.id, token: added.token };
    return added.id;
  }
  add(user: string, name: string, d: DeviceInfo) {
    const id = `p${randomBytes(4).toString('hex')}`;
    const token = randomBytes(24).toString('base64url');
    this.db.run(
      'INSERT INTO devices (id, user_id, name, token_hash, board, firmware, battery, capabilities) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      id,
      user,
      name,
      hash(token),
      d.board,
      d.firmware,
      d.batteryPercent ?? null,
      JSON.stringify(d.capabilities),
    );
    return { id, token };
  }
  /** The old device has no token any more. If it is still around, it says hello again. */
  private replace(user: string, id: string, name: string, d: DeviceInfo) {
    const token = randomBytes(24).toString('base64url');
    const done = this.db.run(
      'UPDATE devices SET name = ?, token_hash = ?, board = ?, firmware = ?, battery = ?, capabilities = ?, last_sync = NULL, linked = 1 WHERE user_id = ? AND id = ?',
      name,
      hash(token),
      d.board,
      d.firmware,
      d.batteryPercent ?? null,
      JSON.stringify(d.capabilities),
      user,
      id,
    );
    return done ? { id, token } : undefined;
  }
  /** From a whole setup. Pucks that are here already keep their device, the others wait for one. */
  restore(user: string, pucks: SetupFile['pucks']) {
    for (const { id, name, board, capabilities } of pucks) {
      if (this.rename(user, id, name)) continue;
      const nobody = hash(randomBytes(24).toString('hex'));
      this.db.run(
        "INSERT INTO devices (id, user_id, name, token_hash, board, firmware, capabilities, linked) VALUES (?, ?, ?, ?, ?, '', ?, 0)",
        id,
        user,
        name,
        nobody,
        board,
        JSON.stringify(capabilities),
      );
    }
  }

  // --- looking after them ----------------------------------------------------
  all(user: string): Puck[] {
    return this.db
      .rows(
        'SELECT id, name, board, firmware, battery, last_sync AS lastSync, capabilities, linked FROM devices WHERE user_id = ? ORDER BY rowid',
        user,
      )
      .map((d) => ({ ...d, capabilities: JSON.parse(d.capabilities as string), linked: d.linked === 1 }) as unknown as Puck);
  }
  rename(user: string, id: string, name: string) {
    return this.db.run('UPDATE devices SET name = ? WHERE user_id = ? AND id = ?', name, user, id) > 0;
  }
  /** Habits and log stay. */
  remove(user: string, id: string) {
    return this.db.tx(() => {
      this.habits.leave(user, id);
      return this.db.run('DELETE FROM devices WHERE user_id = ? AND id = ?', user, id) > 0;
    });
  }
  byToken(token: string) {
    const [row] = this.db.rows('SELECT id, user_id AS user FROM devices WHERE token_hash = ?', hash(token));
    return row as { id: string; user: string } | undefined;
  }

  // --- sync --------------------------------------------------------------------
  /** What one puck shows. */
  private config(user: string, puck: string) {
    const { revision, language, timezone } = this.settings.of(user);
    const habits = this.habits.all(user).filter((h) => isOn(h, puck));
    const own = habits.map(({ pucks: _, attempts: __, created: ___, ...h }) => h);
    return { revision, language, posixTimezone: posixTimezone(timezone), habits: own };
  }
  sync(puck: { id: string; user: string }, req: SyncRequest, valid: (h: unknown) => boolean) {
    const { id, user } = puck;
    return this.db.tx(() => {
      const acceptedHabitonIds: string[] = [];
      const rejectedHabitons: { id: string; reason: string }[] = [];
      for (const h of req.habitons) {
        const result = valid(h) ? this.log.add(user, id, h) : 'invalid';
        if (result === 'ok') acceptedHabitonIds.push(h.id);
        else rejectedHabitons.push({ id: h.id, reason: result });
      }
      const config = this.config(user, id);
      const serverTime = this.settings.clock(user);
      const { firmware, batteryPercent, capabilities } = req.device;
      this.db.run(
        'UPDATE devices SET firmware = ?, battery = ?, capabilities = COALESCE(?, capabilities), last_sync = ? WHERE id = ?',
        firmware,
        batteryPercent ?? null,
        capabilities ? JSON.stringify(capabilities) : null,
        serverTime,
        id,
      );
      const shown = new Set(config.habits.map((h) => h.id));
      return {
        serverTime,
        acceptedHabitonIds,
        rejectedHabitons,
        config: req.configRevision === config.revision ? null : config,
        progress: this.log.progress(user).filter((p) => shown.has(p.id)),
      };
    });
  }
}
