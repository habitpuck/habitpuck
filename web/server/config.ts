// Settings of the server: environment variable first, then habitpuck.ini in the data folder, then the default.
// The file is written when somebody saves the settings in the web app, for the first time during the first setup.
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseEnv } from 'node:util';
import { addressOf } from '../shared/address.ts';
import type { ServerInfo, ServerMode } from '../shared/types.ts';
import { Invalid } from './validate.ts';

const DEFAULTS = { HP_MODE: 'production', HP_URL: '', HP_SINGLEUSER: 'true', HP_VIRTUAL_PUCKS: 'true', HP_PORT: '8080' };
type Name = keyof typeof DEFAULTS;
type Values = Partial<Record<Name, string>>;
export const SETTINGS = Object.keys(DEFAULTS) as Name[];

const TEMPLATE = `# Settings of HabitPuck. You can change them here or in the web app, under "Settings".
# Changes made here apply after a restart.
#
# Every name is also the name of an environment variable. If both are set, the variable wins.
# A line that starts with # does not count, then the default applies.

# production   your habits, kept for good
# demo         a test puck and a made-up year, to look around
# development  empty after every start, with controls for testing
# Each mode has a database of its own.
# HP_MODE=production

# Where pucks find HabitPuck, e.g. https://habitpuck.example.org or http://192.168.178.20:8080
# If it is empty, they get the address that you have open while you set them up.
# HP_URL=

# true: one person, no login. There is no other way yet, so keep HabitPuck in a network you trust.
# HP_SINGLEUSER=true

# true: pucks that live in a browser may be added. false: only real ones.
# In demo and development it is always true.
# HP_VIRTUAL_PUCKS=true

# Applies from the next start on. With Docker, use HP_DOCKER_PORT in .env instead.
# HP_PORT=8080
`;

/** A setting has a value that makes no sense. The web app gets its name, whoever reads the log the reason. */
export class ConfigError extends Invalid {
  reason: string;
  constructor(name: Name, reason: string) {
    super(name);
    this.reason = reason;
  }
}

export interface Config {
  dataDir: string;
  /** Nobody has saved the settings yet, so the web app starts with them. */
  fresh: boolean;
  /** What the environment says, and what the file says. */
  fixed: Values;
  file: Values;
  mode: ServerMode;
  url: string | null;
  virtualPucks: boolean;
  port: number;
}

const MODES: readonly string[] = ['production', 'demo', 'development'] satisfies ServerMode[];
const pathOf = (dataDir: string) => join(dataDir, 'habitpuck.ini');
/** An empty value counts as not set, so compose.yaml can hand on all of them. */
const known = (from: NodeJS.Dict<string>): Values =>
  Object.fromEntries(SETTINGS.map((name) => [name, from[name]?.trim()]).filter(([, value]) => value));

/** Better not to start than to guess. */
function checked({ dataDir, fresh, fixed, file }: Pick<Config, 'dataDir' | 'fresh' | 'fixed' | 'file'>): Config {
  const text = (name: Name) => fixed[name] ?? file[name] ?? DEFAULTS[name];
  const isTrue = (name: Name) => {
    const value = text(name).toLowerCase();
    if (value !== 'true' && value !== 'false') throw new ConfigError(name, `${name} has to be true or false, not "${text(name)}".`);
    return value === 'true';
  };
  const mode = text('HP_MODE') as ServerMode;
  if (!MODES.includes(mode)) throw new ConfigError('HP_MODE', `HP_MODE has to be one of ${MODES.join(', ')}, not "${mode}".`);
  const port = Number(text('HP_PORT'));
  if (!Number.isInteger(port) || port < 1 || port > 65535)
    throw new ConfigError('HP_PORT', `HP_PORT has to be a number from 1 to 65535, not "${text('HP_PORT')}".`);
  if (!isTrue('HP_SINGLEUSER')) throw new ConfigError('HP_SINGLEUSER', 'Several users are not possible yet. Set HP_SINGLEUSER to true.');
  const virtualPucks = isTrue('HP_VIRTUAL_PUCKS') || mode !== 'production';
  return { dataDir, fresh, fixed, file, mode, port, url: urlOf(text('HP_URL')), virtualPucks };
}

function urlOf(text: string): string | null {
  if (!text) return null;
  const url = addressOf(text);
  if (!url) throw new ConfigError('HP_URL', `HP_URL has to be an address like https://habitpuck.example.org, not "${text}".`);
  return url;
}

export function loadConfig(env: NodeJS.ProcessEnv, warn: (text: string) => void): Config {
  const dataDir = resolve(env.HP_DATA_DIR || 'data');
  mkdirSync(dataDir, { recursive: true });
  const fresh = !existsSync(pathOf(dataDir));
  const file = fresh ? {} : parseEnv(readFileSync(pathOf(dataDir), 'utf8'));
  for (const name of Object.keys(file))
    if (!(name in DEFAULTS)) warn(`There is no setting called ${name}, but it is in ${pathOf(dataDir)}.`);
  return checked({ dataDir, fresh, fixed: known(env), file: known(file) });
}

/** With other values for some of the settings. Whatever the environment says stays as it is. Nothing is written yet. */
export function changeConfig(config: Config, input: unknown): Config {
  const wanted = { ...(input as Record<string, unknown> | null) };
  const file = { ...config.file };
  const free = SETTINGS.filter((name) => name in wanted && !(name in config.fixed));
  for (const name of free) file[name] = String(wanted[name]).trim();
  const next = checked({ ...config, file, fresh: false });
  if (free.includes('HP_URL')) file.HP_URL = next.url ?? '';
  return next;
}

/** Changes the lines that are there, so comments and everything else in the file survive. */
export function saveConfig({ dataDir, file }: Config) {
  const path = pathOf(dataDir);
  let text = existsSync(path) ? readFileSync(path, 'utf8') : TEMPLATE;
  for (const [name, value] of Object.entries(file)) {
    const line = `${name}=${value}`;
    const places = [new RegExp(`^[ \\t]*${name}[ \\t]*=.*$`, 'gm'), new RegExp(`^# ${name}=.*$`, 'm')];
    const place = places.find((p) => text.search(p) >= 0);
    text = place ? text.replace(place, () => line) : `${text.trimEnd()}\n${line}\n`;
  }
  writeFileSync(path, text);
}

/** What the web app shows of it. */
export function serverInfo({ fresh, fixed, file, mode, url, virtualPucks }: Config): ServerInfo {
  const settings = SETTINGS.map((name) => ({ name, value: fixed[name] ?? file[name] ?? DEFAULTS[name], fixed: name in fixed }));
  return { mode, url, virtualPucks, fresh, settings };
}

/** Each mode has a database of its own, so what development deletes on every start is never anyone's log. */
export function databaseFor(dataDir: string, mode: ServerMode): string {
  const path = join(dataDir, mode === 'production' ? 'habitpuck.db' : `habitpuck-${mode}.db`);
  if (mode === 'development') for (const part of ['', '-wal', '-shm']) rmSync(path + part, { force: true });
  return path;
}
