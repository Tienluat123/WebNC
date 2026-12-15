import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createApp } from '../../src/app.js';
import { createInMemoryGroupsStore } from '../../src/groups/service.js';
import { createMockDataReader } from '../../src/data/mock.js';

async function serve(t) {
  const reader = createMockDataReader();
  const store = createInMemoryGroupsStore();
  const app = createApp({
    loadCatalogue: () => reader.listPlaces(),
    cursorSecret: 'a'.repeat(32),
    verifyToken: async (token) =>
      token.startsWith('token-') ? { userId: token.slice(6) } : null,
    groupsStore: store,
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
  const list = (userId) =>
    fetch(`http://127.0.0.1:${server.address().port}/groups`, {
      headers: userId ? { Authorization: `Bearer token-${userId}` } : {},
    });
  return { store, list };
}

test('GET /groups returns only the groups the user belongs to', async (t) => {
  const { store, list } = await serve(t);
  const mine = store.createGroup({
    totalBudgetVnd: 100000,
    userId: 'user-a',
    capVnd: 40000,
  });
  const joined = store.createGroup({
    totalBudgetVnd: 200000,
    userId: 'user-b',
    capVnd: 50000,
  });
  store.addMember(joined.id, { userId: 'user-a', capVnd: 0 });
  store.createGroup({ totalBudgetVnd: 1, userId: 'user-c', capVnd: 1 });

  const response = await list('user-a');
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  const body = await response.json();
  assert.deepEqual(
    body.groups.map((group) => group.id).sort(),
    [mine.id, joined.id].sort(),
  );
  assert.ok(!JSON.stringify(body).includes('user-'));
  const view = body.groups.find((group) => group.id === joined.id);
  assert.equal(view.selfMemberRef, view.members[1].memberRef);
});

test('GET /groups is empty for a new user and requires sign-in', async (t) => {
  const { list } = await serve(t);
  assert.deepEqual(await (await list('user-new')).json(), { groups: [] });
  assert.equal((await list(null)).status, 401);
});
