// The log: every finished set, once and for good. This is the only place that writes it, everything else is calculated from it.
import { randomUUID } from 'node:crypto';
import { totalSeconds } from '../shared/interval.ts';
import { type Days, goalAt, progressOf } from '../shared/progress.ts';
import type { Habit, ProgressItem, Session, SessionInput, SetupFile } from '../shared/types.ts';
import type { Database } from './database.ts';
import type { Habits } from './habits.ts';
import type { Settings } from './settings.ts';

/** Which part of the log. Days are included, newest sets come first. */
export interface Part {
  from?: string;
  to?: string;
  limit?: number;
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

  add(user: string, puck: string | null, s: SessionInput): 'ok' | 'unknown_habit' {
    const habit = this.habits.all(user, true).find((h) => h.id === s.habitId);
    if (!habit) return 'unknown_habit';
    this.insert(user, puck, s.mode ? s : { ...s, mode: habit.mode, unit: habit.unit });
    return 'ok';
  }
  /** From a whole setup. Nothing is ever deleted here, and what is known already stays as it is. */
  restore(user: string, sessions: SetupFile['sessions']) {
    const known = new Set(this.habits.all(user, true).map((h) => h.id));
    this.db.tx(() => {
      for (const { puck, ...s } of sessions) if (known.has(s.habitId)) this.insert(user, puck, s);
    });
  }
  private insert(user: string, puck: string | null, s: SessionInput) {
    this.db.run(
      'INSERT OR IGNORE INTO sessions VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      s.id,
      user,
      puck,
      s.habitId,
      s.finishedAt,
      s.finishedAt.slice(0, 10), // with its offset, the date is the calendar day where the set was done
      s.value,
      s.target,
      s.endedBy,
      +(s.finished !== false),
      s.mode ?? 'check',
      s.unit ?? null,
    );
  }
  /** Ticked off in the browser. */
  tickOff(user: string, habit: Habit) {
    const target = habit.interval ? totalSeconds(habit.interval) : habit.target;
    this.add(user, null, {
      id: randomUUID(),
      habitId: habit.id,
      finishedAt: this.settings.clock(user),
      value: target ?? 1,
      target,
      endedBy: 'user',
    });
  }
  remove(user: string, id: string) {
    this.db.run('DELETE FROM sessions WHERE user_id = ? AND id = ?', user, id);
  }
  list(user: string, { from = '', to = '9999', limit = -1 }: Part = {}): Session[] {
    const sql = `SELECT id, habit_id AS habitId, finished_at AS finishedAt, local_day AS day, value, target, ended_by AS endedBy, finished, mode, unit, device_id AS puck
      FROM sessions WHERE user_id = ? AND local_day BETWEEN ? AND ? ORDER BY datetime(finished_at) DESC LIMIT ?`;
    return this.db.rows(sql, user, from, to, limit).map((s) => ({ ...s, finished: s.finished === 1 })) as unknown as Session[];
  }

  /** Sets that met their target become completions, day by day. Leftover sets expire at midnight. */
  private completions(user: string, h: Habit, today: string) {
    const history = this.habits.goals(user, h.id);
    const days: Days = new Map();
    let setsToday = 0;
    const counted = this.db.rows(
      'SELECT local_day AS day, COUNT(*) AS n FROM sessions WHERE user_id = ? AND habit_id = ? AND finished = 1 AND value >= COALESCE(target, 0) GROUP BY local_day',
      user,
      h.id,
    );
    for (const { day, n } of counted as unknown as { day: string; n: number }[]) {
      const sets = (goalAt(history, day) ?? history[0])?.sets ?? h.sets;
      days.set(day, Math.floor(n / sets));
      if (day === today) setsToday = n % sets;
    }
    return { history, days, setsToday };
  }
  /** Where every active habit stands today. */
  progress(user: string): ProgressItem[] {
    const today = this.settings.today(user);
    return this.habits.all(user).map((h) => {
      const { days, setsToday, history } = this.completions(user, h, today);
      return { id: h.id, setsToday, ...progressOf(days, history, today) };
    });
  }
}
