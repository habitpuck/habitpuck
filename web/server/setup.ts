// The whole setup as a file: everything out, and everything in again.
import type { SetupFile } from '../shared/types.ts';
import type { Store } from './store.ts';

const FORMAT = { format: 'habitpuck/setup', version: 1 };

export function exportSetup({ settings, habits, log, pucks }: Store, user: string, withLog: boolean): SetupFile & typeof FORMAT {
  const { language, timezone } = settings.of(user);
  const all = habits.all(user, true);
  return {
    ...FORMAT,
    settings: { language, timezone },
    pucks: pucks.all(user).map(({ id, name, board, capabilities }) => ({ id, name, board, capabilities })),
    habits: all,
    goals: all.flatMap(({ id }) => habits.goals(user, id).map((g) => ({ id, ...g }))),
    sessions: withLog ? log.list(user).map(({ day: _, ...s }) => s) : [],
  };
}

/** What is in the file wins. Nothing is deleted: other habits go to the archive, and every entry of the log stays. */
export function importSetup({ database, settings, habits, log, pucks }: Store, user: string, file: SetupFile) {
  database.tx(() => {
    settings.save(user, file.settings);
    pucks.restore(user, file.pucks);
    habits.restore(user, file);
    log.restore(user, file.sessions);
  });
}
