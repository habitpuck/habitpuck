// Habits as files: export, import and the built-in library all use HabitFile from the contract.

import library from '../../generated/ideas.json' with { type: 'json' };
import type { Key } from '../../generated/locales.ts';
import { call, type Habit, type HabitInput, type Kind, type Mode, type Signal } from '../common/api.ts';
import { t } from '../common/text.ts';
import { newHabit, type PlanName, planOf, withMode } from '../habits/habit.ts';

const FORMAT = { format: 'habitpuck/habits', version: 1 };
const SETUP = 'habitpuck/setup';

/** Ids, days, pucks and links to other habits only make sense here, so they stay here. */
function portable({ id: _, archived: __, pucks: ___, created: ____, archivedOn: _____, ...h }: Habit) {
  return { ...h, trigger: h.trigger && { type: h.trigger.type, text: h.trigger.text } };
}
export const habitsAsFile = (habits: Habit[]) => ({ ...FORMAT, habits: habits.map(portable) });
export function download(habits: Habit[]) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([`${JSON.stringify(habitsAsFile(habits), null, 2)}\n`], { type: 'application/json' }));
  a.download = `habitpuck-${habits.length === 1 ? habits[0].id : 'habits'}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/** `puck` puts them on one puck only. Without it they appear on all. */
interface Added {
  habits: number;
  skipped: string[];
  changed: string[];
}
const add = (data: object, puck?: string) => call<Added>('POST', '/api/import', { ...data, puck });
async function contentOf(file: File): Promise<{ format?: unknown }> {
  try {
    return JSON.parse(await file.text());
  } catch {
    throw new Error(t('web.error.file'));
  }
}
export async function readHabits(file: File, puck?: string) {
  const data = await contentOf(file);
  if (data.format === SETUP) throw new Error(t('web.error.isSetup'));
  return add(data, puck);
}
/** Everything somebody has set up, see SetupFile in the contract. */
export async function readSetup(file: File) {
  const data = await contentOf(file);
  if (data.format === FORMAT.format) throw new Error(t('web.error.isHabits'));
  await call('POST', '/api/setup', data);
}

// --- library -----------------------------------------------------------------
interface Entry {
  id: string;
  kind: Kind;
  mode: Mode;
  target?: number;
  /** Translated, see library.unit.* */
  unit?: string;
  /** One of the templates for interval timers. */
  template?: PlanName;
  /** Missing if it is only tracked. */
  goal?: HabitInput['goal'];
  times?: string[];
  signals?: Signal[];
}
export const habitName = (id: string) => t(`library.habit.${id}` as Key);
/** Written short in library/habits.json. What is not said there is as in a new habit. */
const ideaOf = ({ id, kind, mode, target, unit, template, goal, times, signals }: Entry) => ({
  id,
  habit: {
    ...withMode(newHabit(kind), mode, target),
    goal: goal ?? null,
    unit: unit ? t(`library.unit.${unit}` as Key) : null,
    interval: template ? planOf(template) : null,
    reminder: times ? { times, text: null, signals: signals ?? [] } : null,
  },
});
/** In the language of the moment, because units are words. */
export const ideas = () => (library.habits as Entry[]).map(ideaOf);
export const addIdeas = (ids: string[], puck?: string) => {
  const habits = ideas()
    .filter((x) => ids.includes(x.id))
    .map(({ id, habit: { pucks: _, ...h } }) => ({ ...h, name: habitName(id) }));
  return add({ ...FORMAT, habits }, puck);
};
