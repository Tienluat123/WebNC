import { randomBytes } from 'node:crypto';
import { isIP } from 'node:net';
import { createApp } from './app.js';
import { createSupabaseAuth } from './auth/index.js';
import {
  createClassDataReader,
  CLASS_DATA_DIR as DEFAULT_CLASS_DATA_DIR,
} from './data/class-dataset.js';

/**
 * Shared composition for dev and server; replace/inject the adapter here when ready.
 * @param {{
 *   env?: NodeJS.ProcessEnv,
 *   development?: boolean,
 *   dataReader?: import('./contracts/types.ts').DataReader,
 *   auth?: object|null,
 *   now?: () => number
 * }} options
 */
export function createBackend({
  env = process.env,
  development = false,
  dataReader = createClassDataReader(
    env.CLASS_DATA_DIR ?? DEFAULT_CLASS_DATA_DIR,
  ),
  auth = env.SUPABASE_URL && env.SUPABASE_ANON_KEY
    ? createSupabaseAuth({
        url: env.SUPABASE_URL,
        anonKey: env.SUPABASE_ANON_KEY,
      })
    : null,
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
  const app = createApp({
    loadCatalogue: () => dataReader.listPlaces(),
    cursorSecret,
    auth,
    dataReader,
    now,
  });
  return {
    app,
    dataReader,
    // Startup metadata intentionally excludes the key.
    config: { port, host, temporaryCursorSecret },
  };
}
