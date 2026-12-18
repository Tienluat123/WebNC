import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createApp } from '../../src/app.js';
import { createInMemoryPlacesStore } from '../../src/places/activity-store.js';
import { createMockDataReader } from '../../src/data/mock.js';

function auth(userId) {
  return { Authorization: `Bearer token-${userId}` };
}

async function serve(t) {
  const reader = createMockDataReader();
  const server = createApp({
    loadCatalogue: () => reader.listPlaces(),
    cursorSecret: 'a'.repeat(32),
    verifyToken: async (token) =>
      token.startsWith('token-') ? { userId: token.slice(6) } : null,
    placesStore: createInMemoryPlacesStore(),
  }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const base = `http://127.0.0.1:${server.address().port}`;
  const request = (path, method, userId, body) =>
    fetch(`${base}${path}`, {
      method,
      headers: {
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        ...(userId ? auth(userId) : {}),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
  return {
    get: (path, userId) => request(path, 'GET', userId),
    post: (path, userId, body) => request(path, 'POST', userId, body),
    patch: (path, userId, body) => request(path, 'PATCH', userId, body),
  };
}

async function assertProblem(response, status, type) {
  assert.equal(response.status, status);
  assert.match(
    response.headers.get('content-type') ?? '',
    /application\/problem\+json/,
  );
  assert.equal((await response.json()).type, `/problems/${type}`);
}

test('a review needs a check-in and another user cannot edit it', async (t) => {
  const { post, patch } = await serve(t);

  await assertProblem(
    await post('/places/mock-place-1/reviews', 'user-a', {
      rating: 5,
      text: 'A useful review',
    }),
    409,
    'conflict',
  );

  assert.equal(
    (await post('/places/mock-place-1/check-in', 'user-a')).status,
    201,
  );
  const created = await post('/places/mock-place-1/reviews', 'user-a', {
    rating: 5,
    text: 'A useful review',
  });
  assert.equal(created.status, 201);
  assert.deepEqual(await created.json(), {
    rating: 5,
    text: 'A useful review',
  });

  await post('/places/mock-place-1/check-in', 'user-b');
  await assertProblem(
    await patch('/places/mock-place-1/reviews', 'user-b', {
      rating: 1,
      text: 'A forged edit',
    }),
    404,
    'not-found',
  );
});

test('want-to-go and check-ins are private and appear in your places', async (t) => {
  const { get, post } = await serve(t);
  assert.deepEqual(await (await get('/places/mine', 'user-a')).json(), {
    wantToGo: [],
    checkIns: [],
    reviews: [],
  });
  assert.deepEqual(
    await (await post('/places/mock-place-1/want-to-go', 'user-a')).json(),
    { wantToGo: true },
  );
  await post('/places/mock-place-1/check-in', 'user-a');
  const mine = await (await get('/places/mine', 'user-a')).json();
  assert.deepEqual(
    mine.wantToGo.map(({ id }) => id),
    ['mock-place-1'],
  );
  assert.deepEqual(
    mine.checkIns.map(({ place: { id } }) => id),
    ['mock-place-1'],
  );
  assert.deepEqual(await (await get('/places/mine', 'user-b')).json(), {
    wantToGo: [],
    checkIns: [],
    reviews: [],
  });
});
