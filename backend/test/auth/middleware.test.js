import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import express from 'express';
import { createAuthMiddleware } from '../../src/auth/middleware.js';
import { Problem } from '../../src/errors.js';

// Minimal Express app that mounts requireAuth on a test route.
function makeApp(verifyToken) {
  const requireAuth = createAuthMiddleware(verifyToken);
  const app = express();
  app.get('/protected', requireAuth, (req, res) => {
    res.json({ userId: req.auth.userId });
  });
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  app.use((err, _req, res, _next) => {
    const problem =
      err instanceof Problem
        ? err.body
        : {
            type: '/problems/internal',
            title: 'Internal error',
            status: 500,
            detail: 'The request could not be completed.',
          };
    res.status(problem.status).type('application/problem+json').json(problem);
  });
  return app;
}

async function serve(t, verifyToken) {
  const app = makeApp(verifyToken);
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(
    () =>
      new Promise((resolve, reject) =>
        server.close((err) => (err ? reject(err) : resolve())),
      ),
  );
  return (headers = {}) =>
    fetch(`http://127.0.0.1:${server.address().port}/protected`, { headers });
}

test('valid token passes through and sets req.auth.userId', async (t) => {
  const request = await serve(t, async () => ({ userId: 'user-abc' }));
  const res = await request({ Authorization: 'Bearer valid-token' });
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.userId, 'user-abc');
});

test('missing Authorization header returns 401', async (t) => {
  const request = await serve(t, async () => ({ userId: 'user-abc' }));
  const res = await request();
  assert.equal(res.status, 401);
  assert.match(res.headers.get('content-type'), /application\/problem\+json/);
  const body = await res.json();
  assert.equal(body.type, '/problems/unauthorized');
  assert.equal(body.status, 401);
});

test('non-Bearer scheme returns 401', async (t) => {
  const request = await serve(t, async () => ({ userId: 'user-abc' }));
  const res = await request({ Authorization: 'Basic dXNlcjpwYXNz' });
  assert.equal(res.status, 401);
  const body = await res.json();
  assert.equal(body.type, '/problems/unauthorized');
});

test('verifyToken returning null returns 401', async (t) => {
  const request = await serve(t, async () => null);
  const res = await request({ Authorization: 'Bearer expired-token' });
  assert.equal(res.status, 401);
  const body = await res.json();
  assert.equal(body.type, '/problems/unauthorized');
  assert.equal(body.status, 401);
});

test('verifyToken throwing returns 401, not 500', async (t) => {
  const request = await serve(t, async () => {
    throw new Error('network error');
  });
  const res = await request({ Authorization: 'Bearer any-token' });
  assert.equal(res.status, 401);
  const body = await res.json();
  assert.equal(body.type, '/problems/unauthorized');
});

test('createAuthMiddleware rejects non-function verifyToken', () => {
  assert.throws(() => createAuthMiddleware(null), /function/);
  // @ts-expect-error intentional bad arg
  assert.throws(() => createAuthMiddleware('string'), /function/);
});
