import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createApp } from '../../src/app.js';
import { createInMemoryGroupsStore } from '../../src/groups/service.js';
import { createMockDataReader } from '../../src/data/mock.js';

// Minimal verifyToken stub: maps "token-<userId>" → { userId }
function makeVerifyToken() {
  return async function verifyToken(token) {
    if (token.startsWith('token-')) return { userId: token.slice(6) };
    return null;
  };
}

function auth(userId) {
  return { Authorization: `Bearer token-${userId}` };
}

async function serve(t, groupsStore) {
  const reader = createMockDataReader();
  const app = createApp({
    loadCatalogue: () => reader.listPlaces(),
    cursorSecret: 'a'.repeat(32),
    verifyToken: makeVerifyToken(),
    groupsStore,
  });
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(
    () =>
      new Promise((resolve, reject) =>
        server.close((err) => (err ? reject(err) : resolve())),
      ),
  );
  const base = `http://127.0.0.1:${server.address().port}`;
  return {
    post: (path, body, headers = {}) =>
      fetch(`${base}${path}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify(body),
      }),
    get: (path, headers = {}) => fetch(`${base}${path}`, { headers }),
    patch: (path, body, headers = {}) =>
      fetch(`${base}${path}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify(body),
      }),
  };
}

// --- POST /groups ---

test('POST /groups creates a group and returns 201 GroupView', async (t) => {
  const { post } = await serve(t, createInMemoryGroupsStore());
  const res = await post(
    '/groups',
    { totalBudgetVnd: 200000, capVnd: 50000 },
    auth('user-a'),
  );
  assert.equal(res.status, 201);
  assert.match(res.headers.get('content-type'), /application\/json/);
  const body = await res.json();
  assert.equal(typeof body.id, 'string');
  assert.equal(body.totalBudgetVnd, 200000);
  assert.equal(typeof body.inviteToken, 'string');
  assert.ok(body.inviteToken.length > 0);
  assert.equal(body.members.length, 1);
  assert.equal(body.members[0].capVnd, 50000);
  assert.equal(typeof body.members[0].memberRef, 'string');
  assert.ok(!Object.keys(body.members[0]).includes('userId'));
  assert.ok(!Object.keys(body).includes('userId'));
});

test('POST /groups returns 400 when totalBudgetVnd is missing', async (t) => {
  const { post } = await serve(t, createInMemoryGroupsStore());
  const res = await post('/groups', { capVnd: 50000 }, auth('user-a'));
  assert.equal(res.status, 400);
  assert.match(res.headers.get('content-type'), /application\/problem\+json/);
  const body = await res.json();
  assert.equal(body.type, '/problems/validation');
});

test('POST /groups returns 400 when capVnd is negative', async (t) => {
  const { post } = await serve(t, createInMemoryGroupsStore());
  const res = await post(
    '/groups',
    { totalBudgetVnd: 100000, capVnd: -1 },
    auth('user-a'),
  );
  assert.equal(res.status, 400);
  const body = await res.json();
  assert.equal(body.type, '/problems/validation');
});

test('POST /groups returns 401 without auth', async (t) => {
  const { post } = await serve(t, createInMemoryGroupsStore());
  const res = await post('/groups', { totalBudgetVnd: 100000, capVnd: 0 });
  assert.equal(res.status, 401);
  const body = await res.json();
  assert.equal(body.type, '/problems/unauthorized');
});

// --- GET /groups/:groupId ---

test('GET /groups/:groupId returns 200 GroupView for a member', async (t) => {
  const store = createInMemoryGroupsStore();
  const { post, get } = await serve(t, store);
  const created = await (
    await post(
      '/groups',
      { totalBudgetVnd: 300000, capVnd: 60000 },
      auth('user-b'),
    )
  ).json();
  const res = await get(`/groups/${created.id}`, auth('user-b'));
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.id, created.id);
  assert.equal(body.members.length, 1);
});

test('GET /groups/:groupId returns 403 for a non-member', async (t) => {
  const store = createInMemoryGroupsStore();
  const { post, get } = await serve(t, store);
  const created = await (
    await post('/groups', { totalBudgetVnd: 100000, capVnd: 0 }, auth('user-c'))
  ).json();
  const res = await get(`/groups/${created.id}`, auth('user-d'));
  assert.equal(res.status, 403);
  const body = await res.json();
  assert.equal(body.type, '/problems/forbidden');
});

