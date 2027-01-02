// What the server answers to: the calls of the pucks and those of the web app. The work is done by the modules in store.ts.
import type { Server } from 'node:http';
import type { HabitInput, ServerMode } from '../shared/types.ts';
import { type Config, changeConfig, saveConfig, serverInfo } from './config.ts';
import { asCsv } from './csv.ts';
import { HABIT_FIELDS, HABITON_FIELDS, habitonRows, habitRows, PROGRESS_FIELDS, progressRows } from './data.ts';
import { type Call, Download, found, HttpError, type Routes, router, serve } from './http.ts';
import { exportSetup, importSetup } from './setup.ts';
import { type Store, USER } from './store.ts';
import {
  habitFile,
  habitInput,
  Invalid,
  isAnnouncement,
  isHandedIn,
  isSyncRequest,
  puckName,
  settingsInput,
  setupFile,
} from './validate.ts';

/** Called by pucks, described in contract/openapi.yaml. */
function deviceRoutes({ pucks }: Store, config: () => Config): Routes {
  return {
    'POST /api/device/v1/announce': async ({ body }) => {
      const b = await body();
      if (!isAnnouncement(b)) throw new HttpError(400, 'invalid_request');
      const { mode, virtualPucks } = config();
      if (b.device.board === 'sim' && !virtualPucks) throw new HttpError(403, 'virtual_pucks_off');
      const answer = (mode === 'demo' && pucks.lend(USER, b)) || pucks.announce(b);
      if (!answer) throw new HttpError(429, 'too_many');
      return answer;
    },
    'POST /api/device/v1/sync': async ({ body, token }) => {
      const puck = pucks.byToken(token);
      if (!puck) throw new HttpError(401, 'invalid_token');
      const b = await body();
      if (!isSyncRequest(b)) throw new HttpError(400, 'invalid_request');
      return pucks.sync(puck, b, isHandedIn);
    },
  };
}

/** What leaves HabitPuck, described in contract/data.md. The web app reads the same. */
function dataRoutes(store: Store): Routes {
  const part = ({ query }: Call) => ({ from: query.get('from') ?? undefined, to: query.get('to') ?? undefined });
  const csv = <T extends object>(name: string, fields: (keyof T & string)[], rows: T[]) =>
    new Download(`habitpuck-${name}.csv`, 'text/csv; charset=utf-8', asCsv(fields, rows));
  return {
    'GET /api/data/v1/habitons.json': (c) => habitonRows(store, USER, part(c)),
    'GET /api/data/v1/habitons.csv': (c) => csv('habitons', HABITON_FIELDS, habitonRows(store, USER, part(c))),
    'GET /api/data/v1/habits.json': () => habitRows(store, USER),
    'GET /api/data/v1/habits.csv': () => csv('habits', HABIT_FIELDS, habitRows(store, USER)),
    'GET /api/data/v1/progress.json': (c) => progressRows(store, USER, part(c)),
    'GET /api/data/v1/progress.csv': (c) => csv('progress', PROGRESS_FIELDS, progressRows(store, USER, part(c))),
  };
}

const MAX_SETUP = 50_000_000; // the log of many years

/** Called by the web app. */
function webRoutes(store: Store, config: () => Config): Routes {
  const { settings, habits, log, pucks } = store;
  const field = async (body: Call['body'], name: string) => ((await body()) as Record<string, unknown> | null)?.[name];
  const habit = (id: string) => {
    const h = habits.all(USER, true).find((x) => x.id === id);
    if (!h) throw new HttpError(404, 'unknown_habit');
    return h;
  };
  /** A habit can only be put on pucks that exist. */
  const placed = (h: HabitInput) => {
    const known = pucks.all(USER).map((p) => p.id);
    if (h.pucks && !h.pucks.every((p) => known.includes(p))) throw new Invalid('pucks');
    return h;
  };
  return {
    'GET /api/state': () => ({
      settings: settings.of(USER),
      today: settings.today(USER),
      habits: habits.all(USER, true),
      progress: log.progress(USER),
      levels: log.levels(USER),
      pucks: pucks.all(USER),
      server: serverInfo(config()),
    }),
    'PUT /api/settings': async ({ body }) => settings.save(USER, settingsInput(await body())),

    'POST /api/habits': async ({ body }) => ({ id: habits.save(USER, placed(habitInput(await body()))) }),
    'PUT /api/habits/order': async ({ body }) => {
      const ids = await body();
      if (!Array.isArray(ids)) throw new HttpError(400, 'invalid_request');
      habits.order(USER, ids.map(String));
    },
    'PUT /api/habits/:id': async ({ id, body }) => ({ id: habits.save(USER, placed(habitInput(await body())), habit(id).id) }),
    'PUT /api/habits/:id/archived': async ({ id, body }) => habits.archive(USER, habit(id).id, (await field(body, 'archived')) === true),
    'POST /api/import': async ({ body }) => {
      const b = await body();
      const file = habitFile(b);
      // Outside of the file format: puts them on one puck instead of all.
      const { puck } = b as { puck?: unknown };
      const own = puck ? file.habits.map((h) => placed({ ...h, pucks: [String(puck)] })) : file.habits;
      habits.add(USER, own);
      return { habits: own.length, skipped: file.skipped, changed: file.changed };
    },

    'GET /api/setup.json': ({ query }) => {
      const file = exportSetup(store, USER, query.has('log'));
      return new Download(`habitpuck-${settings.today(USER)}.json`, 'application/json', `${JSON.stringify(file, null, 2)}\n`);
    },
    'POST /api/setup': async ({ body }) => importSetup(store, USER, setupFile(await body(MAX_SETUP))),

    'DELETE /api/habitons/:id': ({ id }) => log.remove(USER, id),

    'GET /api/announcements': () => pucks.announcements(),
    'POST /api/pucks': async ({ body }) => {
      const b = (await body()) as { announcement?: unknown; name?: unknown; replaces?: unknown } | null;
      const replaces = b?.replaces ? String(b.replaces) : undefined;
      const id = pucks.accept(USER, String(b?.announcement), puckName(b?.name), replaces);
      found(id, 'unknown_puck');
      return { id };
    },
    'PUT /api/pucks/:id': async ({ id, body }) => found(pucks.rename(USER, id, puckName(await field(body, 'name'))), 'unknown_puck'),
    'DELETE /api/pucks/:id': ({ id }) => found(pucks.remove(USER, id), 'unknown_puck'),
  };
}

/** `open` gives the data of a mode, `dist` is the folder with the built web app. */
export function createApp(start: Config, open: (mode: ServerMode) => Store, dist: string): Server {
  let config = start;
  let store = open(config.mode);
  const routesOf = (s: Store) => router({ ...deviceRoutes(s, () => config), ...webRoutes(s, () => config), ...dataRoutes(s), ...own });

  /** Every mode has data of its own. The language comes along, it is the same person. */
  const change = (mode: ServerMode) => {
    const { language } = store.settings.of(USER);
    const other = open(mode);
    other.settings.save(USER, { ...other.settings.of(USER), language });
    store.close();
    store = other;
    route = routesOf(other);
  };
  const own: Routes = {
    'PUT /api/server': async ({ body }) => {
      const next = changeConfig(config, await body());
      saveConfig(next);
      if (next.mode !== config.mode) change(next.mode);
      config = next;
      return serverInfo(config);
    },
  };
  let route = routesOf(store);

  const server = serve(
    (path) => route(path),
    dist,
    () => store.settings.of(USER),
  );
  return server.on('close', () => store.close());
}
