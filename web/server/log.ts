// The log: every habiton, once and for good. This is the only place that writes it, everything else is calculated from it.
import { addDays } from '../shared/calendar.ts';
import { type Level, LOOK_BACK, progressOf, recentLevel, type Tally } from '../shared/progress.ts';
import type { Habit, Habiton, ProgressItem, RawHabiton } from '../shared/types.ts';
import type { Database, Value } from './database.ts';
import type { Habits } from './habits.ts';
import type { Settings } from './settings.ts';

/** Which part of the log. Both days are included. */
export interface Part {
  from?: string;
  to?: string;
}

export class Log {
  private db: Database;
  private settings: Settings;
  private habits: Habits;
  constructor(db: Database, settings: Settings, habits: Habits) {
    this.db = db;
    this.settings = settings;
    this.habits = habits;
  }

  /** From a puck, or without one from the web app. The day is given if nobody knows the time. */
  add(user: string, puck: string | null, h: RawHabiton & { day?: string }): 'ok' | 'unknown_habit' {
    if (!this.habits.all(user, true).some((x) => x.id === h.habitId)) return 'unknown_habit';
    // With its offset, the date is the calendar day where it was done.
    const day = (h.endedAt ?? h.day ?? h.loggedAt).slice(0, 10);
    this.insert(user, { ...h, day, source: puck ? 'puck' : 'web', puck, changedAt: null });
    return 'ok';
  }
  /** From a whole setup. Nothing is ever deleted here, and what is known already stays as it is. */
  restore(user: string, habitons: Habiton[]) {
    const known = new Set(this.habits.all(user, true).map((h) => h.id));
    this.db.tx(() => {
      for (const h of habitons) if (known.has(h.habitId)) this.insert(user, h);
    });
  }
  private insert(user: string, h: Habiton) {
    const bit = (v: boolean | null) => (v === null ? null : +v);
    const row: Record<string, Value> = {
      ...{ id: h.id, user_id: user, habit_id: h.habitId, track_mode: h.trackMode, day: h.day },
      ...{ started_at: h.startedAt, ended_at: h.endedAt, logged_at: h.loggedAt },
      ...{ duration: h.duration, count: h.count, unit: h.unit, on_target: bit(h.onTarget), status: h.status },
      ...{ source: h.source, puck_id: h.puck, changed_at: h.changedAt },
    };
    const names = Object.keys(row);
    this.db.run(
      `INSERT INTO habitons (${names.join(', ')}) VALUES (${names.map(() => '?').join(', ')}) ON CONFLICT (id) DO NOTHING`,
      ...Object.values(row),
    );
  }
  remove(user: string, id: string) {
    this.db.run('DELETE FROM habitons WHERE user_id = ? AND id = ?', user, id);
  }
  /** Oldest first. Within a day, those without a time come last. */
  list(user: string, { from = '', to = '9999' }: Part = {}): Habiton[] {
    const sql = `SELECT id, habit_id AS habitId, track_mode AS trackMode, day, started_at AS startedAt, ended_at AS endedAt, logged_at AS loggedAt,
        duration, count, unit, on_target AS onTarget, status, source, puck_id AS puck, changed_at AS changedAt
      FROM habitons WHERE user_id = ? AND day BETWEEN ? AND ?
      ORDER BY day, ended_at IS NULL, datetime(ended_at), datetime(logged_at), rowid`;
    return this.db
      .rows(sql, user, from, to)
      .map((h) => ({ ...h, onTarget: h.onTarget === null ? null : h.onTarget === 1 })) as unknown as Habiton[];
  }

  /** What was finished, day by day. The same rule as counts() in shared/progress.ts. */
  private tally(user: string, h: Habit): Tally & { first: string | null } {
    const rows = this.db.rows(
      `SELECT day, SUM(on_target IS NOT 0) AS done, COUNT(*) AS tried
        FROM habitons WHERE user_id = ? AND habit_id = ? AND status = 'finished' GROUP BY day ORDER BY day`,
      user,
      h.id,
    ) as unknown as { day: string; done: number; tried: number }[];
    return {
      done: new Map(rows.map((x) => [x.day, x.done])),
      tried: new Map(rows.map((x) => [x.day, x.tried])),
      first: rows[0]?.day ?? null,
    };
  }
  /** Where every active habit stands today. */
  progress(user: string): ProgressItem[] {
    const today = this.settings.today(user);
    return this.habits.all(user).map((h) => ({ id: h.id, ...progressOf(this.tally(user, h).done, h.goal, today) }));
  }
  /** How much of a habit each active one is, and since when there is anything to look at. */
  levels(user: string): Record<string, Level & { first: string | null }> {
    const today = this.settings.today(user);
    const from = addDays(today, 1 - LOOK_BACK);
    return Object.fromEntries(
      this.habits.all(user).map((h) => {
        const tally = this.tally(user, h);
        return [h.id, { ...recentLevel(tally, h.goal, from, today), first: tally.first }];
      }),
    );
  }
}
