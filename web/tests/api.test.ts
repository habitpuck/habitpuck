import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { createApp } from '../server/app.ts';
import { loadConfig } from '../server/config.ts';
import type { Habit, HabitInput, HabitonRow, ProgressItem, Puck } from '../shared/types.ts';
import { clock, example, freshStore, habit, habiton, matches, refuses } from './helpers.ts';

const files = mkdtempSync(join(tmpdir(), 'habitpuck-'));
writeFileSync(join(files, 'index.html'), '<title>HabitPuck</title>');
const config = loadConfig({ HP_DATA_DIR: join(files, 'data') }, assert.fail);
const app = createApp(config, () => freshStore(), files);
let url = '';
before(async () => {
  await new Promise<void>((ready) => app.listen(0, ready));
  url = `http://localhost:${(app.address() as AddressInfo).port}`;
});
after(() => app.close());

// biome-ignore lint/suspicious/noExplicitAny: answers differ from call to call, the assertions say what is expected
type Answer = { status: number; body: any };
async function call(method: string, path: string, data?: unknown, token?: string): Promise<Answer> {
  const headers = {
    ...(data === undefined ? {} : { 'content-type': 'application/json' }),
    ...(token ? { authorization: `Bearer ${token}` } : {}),
  };
  const r = await fetch(url + path, { method, headers, body: data === undefined ? undefined : JSON.stringify(data) });
  const text = await r.text();
  return { status: r.status, body: /^[{[]/.test(text) ? JSON.parse(text) : text };
}
const state = async () => (await call('GET', '/api/state')).body;
const { device } = example('announce-request');

/** A puck says hello, somebody adds it, the puck gets its token. */
async function newPuck(name = 'Kitchen') {
  const hello = { announceId: crypto.randomUUID(), code: '4821', device };
  assert.deepEqual((await call('POST', '/api/device/v1/announce', hello)).body, { status: 'waiting' });
  const waiting = (await call('GET', '/api/announcements')).body.at(-1);
  const { id } = (await call('POST', '/api/pucks', { announcement: waiting.id, name })).body;
  const answer = (await call('POST', '/api/device/v1/announce', hello)).body;
  matches('AnnounceResponse', answer);
  return { id, waiting, answer, token: answer.token as string };
}

const log = async (part = ''): Promise<HabitonRow[]> => (await call('GET', `/api/data/v1/habitons.json${part}`)).body;
/** From a puck that is only there for that. */
async function hand(h: object) {
  const { token } = await newPuck('Hand');
  const r = await call('POST', '/api/device/v1/sync', { device, configRevision: 0, habitons: [h] }, token);
  assert.equal(r.body.acceptedHabitonIds.length, 1);
}

test('a new puck says hello and is added', async () => {
  const puck = await newPuck();
  assert.equal(puck.waiting.code, '4821');
  assert.equal(puck.waiting.capabilities.sound, true);
  assert.equal(puck.waiting.announceId, undefined, 'the secret stays with the puck');
  assert.deepEqual(puck.answer, { status: 'accepted', puckId: puck.id, token: puck.token });
  assert.deepEqual((await call('GET', '/api/announcements')).body, []);
  assert.equal((await call('POST', '/api/pucks', { announcement: puck.waiting.id, name: 'Again' })).status, 404);
  const [saved] = (await state()).pucks;
  assert.deepEqual([saved.name, saved.board, saved.capabilities.display, saved.lastSync], ['Kitchen', 'waveshare-amoled-1.75', 466, null]);
});

test('what a puck can do is told once, and again after an update. A removed puck is turned away', async () => {
  const puck = await newPuck();
  const saved = async () => (await state()).pucks.find((p: Puck) => p.id === puck.id);
  const sync = (x: object) => call('POST', '/api/device/v1/sync', { device: x, configRevision: 0, habitons: [] }, puck.token);
  assert.equal((await sync({ firmware: '0.1.0', batteryPercent: 50 })).status, 200);
  assert.deepEqual([(await saved()).battery, (await saved()).capabilities], [50, device.capabilities], 'the server remembers');
  await sync({ firmware: '0.2.0', capabilities: { ...device.capabilities, sound: false } });
  assert.deepEqual([(await saved()).firmware, (await saved()).capabilities.sound], ['0.2.0', false]);
  assert.equal((await sync({ firmware: '0.2.0', capabilities: { sound: true } })).status, 400, 'all of it or nothing');
  assert.equal((await call('PUT', `/api/pucks/${puck.id}`, { name: 'Desk' })).status, 200);
  assert.equal((await call('DELETE', `/api/pucks/${puck.id}`)).status, 200);
  assert.equal((await sync({ firmware: '0.2.0' })).status, 401);
  assert.equal((await call('DELETE', `/api/pucks/${puck.id}`)).status, 404);
});

test('sync with the examples of the contract', async () => {
  clock.set('2027-01-20', '06:30');
  const req = example('sync-request');
  assert.equal((await call('POST', '/api/device/v1/sync', req, 'wrong')).status, 401);
  const { token } = await newPuck('Virtual');
  const first = (await call('POST', '/api/device/v1/sync', req, token)).body;
  matches('SyncResponse', first);
  assert.deepEqual(
    first.rejectedHabitons.map((x: { reason: string }) => x.reason),
    ['unknown_habit', 'unknown_habit', 'unknown_habit'],
  );
  for (const { id, ...input } of example('sync-response').config.habits as Habit[])
    assert.equal((await call('POST', '/api/habits', input)).body.id, id);
  const second = (await call('POST', '/api/device/v1/sync', req, token)).body;
  matches('SyncResponse', second);
  assert.equal(second.acceptedHabitonIds.length, 3);
  assert.deepEqual(second.config.habits, example('sync-response').config.habits);

  // The answer got lost, the puck sends everything again.
  const third = (await call('POST', '/api/device/v1/sync', { ...req, configRevision: second.config.revision }, token)).body;
  assert.equal(third.acceptedHabitonIds.length, 3);
  assert.equal(third.config, null);
  assert.equal(third.progress.find((p: ProgressItem) => p.id === 'stand-on-one-leg').completions, 1);
  assert.equal(third.progress.find((p: ProgressItem) => p.id === 'dance-to-a-song').completions, 0, 'not finished, does not count');
  const habitons = await log();
  assert.equal(habitons.length, 3);
  for (const h of habitons) matches('Habiton', h);
  assert.match(
    (await call('GET', '/api/data/v1/habitons.csv')).body,
    /stand-on-one-leg,Stand on one leg,body,move,track,.*,60,,,1,finished,puck,Virtual,/,
  );
});

test('one bad habiton does not hold up the others', async () => {
  const { token } = await newPuck();
  const { habitons } = example('sync-request');
  const bad = { ...habitons[0], id: 'not-a-uuid' };
  const r = (await call('POST', '/api/device/v1/sync', { device, configRevision: 0, habitons: [bad, habitons[1]] }, token)).body;
  assert.deepEqual(r.rejectedHabitons, [{ id: 'not-a-uuid', reason: 'invalid' }]);
  assert.deepEqual(r.acceptedHabitonIds, [habitons[1].id]);
});

test('server and contract refuse the same habitons', async () => {
  const { token } = await newPuck();
  const [timed, counted] = example('sync-request').habitons;
  const tap = { ...timed, trackMode: 'check', startedAt: null, duration: null, onTarget: null };
  const canceled = { ...timed, duration: null, onTarget: null, status: 'canceled' };
  const send = async (h: object) => {
    const body = { device, configRevision: 0, habitons: [{ ...h, id: crypto.randomUUID() }] };
    return (await call('POST', '/api/device/v1/sync', body, token)).body.acceptedHabitonIds.length === 1;
  };
  for (const h of [tap, canceled, { ...timed, onTarget: null }, { ...counted, count: 5.2, unit: 'km', onTarget: null }]) {
    matches('RawHabiton', h);
    assert.ok(await send(h), JSON.stringify(h));
  }
  const changes: [object, object][] = [
    [tap, { duration: 5 }],
    [tap, { onTarget: true }],
    [timed, { count: 1, unit: 'times' }],
    [timed, { duration: 0 }],
    [timed, { duration: 1.5 }],
    [timed, { endedAt: null }],
    [timed, { endedAt: 'yesterday' }],
    [timed, { status: 'partial' }],
    [timed, { trackMode: 'hum' }],
    [counted, { unit: null }],
    [counted, { count: null }],
    [canceled, { duration: 38 }],
  ];
  for (const [h, change] of changes) {
    refuses('RawHabiton', { ...h, ...change });
    assert.ok(!(await send({ ...h, ...change })), JSON.stringify(change));
  }
});

test('the language reaches the puck', async () => {
  const { token } = await newPuck();
  const ask = async (configRevision: number) =>
    (await call('POST', '/api/device/v1/sync', { device, configRevision, habitons: [] }, token)).body.config;
  const first = await ask(0);
  assert.equal(first.language, 'en');
  await call('PUT', '/api/settings', { ...(await state()).settings, language: 'de' });
  assert.equal((await ask(first.revision)).language, 'de');
});

test('habits: create, change, do, take back, archive', async () => {
  const { id } = (await call('POST', '/api/habits', habit({ name: 'Floss' }))).body;
  assert.equal((await call('PUT', `/api/habits/${id}`, habit({ name: 'Floss at night' }))).status, 200);
  const before = await state();
  const made = before.habits.find((h: Habit) => h.id === id);
  assert.deepEqual([made.name, made.created], ['Floss at night', before.today]);
  await hand(habiton(made, before.today));
  const s = await state();
  assert.equal(s.progress.find((p: ProgressItem) => p.id === id).completions, 1);
  const own = async () => (await log()).filter((x) => x.habitId === id);
  const [last] = await own();
  assert.equal((await call('DELETE', `/api/habitons/${last.id}`)).status, 200);
  assert.deepEqual(await own(), []);
  assert.equal((await call('PUT', `/api/habits/${id}/archived`, { archived: true })).status, 200);
  const gone = (await state()).habits.find((h: Habit) => h.id === id);
  assert.deepEqual([gone.archived, gone.archivedOn], [true, before.today]);
  assert.equal((await call('PUT', '/api/habits/order', [id])).status, 200);
});

test('habits can be shared as a file, on all pucks or on one', async () => {
  const file = example('habit-file');
  const count = (await state()).habits.length;
  assert.deepEqual((await call('POST', '/api/import', file)).body, { habits: 3, skipped: [], changed: [] });
  const after = (await state()).habits as Habit[];
  assert.equal(after.length, count + 3);
  const { id: _, pucks, created, ...copy } = after[after.length - 1];
  assert.equal(created, (await state()).today, 'new here, however old the file is');
  assert.deepEqual([copy, pucks], [file.habits.at(-1), null]);

  const { id: puck } = await newPuck();
  await call('POST', '/api/import', { ...file, puck });
  assert.deepEqual((await state()).habits.at(-1).pucks, [puck]);
  assert.equal((await call('POST', '/api/import', { ...file, puck: 'elsewhere' })).body.error, 'pucks');

  const before = (await state()).habits.length;
  assert.equal(
    (await call('POST', '/api/import', { ...file, habits: [file.habits[0], { ...file.habits[0], name: '' }] })).body.error,
    'name',
  );
  assert.equal((await call('POST', '/api/import', { hello: 1 })).body.error, 'file');
  assert.equal((await state()).habits.length, before, 'all or nothing');
});

test('another device takes the place of a puck, with everything that is on it', async () => {
  const lost = await newPuck('Hall');
  const { id: habitId } = (await call('POST', '/api/habits', habit({ name: 'Keys', pucks: [lost.id] }))).body;
  const hello = { announceId: crypto.randomUUID(), code: '1234', device: { ...device, board: 'sim' } };
  await call('POST', '/api/device/v1/announce', hello);
  const waiting = (await call('GET', '/api/announcements')).body.at(-1);
  const nobody = await call('POST', '/api/pucks', { announcement: waiting.id, name: 'Hall', replaces: 'nobody' });
  assert.equal(nobody.status, 404);
  const added = await call('POST', '/api/pucks', { announcement: waiting.id, name: 'Hall', replaces: lost.id });
  assert.equal(added.body.id, lost.id);
  const { token } = (await call('POST', '/api/device/v1/announce', hello)).body;
  const sync = { device: { firmware: '0.1.0' }, configRevision: 0, habitons: [] };
  const { config } = (await call('POST', '/api/device/v1/sync', sync, token)).body;
  assert.ok(config.habits.some((h: Habit) => h.id === habitId));
  assert.equal((await call('POST', '/api/device/v1/sync', sync, lost.token)).status, 401, 'the old one is out');
});

test('the whole setup leaves as a file and comes back', async () => {
  const r = await fetch(`${url}/api/setup.json?log`);
  assert.match(r.headers.get('content-disposition') ?? '', /habitpuck-2027-01-\d\d\.json/);
  const file = await r.json();
  matches('SetupFile', file);
  assert.ok(file.habitons.length > 0);
  assert.equal((await call('GET', '/api/setup.json')).body.habitons.length, 0, 'the log only if asked for');
  const before = await state();
  assert.equal((await call('POST', '/api/setup', file)).status, 200);
  const { settings: _, ...same } = await state();
  const { settings: __, ...was } = before;
  assert.deepEqual(same, was);
  assert.equal((await call('POST', '/api/setup', { ...file, version: 3 })).body.error, 'setup');
  const [one] = file.habitons;
  assert.equal((await call('POST', '/api/setup', { ...file, habitons: [{ ...one, day: '2020-01-01' }] })).body.error, 'setup');
  assert.equal((await call('POST', '/api/setup', { ...file, habits: 7 })).body.error, 'setup');
});

test('the log of a period', async () => {
  const [{ day }] = await log();
  const some = await log(`?from=${day}&to=${day}`);
  assert.ok(some.length > 0 && some.every((x) => x.day === day));
  assert.deepEqual(await log('?to=2020-01-01'), []);
  for (const table of ['habits', 'progress'])
    assert.ok((await call('GET', `/api/data/v1/${table}.json`)).body.length > 0 && (await call('GET', `/api/data/v1/${table}.csv`)).body);
  assert.deepEqual((await call('GET', '/api/data/v1/progress.json?to=2020-01-01')).body, []);
});

test('bad input is refused with a code', async () => {
  const code = async (x: Partial<HabitInput>) => {
    const r = await call('POST', '/api/habits', habit(x));
    assert.equal(r.status, 422);
    return r.body.error;
  };
  assert.equal(await code({ name: ' ' }), 'name');
  assert.equal(await code({ target: 0 }), 'target');
  assert.equal(await code({ mode: 'count', unit: 'x'.repeat(21) }), 'unit');
  assert.equal(await code({ mode: 'interval' }), 'interval');
  const reminder = { times: ['17:00'], text: null, signals: [] };
  assert.equal(await code({ reminder: { ...reminder, times: ['25:00'] } }), 'time');
  assert.equal(await code({ reminder: { ...reminder, text: 'x'.repeat(61) } }), 'words');
  assert.equal(await code({ pucks: [] }), 'pucks');
  assert.equal(await code({ pucks: ['nobody'] }), 'pucks');
  assert.equal((await call('PUT', '/api/settings', { timezone: 'Moon/Crater' })).body.error, 'timezone');
  assert.equal((await call('PUT', '/api/settings', { timezone: 'UTC', language: '../en' })).body.error, 'language');
  assert.equal((await call('PUT', '/api/habits/does-not-exist', habit())).status, 404);
  assert.equal((await call('PUT', '/api/habits/order', {})).status, 400);
  assert.equal((await call('POST', '/api/device/v1/announce', { announceId: 'x', code: '1', device })).status, 400);
  const { token } = await newPuck();
  assert.equal((await call('POST', '/api/device/v1/sync', { habitons: 7 }, token)).status, 400);
});

test('the web server itself', async () => {
  assert.match((await call('GET', '/')).body, /HabitPuck/);
  assert.equal((await call('GET', '/healthz')).body, 'ok\n');
  assert.equal((await call('GET', '/nothing.js')).status, 404);
  assert.equal((await call('GET', '/api/nothing')).status, 404);
  assert.equal((await call('GET', '/api/%zz')).status, 400);
  assert.equal((await call('GET', '/..%2f..%2fpackage.json')).status, 404, 'stays inside its folder');
  const send = (type: string, body: string) => fetch(`${url}/api/habits`, { method: 'POST', headers: { 'content-type': type }, body });
  assert.equal((await send('text/plain', '{}')).status, 415, 'a form on another site cannot write here');
  assert.equal((await send('application/json', '{')).status, 400);
  assert.equal((await send('application/json', `"${'x'.repeat(1_000_001)}"`)).status, 413);
});

test('the state tells how much of a habit each one is, a puck does not get to know', async () => {
  const { id } = (await call('POST', '/api/habits', habit({ name: 'Level', target: null, mode: 'check' }))).body;
  const other = (await call('POST', '/api/habits', habit({ name: 'No goal', goal: null, target: null, mode: 'check' }))).body.id;
  const s = await state();
  await hand(
    habiton(
      s.habits.find((h: Habit) => h.id === id),
      s.today,
    ),
  );
  const { levels, progress } = (await call('GET', '/api/state')).body;
  assert.deepEqual([levels[id].percent, levels[other].percent], [3, 0], 'one of thirty days');
  assert.ok(progress.every((p: object) => !('level' in p)));
});

test('the first setup, and a mode with data of its own without a restart', async () => {
  const before = await state();
  assert.deepEqual([before.server.fresh, before.server.mode], [true, 'production']);
  await call('PUT', '/api/settings', { language: 'de', timezone: 'Europe/Berlin' });
  await call('POST', '/api/habits', habit({ name: 'Real' }));

  const wrong = await call('PUT', '/api/server', { HP_URL: 'no where' });
  assert.deepEqual([wrong.status, wrong.body.error], [422, 'HP_URL']);
  assert.equal((await state()).server.fresh, true, 'nothing was saved');

  const same = await call('PUT', '/api/server', { HP_URL: 'https://habitpuck.example.org', HP_VIRTUAL_PUCKS: 'false' });
  assert.deepEqual([same.body.fresh, same.body.url], [false, 'https://habitpuck.example.org']);
  assert.ok((await state()).habits.length > 0, 'the same data');
  const hello = { announceId: crypto.randomUUID(), code: '1234', device: { ...device, board: 'sim' } };
  assert.equal((await call('POST', '/api/device/v1/announce', hello)).status, 403, 'only real pucks');

  await call('PUT', '/api/server', { HP_MODE: 'demo' });
  const after = await state();
  assert.deepEqual([after.server.mode, after.habits.length, after.settings.language], ['demo', 0, 'de']);
  const lent = await call('POST', '/api/device/v1/announce', hello);
  assert.equal(lent.body.status, 'waiting', 'virtual pucks are always welcome here');
});
