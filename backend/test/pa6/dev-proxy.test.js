import test from 'node:test';
import assert from 'node:assert/strict';
import viteConfig from '../../../vite.config.ts';

test('local dev sends every API path to the backend, not to the page', async () => {
  const config = await viteConfig({ mode: 'test', command: 'serve' });
  const proxied = Object.keys(config.server?.proxy ?? {});
  for (const path of [
    '/admin',
    '/companions',
    '/groups',
    '/places',
    '/posts',
    '/profile',
    '/version',
  ])
    assert.ok(proxied.includes(path), `${path} is not proxied`);
});
