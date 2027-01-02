import type { Level } from '../../../shared/progress.ts';
import type * as shared from '../../../shared/types.ts';
import type { domains, kinds, modes } from '../../generated/library.ts';
import { type Key, locales } from '../../generated/locales.ts';
import { t } from './text.ts';

export type {
  Capabilities,
  Goal,
  IntervalPlan,
  Puck,
  Reminder,
  Signal,
  Step,
  StepType,
  Trigger,
} from '../../../shared/types.ts';
export type Domain = keyof typeof domains;
export type Kind = keyof typeof kinds;
export type Mode = (typeof modes)[number];
export type Progress = shared.ProgressItem;
export interface Habiton extends shared.HabitonRow {
  kind: Kind;
  trackMode: Mode;
}
export interface HabitInput extends Omit<shared.HabitInput, 'kind' | 'mode'> {
  kind: Kind;
  mode: Mode;
}
export interface Habit extends HabitInput {
  id: string;
  created: string;
  archived?: boolean;
  archivedOn?: string;
}
/** A puck that says hello and waits. */
export interface Hello {
  id: string;
  code: string;
  board: string;
  firmware: string;
  capabilities: shared.Capabilities;
}
export interface State {
  settings: shared.Settings;
  today: string;
  habits: Habit[];
  progress: Progress[];
  /** How much of a habit each one is, and the day of its first habiton. */
  levels: Record<string, Level & { first: string | null }>;
  pucks: shared.Puck[];
  server: shared.ServerInfo;
}

/** The server did not accept something. Its code says what, the message is for people. */
export class Refused extends Error {
  code: string;
  constructor(code: string, message: string) {
    super(message);
    this.code = code;
  }
}

export async function call<T = unknown>(method: string, path: string, data?: unknown): Promise<T> {
  const content = data === undefined ? {} : { headers: { 'content-type': 'application/json' }, body: JSON.stringify(data) };
  const r = await fetch(path, { method, ...content }).catch(() => {
    throw new Error(t('web.error.offline'));
  });
  const body = await r.json().catch(() => ({}));
  if (r.ok) return body as T;
  // The server answers with codes, the words are ours.
  const key = `web.error.${body.error}` as Key;
  throw new Refused(String(body.error), t(r.status === 422 && key in locales.en ? key : 'web.error.unknown'));
}
