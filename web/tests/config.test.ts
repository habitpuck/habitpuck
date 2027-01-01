// Settings: where they come from, what is refused, and that development deletes nobody's data.
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { ConfigError, changeConfig, databaseFor, loadConfig, saveConfig, serverInfo } from '../server/config.ts';
import { addressOf } from '../shared/address.ts';
import { read } from './helpers.ts';

const folder = () => mkdtempSync(join(tmpdir(), 'habitpuck-config-'));
/** A start with these environment variables and this habitpuck.ini. */
function start(env: Record<string, string> = {}, ini?: string) {
  const HP_DATA_DIR = folder();
  if (ini !== undefined) writeFileSync(join(HP_DATA_DIR, 'habitpuck.ini'), ini);
  const warnings: string[] = [];
  const loaded = loadConfig({ HP_DATA_DIR, ...env }, (w) => warnings.push(w));
  const { port, mode, url, virtualPucks } = loaded;
  return {
    loaded,
    config: { port, mode, url, virtualPucks },
    warnings,
    ini: () => readFileSync(join(HP_DATA_DIR, 'habitpuck.ini'), 'utf8'),
  };
}
const DEFAULT = { port: 8080, mode: 'production', url: null, virtualPucks: true };

test('the file is written when somebody saves the settings, not before', () => {
  const first = start();
  assert.equal(first.loaded.fresh, true);
  assert.throws(first.ini, 'no file yet');

  saveConfig(changeConfig(first.loaded, { HP_MODE: 'demo', HP_URL: ' 192.168.178.20:8080 ', HP_OTHER: 'ignored' }));
  const again = loadConfig({ HP_DATA_DIR: first.loaded.dataDir }, assert.fail);
  assert.deepEqual([again.fresh, again.mode, again.url], [false, 'demo', 'http://192.168.178.20:8080']);
  assert.match(first.ini(), /^HP_MODE=demo$/m);
  assert.match(first.ini(), /^# HP_PORT=8080$/m, 'what nobody has chosen stays a comment');
  assert.doesNotMatch(first.ini(), /OTHER/);
});

test('saving changes the lines of the settings and leaves the rest of the file alone', () => {
  const { loaded, ini } = start({ HP_PORT: '9000' }, '; mine\nHP_MODE = production # for now\nHP_PORT=7000\n');
  const next = changeConfig(loaded, { HP_MODE: 'demo', HP_URL: 'https://habitpuck.example.org/', HP_PORT: '1' });
  saveConfig(next);
  assert.equal(ini(), '; mine\nHP_MODE=demo\nHP_PORT=7000\nHP_URL=https://habitpuck.example.org\n');
  assert.equal(next.port, 9000, 'the environment cannot be overruled');
  const shown = serverInfo(next).settings;
  assert.deepEqual(
    shown.find((x) => x.name === 'HP_PORT'),
    { name: 'HP_PORT', value: '9000', fixed: true },
  );
  assert.deepEqual(
    shown.find((x) => x.name === 'HP_MODE'),
    { name: 'HP_MODE', value: 'demo', fixed: false },
  );
});

test('a variable wins over the file, the file over the default, and empty means not set', () => {
  assert.deepEqual(start().config, DEFAULT);
  const ini = 'HP_MODE=demo\nHP_URL=https://habitpuck.example.org/ # with a comment\nHP_PORT=\n';
  assert.deepEqual(start({}, ini).config, { ...DEFAULT, mode: 'demo', url: 'https://habitpuck.example.org' });
  assert.equal(start({ HP_MODE: 'production' }, ini).config.mode, 'production');
  assert.equal(start({ HP_MODE: '' }, ini).config.mode, 'demo', 'compose.yaml hands on empty variables');
});

test('an address is understood the way people type it', () => {
  const typed = {
    'habitpuck.example.org': 'http://habitpuck.example.org',
    'nas:8080': 'http://nas:8080',
    'localhost:8080': 'http://localhost:8080',
    ' 192.168.178.20 ': 'http://192.168.178.20',
    '//nas/': 'http://nas',
    'HTTPS://Habitpuck.example.org/#settings': 'https://habitpuck.example.org',
  };
  for (const [text, address] of Object.entries(typed)) assert.equal(addressOf(text), address, text);
  for (const text of ['my computer', 'ftp://nas', 'nas:port', '']) assert.equal(addressOf(text), null, text);
  const open = 'https://habitpuck.example.org/#settings';
  assert.equal(addressOf('habitpuck.example.org', open), 'https://habitpuck.example.org', 'the one that is open works for sure');
  assert.equal(addressOf('nas', open), 'http://nas');
});

test('virtual pucks can be switched off, but not where everything is virtual', () => {
  const off = (HP_MODE: string) => start({ HP_MODE, HP_VIRTUAL_PUCKS: 'false' }).config.virtualPucks;
  assert.deepEqual(['production', 'demo', 'development'].map(off), [false, true, true]);
});

test('what makes no sense is refused, and a typo is pointed out', () => {
  const refused: Record<string, RegExp> = {
    'HP_MODE=dev': /HP_MODE has to be one of production, demo, development, not "dev"/,
    'HP_PORT=web': /HP_PORT/,
    'HP_PORT=70000': /HP_PORT/,
    'HP_URL=ftp://habitpuck.example.org': /HP_URL/,
    'HP_URL=my computer': /HP_URL/,
    'HP_VIRTUAL_PUCKS=maybe': /HP_VIRTUAL_PUCKS has to be true or false/,
    'HP_SINGLEUSER=false': /Several users are not possible yet/,
  };
  for (const [ini, reason] of Object.entries(refused))
    assert.throws(
      () => start({}, ini),
      (e) => e instanceof ConfigError && ini.startsWith(`${e.message}=`) && reason.test(e.reason),
      ini,
    );
  assert.match(start({}, 'HP_MOD=demo').warnings.join(), /^There is no setting called HP_MOD, /);
});

test('development starts empty every time, and touches nothing else', () => {
  const dataDir = folder();
  const others = ['habitpuck.db', 'habitpuck-demo.db', 'habitpuck-dev.db', 'habitpuck.ini'];
  const own = ['habitpuck-development.db', 'habitpuck-development.db-wal', 'habitpuck-development.db-shm'];
  for (const name of [...others, ...own]) writeFileSync(join(dataDir, name), '');
  const left = () => [...others, ...own].filter((name) => existsSync(join(dataDir, name)));
  assert.equal(databaseFor(dataDir, 'production'), join(dataDir, 'habitpuck.db'));
  assert.equal(databaseFor(dataDir, 'demo'), join(dataDir, 'habitpuck-demo.db'));
  assert.deepEqual(left(), [...others, ...own]);
  assert.equal(databaseFor(dataDir, 'development'), join(dataDir, 'habitpuck-development.db'));
  assert.deepEqual(left(), others);
});

test('.env.example and habitpuck.ini name the same defaults, and compose.yaml hands on what the container may know', () => {
  const { loaded, ini } = start();
  saveConfig(loaded);
  const sample = read('.env.example');
  for (const { name, value } of serverInfo(loaded).settings) {
    assert.ok(ini().includes(`\n# ${name}=${value}\n`), `${name}=${value} in habitpuck.ini`);
    if (name === 'HP_PORT') continue;
    assert.ok(sample.includes(`\n# ${name}=${value}\n`), `${name}=${value} in .env.example`);
    assert.ok(read('compose.yaml').includes(`      ${name}: \${${name}:-}\n`), `${name} in compose.yaml`);
  }
});
