// The borders between the modules, see "Modules" in docs/planning/architecture.md.
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { test } from 'node:test';
import { ROOT, read } from './helpers.ts';

const sources = (folder: string) =>
  readdirSync(new URL(`web/${folder}/`, ROOT), { recursive: true })
    .map((name) => `${folder}/${name}`)
    .filter((path) => /\.tsx?$/.test(path));
const importsOf = (path: string) =>
  [...read(`web/${path}`).matchAll(/from '([^']+)'/g)].map(([, to]) =>
    to.startsWith('.') ? new URL(to, `file:///${path}`).pathname.slice(1) : to,
  );
const crossing = (folder: string, allowed: RegExp) =>
  sources(folder).flatMap((path) =>
    importsOf(path)
      .filter((to) => !allowed.test(to))
      .map((to) => `${path} uses ${to}`),
  );

test('shared rules need neither server nor browser', () => {
  assert.deepEqual(crossing('shared', /^shared\//), []);
});

test('the web app knows nothing of the server, and the server nothing of the web app', () => {
  assert.deepEqual(crossing('ui/src', /^(shared|ui)\/|^preact/), []);
  assert.deepEqual(crossing('server', /^(shared|server)\/|^node:/), []);
});

test('every table has one module that reads and writes it', () => {
  const owner: Record<string, string> = {
    users: 'settings.ts',
    habits: 'habits.ts',
    goals: 'habits.ts',
    sessions: 'log.ts',
    devices: 'pucks.ts',
  };
  const foreign = sources('server')
    .filter((path) => !path.endsWith('migrations.ts'))
    .flatMap((path) =>
      [...read(`web/${path}`).matchAll(/\b(?:FROM|INTO|UPDATE|JOIN) (\w+)/g)]
        .filter(([, table]) => owner[table] && !path.endsWith(`/${owner[table]}`))
        .map(([, table]) => `${path} touches ${table}`),
    );
  assert.deepEqual(foreign, []);
});
