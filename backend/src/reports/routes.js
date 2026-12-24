import { randomUUID } from 'node:crypto';
import Ajv from 'ajv';
import { Problem } from '../errors.js';
import { validateEventMetrics } from '../observability/schemas.js';
import { reportInput } from './schemas.js';

const validate = new Ajv({ jsonPointers: true }).compile(reportInput);
const missing = () =>
  new Problem(
    404,
    'not-found',
    'Not found',
    'The requested resource is unavailable.',
  );

/** @param {import('express').Router} router
 * @param {ReturnType<typeof import('../plans/service.js').createPlansService>} service
 * @param {{store:import('./types.ts').ReportStore,loadRole:(id:string)=>Promise<string>,now:()=>number,writeEvent?:(line:string)=>void}} options */
export function mountReports(
  router,
  service,
  {
    store,
    loadRole,
    now,
    writeEvent = (line) => {
      process.stdout.write(line);
    },
  },
) {
  const path = '/:id/reports';
  async function saved(id, session) {
    const draft = await service.get(id, session);
    if (draft.status !== 'saved' || !draft.runId)
      throw new Problem(
        409,
        'conflict',
        'Conflict',
        'Reports require a saved plan with a run ID.',
      );
    return draft;
  }
  router.post(path, async (req, res) => {
    const session = res.locals.session;
    const plan = await saved(req.params.id, session);
    if (!validate(req.body))
      throw new Problem(
        400,
        'validation',
        'Invalid request',
        'Invalid stop report.',
        validate.errors.map((e) => ({
          pointer: e.dataPath || '/',
          detail: e.keyword,
        })),
      );
    const { dayIndex, stopIndex, placeId, kind, note = '' } = req.body;
    if (plan.plan.days[dayIndex]?.stops[stopIndex]?.placeId !== placeId)
      throw missing();
    const report = {
      id: randomUUID(),
      runId: plan.runId,
      dayIndex,
      stopIndex,
      placeId,
      kind,
      note,
      createdAt: new Date(now()).toISOString(),
    };
    const metrics = { kind, placeId };
    validateEventMetrics('problem_reported', metrics);
    /** @type {import('../observability/types.ts').RunEvent} */
    const event = {
      level: 'info',
      service: 'planner',
      time: report.createdAt,
      runId: plan.runId,
      event: 'problem_reported',
      metrics,
    };
    await store.insert(
      { ...report, planId: plan.id, reporterId: session.userId },
      event,
    );
    writeEvent(JSON.stringify(event) + '\n');
    res.status(201).json(report);
  });
  router.get(path, async (req, res) => {
    const session = res.locals.session;
    const plan = await saved(req.params.id, session);
    const reports = (await store.list(plan.id)).map(
      ({ id, runId, dayIndex, stopIndex, placeId, kind, note, createdAt }) => ({
        id,
        runId,
        dayIndex,
        stopIndex,
        placeId,
        kind,
        note,
        createdAt,
      }),
    );
    res.json({
      reports,
      canTrace: (await loadRole(session.userId)) === 'admin',
    });
  });
  router.get(path + '/trace', async (req, res) => {
    const session = res.locals.session;
    if ((await loadRole(session.userId)) !== 'admin') throw missing();
    const plan = await saved(req.params.id, session);
    res.json({ events: await store.trace(plan.runId) });
  });
}
