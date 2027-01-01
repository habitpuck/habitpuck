import { counts } from '../shared/progress.ts';
import type { Habit, LogEntry } from '../shared/types.ts';

function cell(v: unknown): string {
  const s = String(v ?? '');
  // Spreadsheets run what starts like a formula. Names come from people, so those get a quote in front.
  const formula = /^[=+\-@\t]/.test(s) && Number.isNaN(Number(s));
  const safe = formula ? `'${s}` : s;
  return /[",\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
}

/** One line per set, for spreadsheets and other programs. */
export function sessionsAsCsv(sessions: LogEntry[], habits: Habit[]): string {
  const names = new Map(habits.map((h) => [h.id, h.name]));
  const rows = sessions.map((s) => {
    const unit = s.mode === 'check' ? '' : s.mode === 'count' ? (s.unit ?? 'times') : 's';
    return [s.day, s.finishedAt, s.habitId, names.get(s.habitId), s.value, unit, s.target, +counts(s), s.endedBy, s.device]
      .map(cell)
      .join(',');
  });
  return `${['day,finished_at,habit_id,habit,value,unit,target,counts,ended_by,puck', ...rows].join('\n')}\n`;
}
