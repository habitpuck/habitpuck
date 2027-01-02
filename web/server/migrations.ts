// Every change to the tables, in order. Never edit one that has been released, add another.
import type { DatabaseSync } from 'node:sqlite';
import { habitonsFrom } from './sessions.ts';

export const MIGRATIONS: (string | ((db: DatabaseSync) => void))[] = [
  `
  CREATE TABLE users (id TEXT PRIMARY KEY, timezone TEXT NOT NULL, sound INTEGER NOT NULL DEFAULT 1, vibration INTEGER NOT NULL DEFAULT 1, revision INTEGER NOT NULL DEFAULT 1);
  CREATE TABLE devices (id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id), name TEXT NOT NULL, token_hash TEXT NOT NULL UNIQUE, board TEXT, firmware TEXT, battery INTEGER, last_sync TEXT);
  CREATE TABLE habits (user_id TEXT NOT NULL REFERENCES users(id), id TEXT NOT NULL, position INTEGER NOT NULL, archived INTEGER NOT NULL DEFAULT 0, data TEXT NOT NULL, PRIMARY KEY (user_id, id));
  CREATE TABLE groups (user_id TEXT NOT NULL REFERENCES users(id), id TEXT NOT NULL, position INTEGER NOT NULL, data TEXT NOT NULL, PRIMARY KEY (user_id, id));
  CREATE TABLE goals (user_id TEXT NOT NULL, type TEXT NOT NULL, owner_id TEXT NOT NULL, valid_from TEXT NOT NULL, sets INTEGER NOT NULL, goal TEXT, PRIMARY KEY (user_id, type, owner_id, valid_from));
  CREATE TABLE sessions (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, device_id TEXT, habit_id TEXT NOT NULL, finished_at TEXT NOT NULL, local_day TEXT NOT NULL, value INTEGER NOT NULL, target INTEGER, ended_by TEXT NOT NULL,
    FOREIGN KEY (user_id, habit_id) REFERENCES habits(user_id, id));
  CREATE INDEX sessions_by_day ON sessions(user_id, habit_id, local_day);
`,
  `
  ALTER TABLE users ADD COLUMN language TEXT NOT NULL DEFAULT 'en';
`,
  `
  -- Sound and vibration belong to a habit, not to the user. Pucks report what they can do.
  ALTER TABLE users DROP COLUMN sound;
  ALTER TABLE users DROP COLUMN vibration;
  UPDATE habits SET data = json_set(data, '$.signals', json('["sound","vibration"]'), '$.reminder', json('null'));
  ALTER TABLE devices ADD COLUMN capabilities TEXT;
  DELETE FROM devices;
  UPDATE users SET revision = revision + 1;
`,
  `
  -- Domain and kind, trigger, rhythm. Signals at the end and reminders are two things now.
  UPDATE habits SET data = json_set(json_remove(data, '$.signals'),
    '$.kind', CASE json_extract(data, '$.kind') WHEN 'care' THEN 'health' WHEN 'calm' THEN 'mindful' WHEN 'people' THEN 'contact'
      WHEN 'everyday' THEN 'home' WHEN 'create' THEN 'make' ELSE json_extract(data, '$.kind') END,
    '$.endSignals', json(CASE WHEN json_extract(data, '$.mode') IN ('countdown', 'stopwatch') THEN json_extract(data, '$.signals') ELSE '[]' END),
    '$.trigger', json(CASE WHEN json_extract(data, '$.reminder') IS NULL THEN 'null'
      ELSE json_object('type', 'time', 'times', json_array(json_extract(data, '$.reminder.from'))) END),
    '$.reminder', json(CASE WHEN json_extract(data, '$.reminder') IS NULL THEN 'null'
      ELSE json_object('signals', json(json_extract(data, '$.signals'))) END),
    '$.pucks', json('null'));
  UPDATE devices SET capabilities = json_set(capabilities, '$.light', json('false'));
  UPDATE users SET revision = revision + 1;
`,
  `
  -- A time that was set beforehand is a countdown, a stopwatch only records. Units, intervals and "Did you finish?" are new.
  UPDATE habits SET data = json_set(data, '$.unit', json('null'), '$.interval', json('null'));
  UPDATE habits SET data = json_set(data, '$.mode', 'countdown',
    '$.endSignals', json(CASE json_extract(data, '$.endSignals') WHEN '[]' THEN '["sound","vibration"]' ELSE json_extract(data, '$.endSignals') END))
    WHERE json_extract(data, '$.mode') = 'stopwatch';
  ALTER TABLE sessions ADD COLUMN finished INTEGER NOT NULL DEFAULT 1;
  -- What a value means must not change when the habit does.
  ALTER TABLE sessions ADD COLUMN mode TEXT NOT NULL DEFAULT 'check';
  ALTER TABLE sessions ADD COLUMN unit TEXT;
  UPDATE sessions SET mode = (SELECT json_extract(h.data, '$.mode') FROM habits h WHERE h.user_id = sessions.user_id AND h.id = sessions.habit_id);
  UPDATE users SET revision = revision + 1;
`,
  `
  -- Track, plan, remind. Times belong to the reminder now. A time without one becomes a reminder that only lights up.
  UPDATE habits SET data = json_set(data,
    '$.reminder', json_object('times', json(json_extract(data, '$.trigger.times')), 'text', null,
      'signals', json(COALESCE(json_extract(data, '$.reminder.signals'), '[]'))),
    '$.trigger', json('null'))
    WHERE json_extract(data, '$.trigger.type') = 'time';
  -- Capabilities are only told once. Every puck so far is a virtual one with both buttons.
  UPDATE devices SET capabilities = json_set(capabilities, '$.buttons', json('true'));
  -- After an import there are pucks without a device, until somebody connects one.
  ALTER TABLE devices ADD COLUMN linked INTEGER NOT NULL DEFAULT 1;
  UPDATE users SET revision = revision + 1;
`,
  `
  -- Tags and groups are gone until there is a better idea for them. Goals only belong to habits now.
  DROP TABLE groups;
  CREATE TABLE goals_of_habits (user_id TEXT NOT NULL, habit_id TEXT NOT NULL, valid_from TEXT NOT NULL, sets INTEGER NOT NULL, goal TEXT, PRIMARY KEY (user_id, habit_id, valid_from));
  INSERT INTO goals_of_habits SELECT user_id, owner_id, valid_from, sets, goal FROM goals WHERE type = 'habit';
  DROP TABLE goals;
  ALTER TABLE goals_of_habits RENAME TO goals;
  UPDATE habits SET data = json_remove(data, '$.tags');
  -- Counting by motion is a way to track of its own.
  UPDATE habits SET data = json_set(data, '$.mode', 'motion', '$.stopOnMotion', json('false'))
    WHERE json_extract(data, '$.mode') = 'check' AND json_extract(data, '$.stopOnMotion');
  UPDATE users SET revision = revision + 1;
`,
  `
  -- Looking back is done with the habit as it is today, so nobody asks for the goals of the past any more.
  DROP TABLE goals;
`,
  `
  -- Whether attempts are shown next to the habit level.
  UPDATE habits SET data = json_set(data, '$.attempts', json('false'));
`,
  (db) => {
    // One row per habiton, as agreed in contract/data.md. The table refuses what the contract does.
    db.exec(`
  CREATE TABLE habitons (
    id TEXT PRIMARY KEY, user_id TEXT NOT NULL, habit_id TEXT NOT NULL, track_mode TEXT NOT NULL,
    day TEXT NOT NULL CHECK (day IS date(day)),
    started_at TEXT, ended_at TEXT CHECK (substr(ended_at, 1, 10) = day), logged_at TEXT NOT NULL,
    duration INTEGER CHECK (duration > 0), count REAL CHECK (count > 0), unit TEXT,
    on_target INTEGER CHECK (on_target IN (0, 1)),
    status TEXT NOT NULL CHECK (status IN ('finished', 'canceled')),
    source TEXT NOT NULL CHECK (source IN ('puck', 'web')), puck_id TEXT, changed_at TEXT,
    CHECK ((count IS NULL) = (unit IS NULL)),
    CHECK (count IS NULL OR track_mode NOT IN ('countdown', 'stopwatch', 'interval')),
    CHECK (track_mode NOT IN ('check', 'motion') OR COALESCE(started_at, duration, count, on_target) IS NULL),
    CHECK (status = 'finished' OR COALESCE(duration, count, on_target) IS NULL),
    CHECK (source = 'puck' OR puck_id IS NULL),
    FOREIGN KEY (user_id, habit_id) REFERENCES habits(user_id, id)
  ) STRICT;
  CREATE INDEX habitons_by_day ON habitons(user_id, habit_id, day);
  -- Rounds need something to reach.
  UPDATE habits SET data = json_set(data, '$.sets', 1) WHERE json_extract(data, '$.target') IS NULL;
  ALTER TABLE habits ADD COLUMN created_on TEXT;
  ALTER TABLE habits ADD COLUMN archived_on TEXT;`);
    for (const { id: user } of db.prepare('SELECT id FROM users').all()) {
      const habits = db
        .prepare(
          "SELECT id, json_extract(data, '$.sets') AS sets, json_extract(data, '$.interval') AS interval FROM habits WHERE user_id = ?",
        )
        .all(user)
        .map((h) => ({ ...h, interval: h.interval && JSON.parse(String(h.interval)) }));
      const sessions = db
        .prepare(
          'SELECT id, habit_id AS habitId, finished_at AS finishedAt, value, target, finished = 1 AS finished, mode, unit, device_id AS puck FROM sessions WHERE user_id = ? ORDER BY datetime(finished_at)',
        )
        .all(user)
        .map((s) => ({ ...s, finished: s.finished === 1 }));
      const insert = db.prepare('INSERT INTO habitons VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
      for (const h of habitonsFrom(
        sessions as unknown as Parameters<typeof habitonsFrom>[0],
        habits as Parameters<typeof habitonsFrom>[1],
      )) {
        const reached = h.onTarget === null ? null : +h.onTarget;
        const what = [h.trackMode, h.day, h.startedAt, h.endedAt, h.loggedAt, h.duration, h.count, h.unit, reached, h.status];
        insert.run(h.id, user, h.habitId, ...what, h.source, h.puck, h.changedAt);
      }
    }
    // Nobody wrote down when a habit was made. Its first habiton is as close as it gets.
    const edge = (f: string) =>
      `COALESCE((SELECT ${f}(day) FROM habitons h WHERE h.user_id = habits.user_id AND h.habit_id = habits.id), date('now'))`;
    db.exec(`UPDATE habits SET created_on = ${edge('min')}, archived_on = CASE WHEN archived THEN ${edge('max')} END;
  DROP TABLE sessions;
  UPDATE users SET revision = revision + 1;`);
  },
];