test('GET /groups/:groupId returns 404 for unknown group', async (t) => {
  const { get } = await serve(t, createInMemoryGroupsStore());
  const res = await get('/groups/no-such-group', auth('user-a'));
  assert.equal(res.status, 404);
  const body = await res.json();
  assert.equal(body.type, '/problems/not-found');
});

test('GET /groups/:groupId returns 401 without auth', async (t) => {
  const { get } = await serve(t, createInMemoryGroupsStore());
  const res = await get('/groups/any-id');
  assert.equal(res.status, 401);
});

// --- POST /groups/:groupId/join ---

test('POST /groups/:groupId/join with valid token adds member', async (t) => {
  const store = createInMemoryGroupsStore();
  const { post } = await serve(t, store);
  const created = await (
    await post('/groups', { totalBudgetVnd: 200000, capVnd: 0 }, auth('user-e'))
  ).json();
  const res = await post(
    `/groups/${created.id}/join`,
    { inviteToken: created.inviteToken },
    auth('user-f'),
  );
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.members.length, 2);
  assert.ok(!body.members.some((m) => Object.keys(m).includes('userId')));
});

test('POST /groups/:groupId/join returns 409 if already a member', async (t) => {
  const store = createInMemoryGroupsStore();
  const { post } = await serve(t, store);
  const created = await (
    await post('/groups', { totalBudgetVnd: 100000, capVnd: 0 }, auth('user-g'))
  ).json();
  const res = await post(
    `/groups/${created.id}/join`,
    { inviteToken: created.inviteToken },
    auth('user-g'),
  );
  assert.equal(res.status, 409);
  const body = await res.json();
  assert.equal(body.type, '/problems/conflict');
});

test('POST /groups/:groupId/join returns 404 for wrong inviteToken', async (t) => {
  const store = createInMemoryGroupsStore();
  const { post } = await serve(t, store);
  const created = await (
    await post('/groups', { totalBudgetVnd: 100000, capVnd: 0 }, auth('user-h'))
  ).json();
  const res = await post(
    `/groups/${created.id}/join`,
    { inviteToken: 'not-the-right-token' },
    auth('user-i'),
  );
  assert.equal(res.status, 404);
  const body = await res.json();
  assert.equal(body.type, '/problems/not-found');
});

test('POST /groups/:groupId/join returns 400 when inviteToken is missing', async (t) => {
  const { post } = await serve(t, createInMemoryGroupsStore());
  const res = await post('/groups/any-group/join', {}, auth('user-a'));
  assert.equal(res.status, 400);
  const body = await res.json();
  assert.equal(body.type, '/problems/validation');
});

// --- PATCH /groups/:groupId/members/:userId/cap (B4) ---

test('PATCH cap updates own cap and returns { capVnd }', async (t) => {
  const store = createInMemoryGroupsStore();
  const { post, patch } = await serve(t, store);
  const created = await (
    await post(
      '/groups',
      { totalBudgetVnd: 500000, capVnd: 10000 },
      auth('user-j'),
    )
  ).json();
  const res = await patch(
    `/groups/${created.id}/members/user-j/cap`,
    { capVnd: 150000 },
    auth('user-j'),
  );
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.capVnd, 150000);
});

test('PATCH cap returns 403 when targeting another user', async (t) => {
  const store = createInMemoryGroupsStore();
  const { post, patch } = await serve(t, store);
  const created = await (
    await post('/groups', { totalBudgetVnd: 300000, capVnd: 0 }, auth('user-k'))
  ).json();
  // user-l tries to update user-k's cap
  const res = await patch(
    `/groups/${created.id}/members/user-k/cap`,
    { capVnd: 99999 },
    auth('user-l'),
  );
  assert.equal(res.status, 403);
  const body = await res.json();
  assert.equal(body.type, '/problems/forbidden');
});

test('PATCH cap returns 400 when capVnd is not an integer', async (t) => {
  const store = createInMemoryGroupsStore();
  const { post, patch } = await serve(t, store);
  const created = await (
    await post('/groups', { totalBudgetVnd: 100000, capVnd: 0 }, auth('user-m'))
  ).json();
  const res = await patch(
    `/groups/${created.id}/members/user-m/cap`,
    { capVnd: 'lots' },
    auth('user-m'),
  );
  assert.equal(res.status, 400);
  const body = await res.json();
  assert.equal(body.type, '/problems/validation');
});

test('PATCH cap returns 401 without auth', async (t) => {
  const { patch } = await serve(t, createInMemoryGroupsStore());
  const res = await patch('/groups/any/members/any/cap', { capVnd: 0 });
  assert.equal(res.status, 401);
});
