import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import express from 'express';
import { createAuthMiddleware } from '../../src/auth/middleware.js';
import { requireRole } from '../../src/auth/roles.js';
import { Problem } from '../../src/errors.js';

async function serve(t, allowed = ['admin'], loadRole) {
  let reads = 0;
  const app = express();
  const roles = new Map([
    ['synthetic-member', 'member'],
    ['synthetic-business', 'business'],
    ['synthetic-admin', 'admin'],
  ]);
  app.use(express.json());
  app.use(
    createAuthMiddleware(async (token) =>
      roles.has(token)
        ? { userId: token, role: 'admin', user_metadata: { role: 'admin' } }
        : null,
    ),
  );
  app.post(
    '/restricted',
    requireRole(allowed, async (id) => {
      reads++;
      return loadRole ? loadRole(id) : roles.get(id);
    }),
    (_req, res) => res.json({ role: res.locals.role }),
  );
  app.use((error, _req, res, next) => {
    if (res.headersSent) return next(error);
    assert.ok(error instanceof Problem);
    res
      .set('Cache-Control', 'no-store')
      .status(error.body.status)
      .type('application/problem+json')
      .json(error.body);
  });
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(async () => {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  });
  return {
    get reads() {
      return reads;
    },
    call(token, body = {}, suffix = '') {
      return fetch(
        `http://127.0.0.1:${server.address().port}/restricted${suffix}`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Role': 'admin',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify(body),
        },
      );
    },
  };
}

async function expectProblem(response, status, kind) {
  assert.equal(response.status, status);
  assert.match(
    response.headers.get('content-type'),
    /^application\/problem\+json/,
  );
  assert.equal(response.headers.get('cache-control'), 'no-store');
  const body = await response.json();
  assert.equal(body.type, `/problems/${kind}`);
  assert.equal(body.status, status);
  return body;
}

test('backend roles ignore identity selectors, metadata and client role claims', async (t) => {
  const api = await serve(t);
  for (const token of ['synthetic-member', 'synthetic-business'])
    await expectProblem(
      await api.call(
        token,
        { role: 'admin', userId: 'synthetic-admin' },
        '?role=admin',
      ),
      403,
      'forbidden',
    );
  const response = await api.call('synthetic-admin');
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.deepEqual(await response.json(), { role: 'admin' });
});

test('missing or invalid authentication is 401 before any role lookup', async (t) => {
  const api = await serve(t);
  for (const token of ['', 'synthetic-invalid'])
    await expectProblem(
      await api.call(token, { role: 'admin' }),
      401,
      'unauthorized',
    );
  assert.equal(api.reads, 0);
});

test('role allowlists are explicit rather than an implicit admin hierarchy', async (t) => {
  const api = await serve(t, ['member', 'business']);
  for (const token of ['synthetic-member', 'synthetic-business'])
    assert.equal((await api.call(token)).status, 200);
  await expectProblem(await api.call('synthetic-admin'), 403, 'forbidden');
});

test('lookup errors and invalid database roles fail closed without leaking raw content', async (t) => {
  const privateText = 'synthetic-private-role-detail private@example.invalid';
  for (const lookup of [
    async () => {
      throw Error(privateText);
    },
    async () => privateText,
    async () => null,
  ]) {
    const api = await serve(t, ['admin'], lookup);
    const body = await expectProblem(
      await api.call('synthetic-admin'),
      503,
      'unavailable',
    );
    assert.equal(JSON.stringify(body).includes(privateText), false);
  }
});

test('invalid role guard configuration is rejected when composing routes', () => {
  for (const roles of [[], ['owner'], ['admin', 'owner']])
    assert.throws(() => requireRole(roles, async () => 'admin'), TypeError);
  assert.throws(() => requireRole(['admin'], null), TypeError);
});
