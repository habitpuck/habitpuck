// The shapes of the contract, as far as server and web app need them. See contract/openapi.yaml.
import type { Period } from './calendar.ts';

export interface Settings {
  language: string;
  timezone: string;
}

/** What the server is for: real habits, looking around, or working on HabitPuck itself. */
export type ServerMode = 'production' | 'demo' | 'development';
/** What the web app has to know about the settings of the server. */
export interface ServerInfo {
  mode: ServerMode;
  /** Where pucks find this server. Null if nobody has said so, then the browser knows. */
  url: string | null;
  /** Whether pucks may be added that only exist in a browser. */
  virtualPucks: boolean;
  /** Nobody has gone through the first setup yet. */
  fresh: boolean;
  settings: ServerSetting[];
}
export interface ServerSetting {
  name: 'HP_MODE' | 'HP_URL' | 'HP_SINGLEUSER' | 'HP_VIRTUAL_PUCKS' | 'HP_PORT';
  value: string;
  /** Set by an environment variable, so it can only be looked at. */
  fixed: boolean;
}

export type Signal = 'sound' | 'vibration';
export interface Goal {
  times: number;
  period: Period;
  days?: number[];
  /** Due again this many days after the last completion. */
  every?: number;
  /** The other way round: how often it may happen. Makes it a habit to avoid. */
  atMost?: true;
}
/** Something that happens anyway and starts the habit. */
export interface Trigger {
  type: 'whenever' | 'after' | 'before';
  text: string;
  habitId?: string;
}
export interface Reminder {
  times: string[];
  /** In the words of the user, null for the name of the habit. */
  text: string | null;
  signals: Signal[];
}

export type StepType = 'work' | 'rest' | 'in' | 'hold' | 'out';
export interface Step {
  type: StepType;
  name: string | null;
  /** In the unit of the plan. */
  length: number;
}
export interface IntervalPlan {
  unit: 'seconds' | 'minutes' | 'counts';
  rounds: number;
  steps: Step[];
}

/** Three parts: what is tracked, what the target is, and how the puck reminds. Only the first one is needed. */
export interface HabitInput {
  name: string;
  kind: string;
  mode: string;
  /** What is being counted. Only with count. */
  unit: string | null;
  interval: IntervalPlan | null;
  endSignals: Signal[];
  /** Being moved ends the time. */
  stopOnMotion: boolean;

  /** Null if it is only tracked. */
  goal: Goal | null;
  target: number | null;
  sets: number;
  trigger: Trigger | null;
  /** Show attempts next to the habit level. */
  attempts: boolean;

  reminder: Reminder | null;

  /** Ids of the pucks that show it, null for every puck. Not part of the contract, pucks only get what is theirs. */
  pucks: string[] | null;
}
export interface Habit extends HabitInput {
  id: string;
  /** The day it was made. */
  created: string;
  archived?: boolean;
  /** The day it went to the archive. */
  archivedOn?: string;
}

/** One execution of a habit, as a puck hands it in. What the fields mean is in contract/data.md. */
export interface RawHabiton {
  id: string;
  habitId: string;
  trackMode: string;
  startedAt: string | null;
  endedAt: string | null;
  loggedAt: string;
  duration: number | null;
  count: number | null;
  unit: string | null;
  onTarget: boolean | null;
  status: 'finished' | 'canceled';
}
/** As it is kept. */
export interface Habiton extends RawHabiton {
  day: string;
  source: 'puck' | 'web';
  /** Its id, null if it was not a puck. */
  puck: string | null;
  changedAt: string | null;
}
/** What a habit is about, in every row that leaves HabitPuck. */
interface About {
  habitId: string;
  habit: string;
  domain: string;
  kind: string;
  aim: 'track' | 'build' | 'break';
}
/** As it leaves HabitPuck: with what the habit is today, and the name of the puck. */
export type HabitonRow = Habiton & About;
export interface HabitRow extends About {
  trackMode: string;
  unit: string | null;
  goal: number | null;
  period: Period | null;
  days: string | null;
  every: number | null;
  since: string;
  until: string | null;
}
export interface ProgressRow extends About {
  period: Period;
  start: string;
  done: number;
  attempts: number;
  goal: number | null;
  onTarget: boolean | null;
  duration: number | null;
  count: number | null;
  unit: string | null;
}
export interface ProgressItem {
  id: string;
  date: string;
  periodStart: string;
  completions: number;
  lastCompleted: string | null;
}
export interface Capabilities {
  sound: boolean;
  vibration: boolean;
  light: boolean;
  touch: boolean;
  buttons: boolean;
  motion: boolean;
  battery: boolean;
  clock: boolean;
  display: number;
}
export interface DeviceInfo {
  board: string;
  firmware: string;
  batteryPercent?: number | null;
  capabilities: Capabilities;
}
/** What may have changed since the last sync. */
export interface DeviceStatus {
  firmware: string;
  batteryPercent?: number | null;
  /** Only after an update. */
  capabilities?: Capabilities;
}
export interface Puck {
  id: string;
  name: string;
  board: string;
  firmware: string;
  battery: number | null;
  lastSync: string | null;
  capabilities: Capabilities;
  /** False after an import, until a device takes its place. */
  linked: boolean;
}
export interface HabitFile {
  habits: HabitInput[];
  /** Names of those that this version cannot do. */
  skipped: string[];
  /** Names of those whose kind this version does not know. They are "other" now. */
  changed: string[];
}
/** Everything that somebody has set up. Without tokens, so pucks have to be connected again. */
export interface SetupFile {
  settings: Settings;
  pucks: Pick<Puck, 'id' | 'name' | 'board' | 'capabilities'>[];
  habits: Habit[];
  /** Empty if the log stays at home. */
  habitons: Habiton[];
}
export interface Announcement {
  announceId: string;
  code: string;
  device: DeviceInfo;
}
export interface SyncRequest {
  device: DeviceStatus;
  configRevision: number;
  habitons: RawHabiton[];
}
