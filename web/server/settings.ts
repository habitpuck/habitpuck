// Language and time zone of a user, and the revision that tells pucks that something has changed.
import { localDay, localIso } from '../shared/calendar.ts';
import type { Settings as Values } from '../shared/types.ts';
import type { Database } from './database.ts';

export class Settings {
  private db: Database;
  constructor(db: Database) {
    this.db = db;
  }
  of(user: string): Values & { revision: number } {
    const [row] = this.db.rows('SELECT language, timezone, revision FROM users WHERE id = ?', user);
    return { ...row } as unknown as Values & { revision: number };
  }
  save(user: string, s: Values) {
    this.db.run('UPDATE users SET language = ?, timezone = ?, revision = revision + 1 WHERE id = ?', s.language, s.timezone, user);
  }
  /** One fixed user for now. Every query already asks for the user. */
  welcome(user: string, timezone: string) {
    this.db.run('INSERT OR IGNORE INTO users (id, timezone) VALUES (?, ?)', user, timezone);
  }
  today(user: string): string {
    return localDay(this.db.now(), this.of(user).timezone);
  }
  /** The time of the user, with the offset from UTC. */
  clock(user: string): string {
    return localIso(this.db.now(), this.of(user).timezone);
  }
  /** Pucks fetch habits again when the revision has changed. */
  touch(user: string) {
    this.db.run('UPDATE users SET revision = revision + 1 WHERE id = ?', user);
  }
}
