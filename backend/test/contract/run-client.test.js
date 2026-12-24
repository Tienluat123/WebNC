import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createBackend } from '../../src/bootstrap.js';
import { createMockDataReader } from '../../src/data/mock.js';
import { createMockPlan, mockSession } from '../../src/data/mock/dataset.js';
import { createTestPlansStore } from '../fixtures/plans.js';
import { now } from '../fixtures/validator.js';
import { createPlannerClient } from '../../../frontend/src/api/plans.ts';

test('browser client opens a manual run and preserves its ID through real HTTP review and Save', async (t) => {
  const runs = new Map();
  const events = [];
  const backend = createBackend({
    env: { CURSOR_SECRET: 'synthetic-run-client-key-at-least-32-bytes' },
    dataReader: createMockDataReader(),
    now,
    planner: {
      store: createTestPlansStore(),
      verifyToken: async () => ({ userId: mockSession.userId }),
      runStore: {
        async create(record) {
          runs.set(record.id, structuredClone(record));
        },
        async get(id) {
          return runs.get(id) ?? null;
        },
        async append(event) {
          events.push(structuredClone(event));
        },
      },
      writeEvent: () => {},
    },
  });
  const server = backend.app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const origin = `http://127.0.0.1:${server.address().port}`;
  const realFetch = globalThis.fetch;
  const requests = [];
  globalThis.fetch = (url, options) => {
    requests.push({ url, options });
    return realFetch(new URL(String(url), origin), options);
  };
  t.after(async () => {
    globalThis.fetch = realFetch;
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
    await backend.close();
  });
  const session = {
    ...mockSession,
    accessToken: 'synthetic-client',
    memberRefs: ['member-1', 'member-2', 'member-3', 'member-4'],
  };
  const runId = await createPlannerClient(session).openRun('manual');
  const client = createPlannerClient(session, runId);
  let draft = await client.create(
    Array.from({ length: 8 }, (_, i) => `mock-place-${i + 1}`),
  );
  assert.equal(draft.runId, runId);
  draft = await client.confirm(draft.id, draft.revision);
  draft = await client.review(draft.id, draft.revision, createMockPlan());
  const saved = await client.save(draft.id, draft.revision);
  assert.equal(saved.runId, runId);
  assert.equal((await client.get(saved.id)).runId, runId);
  assert.equal(requests[1].options.headers['X-Run-Id'], runId);
  assert.equal(events[0].metrics.mode, 'manual');
  assert.equal(events.at(-1).event, 'plan_saved');
  globalThis.fetch = async () =>
    Response.json({ runId, private: 'synthetic-field' });
  await assert.rejects(
    createPlannerClient(session).openRun('manual'),
    /đúng định dạng/,
  );
});
