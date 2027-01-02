// Shared by the tests: a clock to set, short ways to make habits and sets, and the contract as a schema.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Ajv2020 } from 'ajv/dist/2020.js';
import formats from 'ajv-formats';
import { parse } from 'yaml';
import { Store, USER } from '../server/store.ts';
import { localIso } from '../shared/calendar.ts';
import type { Habit, HabitInput, ProgressItem, RawHabiton } from '../shared/types.ts';

export const ROOT = new URL('../../', import.meta.url);
export const read = (path: string) => readFileSync(new URL(path, ROOT), 'utf8');
export const example = (name: string) => JSON.parse(read(`contract/examples/${name}.json`));

const ajv = new Ajv2020({ strict: false });
formats.default(ajv);
export const contract = parse(read('contract/openapi.yaml'));
ajv.addSchema(contract, 'api');
/** What leaves HabitPuck, and not what its parts tell each other. */
export const dataContract = parse(read('contract/data.yaml'));
ajv.addSchema(dataContract, 'data');
const shapeOf = (name: string) => ajv.getSchema(name in dataContract.$defs ? `data#/$defs/${name}` : `api#/components/schemas/${name}`);
/** Fails with a reason if the data does not have the shape that the contract promises. */
export function matches(schema: string, data: unknown) {
  const validate = shapeOf(schema);
  assert.ok(validate, `the contract has no ${schema}`);
  assert.ok(validate(data), `${schema}: ${ajv.errorsText(validate.errors)}`);
}
export function refuses(schema: string, data: unknown) {
  assert.equal(shapeOf(schema)?.(data), false, `${schema} should refuse ${JSON.stringify(data)}`);
}

export { USER };
export const clock = {
  now: new Date('2027-01-20T06:30:00Z'), // a Wednesday
  set(day: string, time = '09:00') {
    clock.now = new Date(`${day}T${time}:00Z`);
  },
};
export const freshStore = () => new Store(':memory:', 'Europe/Berlin', () => clock.now);

export const habit = (x: Partial<HabitInput> = {}): HabitInput => ({
  name: 'Breathe',
  kind: 'mindful',
  goal: { times: 1, period: 'day' },
  trigger: null,
  reminder: null,
  mode: 'countdown',
  target: 60,
  unit: null,
  interval: null,
  sets: 1,
  endSignals: ['sound', 'vibration'],
  stopOnMotion: false,
  attempts: false,
  pucks: null,
  ...x,
});

let made = 0;
export const newId = () => `00000000-0000-4000-8000-${String(++made).padStart(12, '0')}`;
/** What a puck would hand in at eight in the morning: 60 of 60 seconds, 10 of 10 push-ups, or just a tap. */
export function habiton(h: Habit, day: string, value = 60, target: number | null = 60): RawHabiton {
  const at = `${day}T08:00:00+01:00`;
  const none = { startedAt: null, duration: null, count: null, unit: null, onTarget: null };
  const reached = { onTarget: target === null ? null : value >= target };
  const counted = { ...reached, count: value, unit: h.unit ?? 'times' };
  const timed = { ...reached, duration: value, startedAt: localIso(new Date(Date.parse(at) - value * 1000), 'Europe/Berlin') };
  const what = h.mode === 'check' || h.mode === 'motion' ? {} : h.mode === 'count' ? counted : timed;
  return { id: newId(), habitId: h.id, trackMode: h.mode, endedAt: at, loggedAt: at, status: 'finished', ...none, ...what };
}
/** Done, and handed in by nobody but the browser. */
export function done(s: Store, habitId: string, day: string, value?: number, target?: number | null) {
  const h = s.habits.all(USER, true).find((x) => x.id === habitId);
  assert.ok(h);
  return s.log.add(USER, null, habiton(h, day, value, target));
}
export function progress(s: Store, id: string): ProgressItem {
  const found = s.log.progress(USER).find((p) => p.id === id);
  assert.ok(found, `no progress for ${id}`);
  return found;
}
