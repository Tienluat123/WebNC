import express from 'express';
import Ajv from 'ajv';
import { SLO, sloHistorySchema } from './slo-schemas.js';
const validSloHistory = new Ajv({ allErrors: true, format: 'full' }).compile(
  sloHistorySchema,
);
import { createAuthMiddleware } from '../auth/middleware.js';
import { requireRole } from '../auth/roles.js';
import { Problem } from '../errors.js';
import { validateEventMetrics } from './schemas.js';
import { summarizeEvents, estimateModelCost } from './dashboard.js';

const notFound = () =>
  new Problem(404, 'not-found', 'Not found', 'The resource is unavailable.');
const unavailable = () =>
  new Problem(
    503,
    'unavailable',
    'Unavailable',
    'Observability data is temporarily unavailable. Try a shorter window.',
  );
const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const validation = (parameter) =>
  new Problem(
    400,
    'validation',
    'Invalid request',
    'An observability parameter is invalid.',
    [{ parameter, detail: 'is invalid or unsupported' }],
  );

function parameters(req, allowed) {
  const params = new URL(req.originalUrl, 'http://localhost').searchParams;
  for (const name of params.keys())
    if (!allowed.includes(name) || params.getAll(name).length !== 1)
      throw validation(name);
  return params;
}
/** @returns {import('./dashboard-types.ts').RunSummary} */
function projectRun(value) {
  if (
    !value ||
    !uuid.test(value.runId) ||
    !['ai', 'manual'].includes(value.mode) ||
    typeof value.openedAt !== 'string' ||
    !Number.isFinite(Date.parse(value.openedAt))
  )
    throw unavailable();
  return { runId: value.runId, mode: value.mode, openedAt: value.openedAt };
}
/** @returns {import('./types.ts').RunEvent} */
function projectEvent(value) {
  if (
    !value ||
    !uuid.test(value.runId) ||
    !['info', 'warn'].includes(value.level) ||
    value.service !== 'planner' ||
    typeof value.time !== 'string' ||
    !Number.isFinite(Date.parse(value.time))
  )
    throw unavailable();
  validateEventMetrics(value.event, value.metrics);
  return {
    level: value.level,
    time: value.time,
    service: 'planner',
    runId: value.runId,
    event: value.event,
    metrics: structuredClone(value.metrics),
  };
}

/** @param {{verifyToken?: (token:string)=>Promise<{userId:string}|null>, loadRole?: (id:string)=>Promise<unknown>, reader?: import('./dashboard-types.ts').ObservabilityReader, now?:()=>number, pricing?: import('./dashboard-types.ts').CostOptions['pricing'], capUsd?: number|null, sloStore?: Pick<import('./slo-types.ts').SloStore,'lastCheck'|'listAlerts'>}} options */
export function createObservabilityRouter({
  verifyToken,
  loadRole,
  reader,
  now = Date.now,
  pricing = {},
  capUsd = null,
  sloStore,
} = {}) {
  const router = express.Router({ caseSensitive: true, strict: true });
  const authenticate = createAuthMiddleware(verifyToken ?? (async () => null));
  const admin = requireRole(
    ['admin'],
    loadRole ??
      (async () => {
        throw unavailable();
      }),
  );
  router.use(async (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    await authenticate(req, res, (error) => {
      if (error) return next(notFound());
      void admin(req, res, (roleError) =>
        next(
          [401, 403].includes(roleError?.body?.status) ? notFound() : roleError,
        ),
      ).catch(next);
    });
  });
  router.get('/access', (req, res) => {
    parameters(req, []);
    res.json({ admin: true });
  });
  router.get('/', async (req, res) => {
    const params = parameters(req, ['hours']);
    const hours = params.get('hours') ?? '1';
    if (!['1', '6', '24'].includes(hours)) throw validation('hours');
    if (!reader) throw unavailable();
    const end = now(),
      start = end - Number(hours) * 3_600_000;
    try {
      const events = await reader.listEvents({
        start: new Date(start).toISOString(),
        end: new Date(end).toISOString(),
        limit: 50_001,
      });
      if (events.length > 50_000) throw unavailable();
      const metrics = summarizeEvents(
        events.map(projectEvent),
        { start, end },
        { pricing, capUsd },
      );
      const runs = (await reader.listRuns({ limit: 20 })).map(projectRun);
      res.json({
        window: {
          start: new Date(start).toISOString(),
          end: new Date(end).toISOString(),
          hours: Number(hours),
        },
        metrics,
        runs,
      });
    } catch {
      throw unavailable();
    }
  });
  router.get('/alerts', async (req, res) => {
    parameters(req, []);
    if (!sloStore) throw unavailable();
    try {
      const [lastCheck, alerts] = await Promise.all([
        sloStore.lastCheck(),
        sloStore.listAlerts(),
      ]);
      const history = { definition: SLO, lastCheck, alerts };
      if (!validSloHistory(history)) throw unavailable();
      res.json(history);
    } catch {
      throw unavailable();
    }
  });
  router.get('/runs/:runId', async (req, res) => {
    const params = parameters(req, ['after']);
    if (!uuid.test(req.params.runId)) throw validation('runId');
    const after = params.get('after');
    if (
      after !== null &&
      (!/^[1-9]\d{0,18}$/.test(after) || BigInt(after) > 9223372036854775807n)
    )
      throw validation('after');
    if (!reader) throw unavailable();
    try {
      const found = await reader.getRun(req.params.runId);
      if (!found) throw notFound();
      const run = projectRun(found);
      const rows = await reader.listRunEvents(run.runId, {
        after: after ?? undefined,
        limit: 101,
      });
      const events = rows.slice(0, 100).map((row) => {
        const id = /** @type {any} */ (row).id;
        const entry = projectEvent(row);
        if (
          entry.runId !== run.runId ||
          typeof id !== 'string' ||
          !/^[1-9]\d*$/.test(id)
        )
          throw unavailable();
        return {
          id,
          ...entry,
          costEstimateUsd:
            entry.event === 'model_call'
              ? estimateModelCost(entry.metrics, pricing)
              : null,
        };
      });
      res.json({
        run,
        events,
        nextAfter: rows.length > 100 ? events.at(-1).id : null,
      });
    } catch (error) {
      if (error instanceof Problem && error.body.status === 404) throw error;
      throw unavailable();
    }
  });
  router.use((_req, _res, next) => next(notFound()));
  return router;
}
