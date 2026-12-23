import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createBackend } from '../../src/bootstrap.js';
import { createMockDataReader } from '../../src/data/mock.js';

async function serve(t, env = {}) {
  const backend = createBackend({
    env: {
      CURSOR_SECRET: 'synthetic-runtime-version-key-at-least-32-bytes',
      GEMINI_API_KEY: 'synthetic-must-not-be-projected',
      ...env,
    },
    dataReader: createMockDataReader(),
    planner: {
      model: { generate: () => assert.fail('No model call expected') },
    },
  });
  const server = backend.app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(async () => {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
    await backend.close();
  });
  return `http://127.0.0.1:${server.address().port}`;
}

test('GET /version reports only the deployed commit for anonymous and signed-in requests', async (t) => {
  const commit = '04008d4a654609da3f0167c411d0f211ed8c1802';
  const base = await serve(t, { RENDER_GIT_COMMIT: commit });
  for (const headers of [{}, { Authorization: 'Bearer synthetic-caller' }]) {
    const response = await fetch(`${base}/version`, { headers });
    assert.equal(response.status, 200);
    assert.match(response.headers.get('content-type'), /^application\/json/);
    assert.equal(response.headers.get('cache-control'), 'no-store');
    assert.deepEqual(await response.json(), { commit });
  }
});

test('GET /version reports unknown without a Render commit instead of guessing the checkout', async (t) => {
  for (const RENDER_GIT_COMMIT of [undefined, '']) {
    const base = await serve(t, { RENDER_GIT_COMMIT });
    const response = await fetch(`${base}/version`);
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { commit: 'unknown' });
  }
});

test('GET /version refuses query selectors without exposing environment values', async (t) => {
  const base = await serve(t);
  const response = await fetch(
    `${base}/version?env=GEMINI_API_KEY&env=DATABASE_URL`,
  );
  assert.equal(response.status, 400);
  assert.match(
    response.headers.get('content-type'),
    /^application\/problem\+json/,
  );
  assert.equal(response.headers.get('cache-control'), 'no-store');
  const body = await response.json();
  assert.equal(body.type, '/problems/validation');
  assert.equal(body.status, 400);
  assert.deepEqual(
    body.errors.map((error) => error.parameter),
    ['env'],
  );
  assert.equal(
    JSON.stringify(body).includes('synthetic-must-not-be-projected'),
    false,
  );
});
