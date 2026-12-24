import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(
  new URL('../../../scripts/check-slo.mjs', import.meta.url),
);
const execute = promisify(execFile);
test('watcher CLI is opt-in and fails closed on missing private configuration or unsupported arguments', async () => {
  const options = {
    cwd: tmpdir(),
    env: { PATH: process.env.PATH },
    timeout: 5000,
  };
  const disabled = await execute(process.execPath, [script], options);
  assert.deepEqual(JSON.parse(disabled.stdout), {
    service: 'slo',
    status: 'disabled',
  });
  assert.equal(disabled.stderr, '');
  for (const args of [
    [],
    ['--intentional-test'],
    ['--synthetic-private-value'],
  ]) {
    await assert.rejects(
      execute(process.execPath, [script, ...args], {
        ...options,
        env: { ...options.env, SLO_EMAIL_ENABLED: 'true' },
      }),
      (error) => {
        assert.ok(
          error instanceof Error &&
            'code' in error &&
            'stdout' in error &&
            'stderr' in error,
        );
        assert.equal(error.code, 1);
        assert.equal(error.stdout, '');
        assert.equal(
          error.stderr,
          'SLO check unavailable. Verify private configuration and database migrations.\n',
        );
        return true;
      },
    );
  }
});
