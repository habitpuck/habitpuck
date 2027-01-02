// Virtual pucks keep apart what they store, and leave nothing behind.
import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { forget, freeSlot, liveIn, memory, puckIn, setPuckIn, slotsFor, unsentIn } from '../ui/src/pucks/virtual.ts';

const stored = new Map<string, string>();
let blocked = false;
const storage = {
  getItem: (k: string) => {
    if (blocked) throw new Error('blocked');
    return stored.get(k) ?? null;
  },
  setItem: (k: string, v: string) => {
    if (blocked) throw new Error('blocked');
    stored.set(k, v);
  },
  removeItem: (k: string) => {
    if (blocked) throw new Error('blocked');
    stored.delete(k);
  },
};
Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true });
beforeEach(() => {
  stored.clear();
  blocked = false;
});

test('each one has a memory of its own', () => {
  memory(0).save('zero');
  memory(1).save('one');
  setPuckIn(1, 'p1');
  assert.deepEqual([memory(0).load(), memory(1).load(), puckIn(0), puckIn(1)], ['zero', 'one', null, 'p1']);
  forget(1);
  assert.deepEqual([memory(0).load(), memory(1).load(), puckIn(1)], ['zero', null, null]);
});

test('after a visit: known pucks come back, all others are cleared away', () => {
  setPuckIn(0, 'p-removed');
  setPuckIn(2, 'p-known');
  memory(2).save('state');
  memory(3).save('never added');
  assert.deepEqual(slotsFor(['p-known']), { slots: [2], waiting: [] });
  assert.deepEqual([...stored.keys()], ['habitpuck-virtual-id-2', 'habitpuck-virtual-2']);
});

test('a puck with something to hand in is not cleared away, it waits to be added again', () => {
  setPuckIn(0, 'p-removed');
  memory(0).save('{"habitons":[{"id":"a"}],"open":[{"id":"b"}],"asked":[{"id":"c"}]}');
  setPuckIn(1, 'p-removed-too');
  memory(1).save('{"habitons":[],"open":[],"asked":[]}');
  setPuckIn(2, 'p-from-0.1.1');
  memory(2).save('{"queue":[{"id":"d"}],"unanswered":[]}');
  assert.deepEqual(slotsFor([]), { slots: [0, 2], waiting: [0, 2] });
  assert.deepEqual([puckIn(0), unsentIn(0), memory(1).load(), unsentIn(2)], [null, 3, null, 1]);
});

test('there is room for six', () => {
  assert.equal(freeSlot([0, 2]), 1);
  assert.equal(freeSlot([0, 1, 2, 3, 4, 5]), undefined);
});

test('works without browser storage, as long as the page is open', () => {
  blocked = true;
  memory(0).save('state');
  assert.equal(memory(0).load(), 'state');
  forget(0);
  assert.equal(memory(0).load(), null);
});

test('each mode of the server has pucks of its own, so the demo does not clear away the real ones', () => {
  setPuckIn(0, 'p-real');
  liveIn('demo');
  assert.deepEqual(slotsFor(['test-puck']).slots, []);
  setPuckIn(0, 'test-puck');
  liveIn('production');
  assert.deepEqual([slotsFor(['p-real']).slots, puckIn(0)], [[0], 'p-real']);
});
