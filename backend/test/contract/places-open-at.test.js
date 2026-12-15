import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createApp } from '../../src/app.js';
import { createFixtureCatalogue } from '../fixtures/places.js';

// One synthetic place: Monday has a lunch break, Sunday runs past midnight.
function place() {
  const [record] = createFixtureCatalogue();
  record.openingHours.forEach((day) => {
    day.intervals = [];
  });
  record.openingHours[0].intervals = [
    { startMinute: 450, endMinute: 690 },
    { startMinute: 810, endMinute: 1020 },
  ];
  record.openingHours[6].intervals = [{ startMinute: 1020, endMinute: 1560 }];
  return record;
}

async function serve(t) {
  const record = place();
  const app = createApp({
    loadCatalogue: () => [record],
    cursorSecret: 'synthetic-http-test-secret-not-a-real-key',
    now: () => Date.parse('2026-12-09T03:00:00.000Z'),
  });
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(
    () =>
      new Promise((resolve) => {
        server.close(() => resolve());
        server.closeAllConnections();
      }),
  );
  return (query) =>
    fetch(`http://127.0.0.1:${server.address().port}/places?${query}`);
}

test('openAt matches the chosen weekday, lunch break and overnight carryover', async (t) => {
  const request = await serve(t);
  // 2026-12-07 is a Monday.
  /** @type {[string, boolean][]} */
  const cases = [
    ['2026-12-07T07:30', true],
    ['2026-12-07T11:29', true],
    ['2026-12-07T11:30', false],
    ['2026-12-07T12:00', false],
    ['2026-12-07T13:30', true],
    ['2026-12-07T01:59', true],
    ['2026-12-07T02:00', false],
    ['2026-12-08T08:00', false],
  ];
  for (const [openAt, open] of cases) {
    const response = await request(`openAt=${openAt}`);
    assert.equal(response.status, 200, openAt);
    assert.equal((await response.json()).items.length, open ? 1 : 0, openAt);
  }
});

test('openAt combines with other filters using AND', async (t) => {
  const request = await serve(t);
  const response = await request('openAt=2026-12-07T08:00&type=museum');
  assert.deepEqual((await response.json()).items, []);
});

test('openAt rejects malformed, impossible and repeated values', async (t) => {
  const request = await serve(t);
  for (const query of [
    'openAt=',
    'openAt=2026-12-07',
    'openAt=2026-02-30T08:00',
    'openAt=2026-12-07T24:00',
    'openAt=2026-12-07T08:60',
    'openAt=2026-12-07T08:00Z',
    'openAt=2026-12-07T08:00&openAt=2026-12-07T09:00',
  ]) {
    const response = await request(query);
    assert.equal(response.status, 400, query);
    const problem = await response.json();
    assert.deepEqual(
      problem.errors.map((error) => error.parameter),
      ['openAt'],
      query,
    );
  }
});
