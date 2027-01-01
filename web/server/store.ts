// Everything that is kept, one module each. Every module has its own tables and leaves those of the others alone.
import { Database } from './database.ts';
import { Habits } from './habits.ts';
import { Log } from './log.ts';
import { Pucks } from './pucks.ts';
import { Settings } from './settings.ts';

export const USER = 'u1'; // until there is a login, everything belongs to the one user

export class Store {
  database: Database;
  settings: Settings;
  habits: Habits;
  log: Log;
  pucks: Pucks;

  constructor(path: string, timezone = Intl.DateTimeFormat().resolvedOptions().timeZone, now = () => new Date()) {
    this.database = new Database(path, now);
    this.settings = new Settings(this.database);
    this.habits = new Habits(this.database, this.settings);
    this.log = new Log(this.database, this.settings, this.habits);
    this.pucks = new Pucks(this.database, this.settings, this.habits, this.log);
    this.settings.welcome(USER, timezone);
  }
  close() {
    this.database.sql.close();
  }
}
