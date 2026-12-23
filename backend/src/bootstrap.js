import { createReportStore } from './reports/postgres-store.js';
import { loadPlaceImages } from './data/place-images.js';
import { randomBytes } from 'node:crypto';
import { isIP } from 'node:net';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createClient } from '@supabase/supabase-js';
import { createSupabaseVerifier } from './auth/middleware.js';
import { createDatabase } from './database.js';
import { createPostgresGroupsStore } from './groups/postgres-store.js';
import { createPostgresPlacesStore } from './places/postgres-store.js';
import { createPostgresProfilesStore } from './profile/postgres-store.js';
import { createPostgresPlansStore } from './plans/postgres-store.js';
import { createPostgresRunEventsStore } from './observability/postgres-store.js';
import { createRunEvents } from './observability/service.js';
import { withGroupStore } from './data/group-reader.js';
import { withLiveWeather } from './data/weather.js';
import { calculatePlanCost } from './cost/index.js';
import { createGeminiModel } from './agent/gemini.js';
import { createApp } from './app.js';
import { createPlansService } from './plans/service.js';
import {
  createClassDataReader,
  CLASS_DATA_DIR as DEFAULT_CLASS_DATA_DIR,
} from './data/class-dataset.js';

// When the provider is overloaded, six attempts wait 15 seconds in all. That leaves
// most of the 90 seconds for the schedule, which shares them with the proposal.
const WEB_MODEL_ATTEMPTS = 6;

/**
 * Shared composition for dev and server; replace/inject the adapter here when ready.
 * @param {{
 *   env?: NodeJS.ProcessEnv,
 *   development?: boolean,
 *   dataReader?: import('./contracts/types.ts').DataReader,
 *   planner?: {
 *     verifyToken?: (token: string) => Promise<{ userId: string } | null>,
 *     computeCost?: import('./validator/budget.js').ComputeCost,
 *     model?: { generate: Function, model?: string },
 *     store?: import('./plans/types.ts').PlansStore,
 *     reportStore?: import('./reports/types.ts').ReportStore,
 *     loadRole?: (id:string)=>Promise<string>,
 *     runStore?: import('./observability/types.ts').RunEventsStore,
 *     writeEvent?: (line: string) => void
 *   },
 *   now?: () => number
 * }} options
 */
export function createBackend({
  env = process.env,
  development = false,
  planner,
  dataReader,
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
  const supabaseUrl = env.SUPABASE_URL;
  const supabaseKey = env.SUPABASE_ANON_KEY || env.SUPABASE_PUBLISHABLE_KEY;
  const verifyToken =
    planner?.verifyToken ??
    (supabaseUrl && supabaseKey
      ? createSupabaseVerifier(createClient(supabaseUrl, supabaseKey))
      : undefined);
  const database = env.DATABASE_URL ? createDatabase(env.DATABASE_URL) : null;
  const groupsStore = database ? createPostgresGroupsStore(database) : null;
  const placesStore = database ? createPostgresPlacesStore(database) : null;
  const profilesStore = database ? createPostgresProfilesStore(database) : null;
  const catalogue =
    dataReader ??
    createClassDataReader(env.CLASS_DATA_DIR || DEFAULT_CLASS_DATA_DIR, {
      weather: env.WEATHER_FILE
        ? JSON.parse(readFileSync(env.WEATHER_FILE, 'utf8'))
        : undefined,
    });
  const weatherReader =
    !dataReader && !env.WEATHER_FILE
      ? withLiveWeather(catalogue, { now })
      : catalogue;
  const reader =
    !dataReader && groupsStore
      ? withGroupStore(weatherReader, groupsStore)
      : weatherReader;
  const planStore =
    planner?.store ?? (database ? createPostgresPlansStore(database) : null);
  const planVerifier = planner?.verifyToken ?? verifyToken;
  const reportStore =
    planner?.reportStore ?? (database ? createReportStore(database) : null);
  const runStore =
    planner?.runStore ??
    (database ? createPostgresRunEventsStore(database) : null);
  const events = runStore
    ? createRunEvents({ store: runStore, now, writeEvent: planner?.writeEvent })
    : null;
  const computeCost =
    planner?.computeCost ??
    ((plan, session) => calculatePlanCost(reader, session, plan));
  const model =
    planner?.model ??
    (env.GEMINI_API_KEY
      ? createGeminiModel({
          apiKey: env.GEMINI_API_KEY,
          model: env.GEMINI_MODEL,
          maxAttempts: WEB_MODEL_ATTEMPTS,
        })
      : null);

  const app = createApp({
    runtimeCommit: env.RENDER_GIT_COMMIT || 'unknown',
    loadCatalogue: () => reader.listPlaces(),
    loadPlaceDescription: (id) => catalogue.getPlaceDescription?.(id),
    placeImages: dataReader
      ? undefined
      : loadPlaceImages(env.CLASS_DATA_DIR || DEFAULT_CLASS_DATA_DIR),
    getTravelTime: (from, to) => reader.getTravelTime(from, to),
    cursorSecret,
    now,
    verifyToken,
    groupsStore,
    placesStore,
    profilesStore,
    frontendDir:
      env.SERVE_FRONTEND === 'true'
        ? fileURLToPath(new URL('../../dist/', import.meta.url))
        : undefined,
    planner:
      planStore && planVerifier
        ? {
            verifyToken: planVerifier,
            reports: reportStore
              ? {
                  store: reportStore,
                  now,
                  writeEvent: planner?.writeEvent,
                  loadRole:
                    planner?.loadRole ?? ((id) => profilesStore.getRole(id)),
                }
              : undefined,
            service: createPlansService({
              dataReader: reader,
              computeCost,
              model,
              store: planStore,
              events,
              now,
            }),
          }
        : undefined,
  });
  return {
    app,
    dataReader: reader,
    close: async () => {
      await database?.end();
    },
    supabaseConfigured: !!verifyToken,
    // Startup metadata intentionally excludes the key.
    config: { port, host, temporaryCursorSecret },
  };
}
