// Putting habits in another order: what belongs where, without a page.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { moved, placeFor, within } from '../ui/src/habits/order.ts';

test('one moves, the others close the gap', () => {
  assert.deepEqual(moved(['a', 'b', 'c', 'd'], 0, 2), ['b', 'c', 'a', 'd']);
  assert.deepEqual(moved(['a', 'b', 'c', 'd'], 3, 0), ['d', 'a', 'b', 'c']);
});

test('habits of other pucks keep their place', () => {
  assert.deepEqual(within(['a', 'x', 'b', 'y', 'c'], ['c', 'a', 'b']), ['c', 'x', 'a', 'y', 'b']);
});

test('a row belongs where its middle is, also if the rows differ in height', () => {
  const rows = [
    { top: 0, height: 100 },
    { top: 100, height: 60 },
    { top: 160, height: 100 },
  ];
  assert.deepEqual(
    [-500, 0, 79, 81, 159, 161, 999].map((dy) => placeFor(rows, 0, dy)),
    [0, 0, 0, 1, 1, 2, 2],
  );
  assert.equal(placeFor(rows, 2, -81), 1);
});
