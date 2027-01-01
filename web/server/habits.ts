// Habits and their goals, also those of the past.
import { periodStart } from '../shared/calendar.ts';
import type { GoalRow } from '../shared/progress.ts';
import type { Goal, Habit, HabitInput, SetupFile } from '../shared/types.ts';
import type { Database } from './database.ts';
import type { Settings } from './settings.ts';
import { Invalid } from './validate.ts';

/** As many as the contract promises to a puck. */
const MAX_ON_PUCK = 50;

export const isOn = (h: Pick<HabitInput, 'pucks'>, puck: string) => !h.pucks || h.pucks.includes(puck);
export const slug = (name: string) =>
  name
    .toLowerCase()
    .replaceAll('ä', 'ae')
    .replaceAll('ö', 'oe')
    .replaceAll('ü', 'ue')
    .replaceAll('ß', 'ss')
    .normalize('NFD')
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, 36)
    .replace(/^-+|-+$/g, '') || 'habit';

export class Habits {
  private db: Database;
  private settings: Settings;
  constructor(db: Database, settings: Settings) {
    this.db = db;
    this.settings = settings;
  }

  all(user: string, withArchived = false): Habit[] {
    return this.db
      .rows('SELECT id, data, archived FROM habits WHERE user_id = ? ORDER BY position, id', user)
      .filter((r) => withArchived || !r.archived)
      .map((r) => ({ id: r.id, ...JSON.parse(r.data as string), ...(r.archived ? { archived: true } : {}) }));
  }

  private newId(user: string, name: string) {
    const base = slug(name);
    let id = base;
    for (let i = 2; this.db.has('SELECT 1 FROM habits WHERE user_id = ? AND id = ?', user, id); i++) id = `${base}-${i}`;
    return id;
  }
  private write(user: string, input: HabitInput, id?: string) {
    const data = JSON.stringify(input);
    if (id) {
      this.db.run('UPDATE habits SET data = ? WHERE user_id = ? AND id = ?', data, user, id);
      return id;
    }
    const key = this.newId(user, input.name);
    this.db.run(
      'INSERT INTO habits (user_id, id, position, data) VALUES (?, ?, (SELECT COALESCE(MAX(position), 0) + 1 FROM habits WHERE user_id = ?), ?)',
      user,
      key,
      user,
      data,
    );
    return key;
  }
  save(user: string, input: HabitInput, id?: string): string {
    return this.db.tx(() => {
      const key = this.write(user, input, id);
      this.setGoal(user, key, input.sets, input.goal);
      this.changed(user);
      return key;
    });
  }
  archive(user: string, id: string, archived: boolean) {
    this.db.tx(() => {
      this.db.run('UPDATE habits SET archived = ? WHERE user_id = ? AND id = ?', +archived, user, id);
      this.changed(user);
    });
  }
  private changed(user: string) {
    const active = this.all(user);
    const pucks = ['', ...new Set(active.flatMap((h) => h.pucks ?? []))];
    if (pucks.some((p) => active.filter((h) => isOn(h, p)).length > MAX_ON_PUCK)) throw new Invalid('tooMany');
    this.settings.touch(user);
  }
  order(user: string, ids: string[]) {
    this.db.tx(() => {
      ids.forEach((id, i) => {
        this.db.run('UPDATE habits SET position = ? WHERE user_id = ? AND id = ?', i + 1, user, id);
      });
      this.settings.touch(user);
    });
  }
  /** From a file to share. Always adds. */
  add(user: string, habits: HabitInput[]) {
    this.db.tx(() => {
      for (const h of habits) this.save(user, h);
    });
  }
  /** From a whole setup. What is in there wins, habits that are not go to the archive. */
  restore(user: string, { habits, goals }: Pick<SetupFile, 'habits' | 'goals'>) {
    this.db.tx(() => {
      this.db.run('UPDATE habits SET archived = 1, position = position + 10000 WHERE user_id = ?', user);
      habits.forEach(({ id, archived, ...input }, i) => {
        const row = [user, id, i + 1, +!!archived, JSON.stringify(input)];
        this.db.run('INSERT OR REPLACE INTO habits (user_id, id, position, archived, data) VALUES (?, ?, ?, ?, ?)', ...row);
        this.db.run('DELETE FROM goals WHERE user_id = ? AND habit_id = ?', user, id);
      });
      for (const { id, from, sets, goal } of goals)
        this.db.run('INSERT OR REPLACE INTO goals VALUES (?, ?, ?, ?, ?)', user, id, from, sets, goal && JSON.stringify(goal));
      this.changed(user);
    });
  }
  /** That puck is gone. A habit that was only there is on none now, until someone gives it to another. */
  leave(user: string, puck: string) {
    for (const { id, archived: _, ...input } of this.all(user, true)) {
      if (input.pucks?.includes(puck)) this.write(user, { ...input, pucks: input.pucks.filter((p) => p !== puck) }, id);
    }
    this.settings.touch(user);
  }

  /** Every goal it has had, oldest first. */
  goals(user: string, id: string): GoalRow[] {
    return this.db
      .rows('SELECT valid_from, sets, goal FROM goals WHERE user_id = ? AND habit_id = ? ORDER BY valid_from', user, id)
      .map((r) => ({
        from: r.valid_from as string,
        sets: r.sets as number,
        goal: r.goal ? JSON.parse(r.goal as string) : null,
      }));
  }
  private setGoal(user: string, id: string, sets: number, goal: Goal | null) {
    const last = this.goals(user, id).at(-1);
    if (last && last.sets === sets && JSON.stringify(last.goal) === JSON.stringify(goal)) return;
    // A new goal applies from the start of the current period. Earlier periods keep the old one.
    const from = periodStart(this.settings.today(user), goal?.period ?? 'day');
    this.db.run('DELETE FROM goals WHERE user_id = ? AND habit_id = ? AND valid_from >= ?', user, id, from);
    this.db.run('INSERT INTO goals VALUES (?, ?, ?, ?, ?)', user, id, from, sets, goal && JSON.stringify(goal));
  }
}
