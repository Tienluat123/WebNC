import test from 'node:test';
import assert from 'node:assert/strict';
import { createBackend } from '../../src/bootstrap.js';

const syntheticEnv = {
  CURSOR_SECRET: 'synthetic-bootstrap-key-at-least-32-bytes',
};

test('server startup defaults to loopback and supports a hosting bind address/port', () => {
  assert.deepEqual(createBackend({ env: syntheticEnv }).config, {
    port: 3000,
    host: '127.0.0.1',
    temporaryCursorSecret: false,
  });
  const hosted = createBackend({
    env: { ...syntheticEnv, HOST: '0.0.0.0', PORT: '8080' },
  });
  assert.equal(hosted.config.host, '0.0.0.0');
  assert.equal(hosted.config.port, 8080);
  assert.equal(
    JSON.stringify(hosted.config).includes(syntheticEnv.CURSOR_SECRET),
    false,
  );
});

test('invalid startup config fails without echoing secrets', () => {
  for (const PORT of ['0', '65536', 'invalid']) {
    assert.throws(
      () => createBackend({ env: { ...syntheticEnv, PORT } }),
      /PORT/,
    );
  }
  assert.throws(
    () => createBackend({ env: { ...syntheticEnv, HOST: 'not a host' } }),
    /HOST/,
  );
  for (const CURSOR_SECRET of [undefined, '', 'synthetic-short']) {
    assert.throws(
      () => createBackend({ env: { CURSOR_SECRET } }),
      /CURSOR_SECRET/,
    );
  }
});

test('development can use a temporary key while normal startup requires a configured key', () => {
  const dev = createBackend({ env: {}, development: true });
  assert.equal(dev.config.temporaryCursorSecret, true);
  assert.equal(dev.config.host, '127.0.0.1');
  assert.throws(() => createBackend({ env: {} }), /CURSOR_SECRET/);
});
