import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createApp } from '../../src/app.js';
import { createInMemoryProfilesStore } from '../../src/profile/service.js';
import { createInMemoryGroupsStore } from '../../src/groups/service.js';

async function serve(t) {
  const server = createApp({
    loadCatalogue: () => [],
    cursorSecret: 'profile-test-cursor-secret-32-bytes-long',
    profilesStore: createInMemoryProfilesStore(),
    verifyToken: async (token) =>
      token.startsWith('token-') ? { userId: token.slice(6) } : null,
  }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const base = `http://127.0.0.1:${server.address().port}/profile`;
  const headers = (user) => ({ Authorization: `Bearer token-${user}` });
  return {
    read: (user) => fetch(base, { headers: headers(user) }),
    save: (user, interests) =>
      fetch(base, {
        method: 'PATCH',
        headers: { ...headers(user), 'Content-Type': 'application/json' },
        body: JSON.stringify({ interests }),
      }),
  };
}

test('an account can save its own interests and read them after reload', async (t) => {
  const { read, save } = await serve(t);
  assert.equal((await read('owner')).status, 200);
  assert.deepEqual(await (await read('owner')).json(), { interests: [] });
  assert.deepEqual(
    await (await save('owner', ['  museums ', 'quiet cafes'])).json(),
    { interests: ['museums', 'quiet cafes'] },
  );
  assert.deepEqual(await (await read('owner')).json(), {
    interests: ['museums', 'quiet cafes'],
  });
  assert.deepEqual(await (await read('friend')).json(), { interests: [] });
});

test('profile updates have no user selector and cannot change another account', async (t) => {
  const { read, save } = await serve(t);
  await save('owner', ['museum']);
  assert.equal((await save('friend', ['nightlife'])).status, 200);
  assert.deepEqual(await (await read('owner')).json(), {
    interests: ['museum'],
  });
  assert.deepEqual(await (await read('friend')).json(), {
    interests: ['nightlife'],
  });
});

test('an unauthenticated profile request is refused', async (t) => {
  const { read } = await serve(t);
  const response = await fetch(
    new URL('/profile', await read('owner').then((r) => r.url)),
    { method: 'GET' },
  );
  assert.equal(response.status, 401);
});

test('new group members receive account interests as their group defaults', async (t) => {
  const profilesStore = createInMemoryProfilesStore();
  const groupsStore = createInMemoryGroupsStore();
  const server = createApp({
    loadCatalogue: () => [],
    cursorSecret: 'profile-test-cursor-secret-32-bytes-long',
    profilesStore,
    groupsStore,
    verifyToken: async (token) =>
      token.startsWith('token-') ? { userId: token.slice(6) } : null,
  }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const base = `http://127.0.0.1:${server.address().port}`;
  const auth = (user) => ({ Authorization: `Bearer token-${user}` });
  await fetch(`${base}/profile`, {
    method: 'PATCH',
    headers: { ...auth('owner'), 'Content-Type': 'application/json' },
    body: JSON.stringify({ interests: ['museums'] }),
  });
  const created = await fetch(`${base}/groups`, {
    method: 'POST',
    headers: { ...auth('owner'), 'Content-Type': 'application/json' },
    body: JSON.stringify({ totalBudgetVnd: 100000, capVnd: 50000 }),
  });
  const group = await created.json();
  assert.deepEqual(groupsStore.findGroupById(group.id).members[0].interests, [
    'museums',
  ]);
});
