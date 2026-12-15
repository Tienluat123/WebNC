import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createBackend } from '../../src/bootstrap.js';
import { createMockDataReader } from '../../src/data/mock.js';

test('shared PA3 data reader works through the existing public places HTTP boundary', async (t) => {
  const data = createMockDataReader();
  const { app } = createBackend({
    dataReader: data,
    env: { CURSOR_SECRET: 'synthetic-pa3-base-contract-key-32-bytes' },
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

test('shared bootstrap honors an injected data reader at the HTTP boundary', async (t) => {
  const data = createMockDataReader();
  const adapter = {
    ...data,
    listPlaces: async () => [await data.getPlace('mock-place-2')],
  };
  const { app } = createBackend({
    dataReader: adapter,
    env: { CURSOR_SECRET: 'synthetic-injected-reader-key-32-bytes' },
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
  const response = await fetch(`http://127.0.0.1:${address.port}/places`);
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.deepEqual(
    body.items.map(({ id }) => id),
    ['mock-place-2'],
  );
});
