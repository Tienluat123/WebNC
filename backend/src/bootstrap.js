import { randomBytes } from 'node:crypto';
import { isIP } from 'node:net';
import { createClient } from '@supabase/supabase-js';
import { createApp } from './app.js';
import { createMockDataReader } from './data/mock.js';
import { createSupabaseVerifier } from './auth/middleware.js';
import { createInMemoryGroupsStore } from './groups.js';

/**
 * Shared composition for dev and server; replace/inject the adapter here when ready.
 * @param {{
 *   env?: NodeJS.ProcessEnv,
 *   development?: boolean,
 *   dataReader?: import('./contracts/types.ts').DataReader,
 *   now?: () => number
 * }} options
 */
export function createBackend({
  env = process.env,
  development = false,
  dataReader = createMockDataReader(),
  now = Date.now,
} = {}) {
  const port = Number(env.PORT || 3000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('PORT must be 1-65535');
  }
  const host = env.HOST || '127.0.0.1';
  if (host !== 'localhost' && !isIP(host)) {
    throw new Error('HOST must be localhost or an IP address');
  }
  const temporaryCursorSecret = development && !env.CURSOR_SECRET;
  const cursorSecret = temporaryCursorSecret
    ? randomBytes(32).toString('hex')
    : env.CURSOR_SECRET;
  if (
    typeof cursorSecret !== 'string' ||
    Buffer.byteLength(cursorSecret) < 32
  ) {
    throw new Error('CURSOR_SECRET must contain at least 32 bytes');
  }

  // Wire Supabase auth when env vars are present; groups API is always available.
  const supabaseUrl = env.SUPABASE_URL;
  const supabaseKey =
    env.SUPABASE_ANON_KEY ?? env.SUPABASE_PUBLISHABLE_KEY ?? null;
  const verifyToken =
    supabaseUrl && supabaseKey
      ? createSupabaseVerifier(createClient(supabaseUrl, supabaseKey))
      : null;

  const groupsStore = createInMemoryGroupsStore();

  const app = createApp({
    loadCatalogue: () => dataReader.listPlaces(),
    cursorSecret,
    now,
    verifyToken,
    groupsStore,
  });
  return {
    app,
    dataReader,
    // Startup metadata intentionally excludes the key.
    config: { port, host, temporaryCursorSecret },
    supabaseConfigured: !!(supabaseUrl && supabaseKey),
  };
}
