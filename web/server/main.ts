import { join } from 'node:path';
import type { ServerMode } from '../shared/types.ts';
import { createApp } from './app.ts';
import { type Config, ConfigError, databaseFor, loadConfig } from './config.ts';
import { fillDemo } from './demo.ts';
import { Store, USER } from './store.ts';

function settings(): Config {
  try {
    return loadConfig(process.env, console.error);
  } catch (e) {
    if (!(e instanceof ConfigError)) throw e;
    console.error(e.reason);
    process.exit(1);
  }
}

const config = settings();
const open = (mode: ServerMode) => {
  const store = new Store(databaseFor(config.dataDir, mode));
  if (mode === 'demo') fillDemo(store, USER);
  return store;
};
const server = createApp(config, open, join(import.meta.dirname, '../dist'));
server.listen(config.port, () => {
  console.log(`HabitPuck on port ${config.port}, ${config.mode} mode. Settings and data are in ${config.dataDir}`);
  if (config.fresh) console.log('Open it in a browser for the first setup.');
});
for (const s of ['SIGTERM', 'SIGINT'] as const)
  process.on(s, () => {
    server.close(() => process.exit(0));
    server.closeAllConnections();
  });
