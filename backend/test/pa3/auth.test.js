import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AuthError,
  createSupabaseAuth,
  parseCredentials,
} from '../../src/auth/index.js';

test('Supabase Auth validates credentials before making a provider call', () => {
  assert.throws(
    () => parseCredentials({ email: 'not-an-email', password: 'short' }),
    (error) =>
      error instanceof AuthError && error.code === 'INVALID_CREDENTIALS',
  );
});

test('Supabase Auth signs in through the backend REST adapter', async () => {
  const requests = [];
  const auth = createSupabaseAuth({
    url: 'https://example.supabase.co/',
    anonKey: 'public-anon-key',
    fetchImpl: async (url, init) => {
      requests.push({ url, init });
      return new Response(
        JSON.stringify({ access_token: 'a'.repeat(24), token_type: 'bearer' }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      );
    },
  });

  const result = await auth.signIn({
    email: 'traveler@example.com',
    password: 'safe-password',
  });
  assert.equal(/** @type {any} */ (result).token_type, 'bearer');
  assert.equal(
    requests[0].url,
    'https://example.supabase.co/auth/v1/token?grant_type=password',
  );
  assert.equal(requests[0].init.headers.get('apikey'), 'public-anon-key');
  assert.deepEqual(JSON.parse(requests[0].init.body), {
    email: 'traveler@example.com',
    password: 'safe-password',
  });
});

test('Supabase Auth validates a bearer token and redacts provider failures', async () => {
  const auth = createSupabaseAuth({
    url: 'https://example.supabase.co',
    anonKey: 'public-anon-key',
    fetchImpl: async () =>
      new Response(JSON.stringify({ msg: 'provider details' }), {
        status: 401,
      }),
  });
  await assert.rejects(
    auth.getUser('b'.repeat(24)),
    (error) =>
      error instanceof AuthError &&
      error.code === 'AUTH_INVALID' &&
      error.message === 'Authentication could not be completed.',
  );
  assert.throws(
    () =>
      createSupabaseAuth({
        url: 'https://example.supabase.co',
        anonKey: 'service_role-secret',
      }),
    (error) =>
      error instanceof AuthError && error.code === 'AUTH_NOT_CONFIGURED',
  );
});
