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

  reminder: Reminder | null;

  /** Ids of the pucks that show it, null for every puck. Not part of the contract, pucks only get what is theirs. */
  pucks: string[] | null;
}
export interface Habit extends HabitInput {
  id: string;
  archived?: boolean;
}
export interface SessionInput {
  id: string;
  habitId: string;
  finishedAt: string;
  value: number;
  target: number | null;
  endedBy: string;
  /** The answer to "Did you finish?". Missing means yes. */
  finished?: boolean;
  /** What the value means. Stays as it was, even if the habit changes. */
  mode?: string;
  unit?: string | null;
}
export interface Session extends SessionInput {
  mode: string;
  unit: string | null;
  finished: boolean;
  day: string;
  /** Id of the puck, null if it was entered in the browser. */
  puck: string | null;
}
/** How the log leaves the server: with the name of the puck instead of its id. */
export interface LogEntry extends Omit<Session, 'puck'> {
  device: string | null;
}
export interface ProgressItem {
  id: string;
  date: string;
  periodStart: string;
  completions: number;
  setsToday: number;
  streak: number;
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
  /** Also those of the past, the log is read with them. */
  goals: { id: string; from: string; sets: number; goal: Goal | null }[];
  /** Empty if the log stays at home. */
  sessions: (SessionInput & { puck: string | null })[];
}
export interface Announcement {
  announceId: string;
  code: string;
  device: DeviceInfo;
}
export interface SyncRequest {
  device: DeviceStatus;
  configRevision: number;
  sessions: SessionInput[];
}
