// The open database: migrations, transactions and the clock. Which table belongs to whom is up to the modules.
import { DatabaseSync } from 'node:sqlite';
import { MIGRATIONS } from './migrations.ts';

export type Value = string | number | null;
export type Row = Record<string, Value>;

export class Database {
  sql: DatabaseSync;
  now: () => Date;
  private inTx = false;

  constructor(path: string, now: () => Date) {
    this.sql = new DatabaseSync(path);
    this.now = now;
    this.sql.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
    this.migrate();
  }
  migrate() {
    const { user_version: version } = this.sql.prepare('PRAGMA user_version').get() as { user_version: number };
    MIGRATIONS.slice(version).forEach((step, i) => {
      this.tx(() => {
        if (typeof step === 'string') this.sql.exec(step);
        else step(this.sql);
        this.sql.exec(`PRAGMA user_version = ${version + i + 1}`);
      });
    });
  }

  /** Several writes that succeed or fail together. */
  tx<T>(fn: () => T): T {
    if (this.inTx) return fn(); // part of a larger one
    this.sql.exec('BEGIN IMMEDIATE');
    this.inTx = true;
    try {
      const result = fn();
      this.sql.exec('COMMIT');
      return result;
    } catch (e) {
      this.sql.exec('ROLLBACK');
      throw e;
    } finally {
      this.inTx = false;
    }
  }
  rows(sql: string, ...values: Value[]): Row[] {
    return this.sql.prepare(sql).all(...values) as Row[];
  }
  /** Whether there is such a row. */
  has(sql: string, ...values: Value[]): boolean {
    return this.sql.prepare(sql).get(...values) !== undefined;
  }
  /** How many rows it changed. */
  run(sql: string, ...values: Value[]): number {
    return Number(this.sql.prepare(sql).run(...values).changes);
  }
}
