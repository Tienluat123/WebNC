import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { once } from 'node:events';
import { createApp } from '../../src/app.js';

test('single-service hosting serves the build and health without exposing dotfiles or swallowing API routes', async (t) => {
  const directory = await mkdtemp(join(tmpdir(), 'webnc-hosting-'));
  await writeFile(
    join(directory, 'index.html'),
    '<!doctype html><title>Planner test build</title>',
  );
  await writeFile(join(directory, '.env'), 'synthetic-must-not-be-served');
  const app = createApp({
    loadCatalogue: async () => [],
    cursorSecret: 'synthetic-hosting-contract-key-at-least-32-bytes',
    frontendDir: directory,
  });
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(async () => {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
    await rm(directory, { recursive: true, force: true });
  });
  const base = `http://127.0.0.1:${server.address().port}`;
  const home = await fetch(base + '/?plan=example');
  assert.equal(home.status, 200);
  assert.match(home.headers.get('content-type'), /^text\/html/);
  assert.ok((await home.text()).includes('Planner test build'));
  assert.deepEqual(await (await fetch(base + '/health')).json(), {
    status: 'ok',
  });
  assert.equal((await fetch(base + '/.env')).status, 404);
  const api = await fetch(base + '/groups/synthetic/plans');
  assert.equal(api.status, 401);
  assert.match(api.headers.get('content-type'), /^application\/problem\+json/);
});
