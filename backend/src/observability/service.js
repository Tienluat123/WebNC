import { randomUUID } from 'node:crypto';
import { Problem } from '../errors.js';
import { validateEventMetrics } from './schemas.js';

const unavailable = () =>
  new Problem(
    503,
    'unavailable',
    'Unavailable',
    'Run logging is temporarily unavailable.',
  );

/** @param {{ store: import('./types.ts').RunEventsStore, now?: () => number, writeEvent?: (line: string) => void }} options
 * @returns {import('./types.ts').RunEvents} */
export function createRunEvents({
  store,
  now = Date.now,
  writeEvent = (line) => {
    process.stdout.write(line);
  },
}) {
  const pending = new Map();
  function scopeFor(run) {
    return {
      id: run.id,
      elapsedMs: () => Math.max(0, now() - Date.parse(run.createdAt)),
      emit(event, metrics) {
        validateEventMetrics(event, metrics);
        /** @type {import('./types.ts').RunEvent} */
        const entry = {
          level:
            ['run_limited'].includes(event) ||
            metrics.ok === false ||
            metrics.valid === false
              ? 'warn'
              : 'info',
          time: new Date(now()).toISOString(),
          service: 'planner',
          runId: run.id,
          event,
          metrics: structuredClone(metrics),
        };
        const task = (pending.get(run.id) ?? Promise.resolve()).then(
          async () => {
            await store.append(entry);
            writeEvent(`${JSON.stringify(entry)}\n`);
          },
        );
        pending.set(run.id, task);
        // The operation's flush reports the failure through the redacted API boundary.
        void task.catch(() => {});
      },
      async flush() {
        const task = pending.get(run.id);
        try {
          await task;
        } catch {
          throw unavailable();
        } finally {
          if (pending.get(run.id) === task) pending.delete(run.id);
        }
      },
    };
  }
  return {
    async open(session, mode) {
      const run = {
        id: randomUUID(),
        creatorId: session.userId,
        groupId: session.groupId,
        mode,
        createdAt: new Date(now()).toISOString(),
      };
      try {
        await store.create(run);
      } catch {
        throw unavailable();
      }
      const scope = scopeFor(run);
      scope.emit('request_opened', { mode });
      await scope.flush();
      return run.id;
    },
    async scope(id, session, { sharedPlan = false } = {}) {
      if (
        typeof id !== 'string' ||
        !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)
      )
        throw new Problem(
          400,
          'validation',
          'Invalid request',
          'The run ID must be a UUID.',
          [{ parameter: 'X-Run-Id', detail: 'must be a UUID' }],
        );
      let run;
      try {
        run = await store.get(id);
      } catch {
        throw unavailable();
      }
      if (
        !run ||
        (!sharedPlan && run.creatorId !== session.userId) ||
        run.groupId !== session.groupId
      )
        throw new Problem(
          404,
          'not-found',
          'Not found',
          'The run is unavailable.',
        );
      return scopeFor(run);
    },
  };
}
