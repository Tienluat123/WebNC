import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createApp } from '../../src/app.js';
import { createMockDataReader } from '../../src/data/mock.js';

test('shared PA3 data reader works through the existing public places HTTP boundary', async (t) => {
  const data = createMockDataReader();
  const app = createApp({
    loadCatalogue: () => data.listPlaces(),
    cursorSecret: 'synthetic-pa3-base-contract-key-32-bytes',
    now: () => Date.parse('2026-12-01T03:00:00.000Z'),
  });
  const server = app.listen(0, '127.0.0.1');
  t.after(
    () =>
      new Promise((resolve, reject) => {
        server.closeAllConnections();
        server.close((error) => (error ? reject(error) : resolve(undefined)));
      }),
  );
  await once(server, 'listening');
  const address = server.address();
  assert.ok(address && typeof address === 'object');
  const base = `http://127.0.0.1:${address.port}`;
  const response = await fetch(`${base}/places?limit=12`);
  assert.equal(response.status, 200);
  assert.match(response.headers.get('content-type') || '', /application\/json/);
  const body = await response.json();
  assert.equal(body.items.length, 12);
  assert.equal(body.nextCursor, null);
  const serialized = JSON.stringify(body);
  for (const field of ['userId', 'groupId', 'capVnd', 'members', 'menu']) {
    assert.ok(!serialized.includes(`"${field}"`));
  }
  const denied = await fetch(`${base}/places?groupId=synthetic-group-1`);
  assert.equal(denied.status, 400);
  assert.match(
    denied.headers.get('content-type') || '',
    /application\/problem\+json/,
  );
});
