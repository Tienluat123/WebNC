import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createBackend } from '../../src/bootstrap.js';
import { createMockDataReader } from '../../src/data/mock.js';
import { createMockPlan, mockSession } from '../../src/data/mock/dataset.js';
import { costFor, now } from './validator.js';

/** Test-only atomic store. The application has no default in-memory plans store. */
export function createTestPlansStore() {
  /** @type {Map<string, import('../../src/plans/types.ts').DraftRecord>} */
  const drafts = new Map();
  const savedPlans = new Map();
  return {
    savedPlans,
    async create(record) {
      if (drafts.has(record.id)) throw new Error('Duplicate test draft');
      drafts.set(record.id, structuredClone(record));
      return structuredClone(record);
    },
    async get(id) {
      return drafts.has(id) ? structuredClone(drafts.get(id)) : null;
    },
    async listSaved(groupId) {
      return structuredClone(
        [...savedPlans.values()].filter((record) => record.groupId === groupId),
      );
    },
    async updateSaved(record, expectedRevision) {
      const current = drafts.get(record.id);
      if (
        !current ||
        current.revision !== expectedRevision ||
        current.status !== 'saved'
      )
        return null;
      savedPlans.set(record.id, structuredClone(record));
      drafts.set(record.id, structuredClone(record));
      return structuredClone(record);
    },
    async compareAndSwap(record, expectedRevision) {
      const current = drafts.get(record.id);
      if (
        !current ||
        current.revision !== expectedRevision ||
        current.status === 'saved'
      )
        return null;
      if (record.status === 'saved') {
        if (savedPlans.has(record.id)) throw new Error('Duplicate final plan');
        savedPlans.set(record.id, structuredClone(record));
      }
      drafts.set(record.id, structuredClone(record));
      return structuredClone(record);
    },
  };
}

/** @param {import('node:test').TestContext} t
 * @param {{ reader?: Partial<import('../../src/contracts/types.ts').DataReader>,
 * computeCost?: import('../../src/validator/budget.js').ComputeCost,
 * reports?: Record<string, any>,
 * store?: ReturnType<typeof createTestPlansStore>, configured?: boolean }} options */
export async function servePlans(t, options = {}) {
  const baseReader = createMockDataReader();
  const group = await baseReader.getGroup(mockSession);
  const reader = {
    ...baseReader,
    getGroup: async (session) => {
      await baseReader.getGroup(session);
      return structuredClone(group);
    },
    ...options.reader,
  };
  const store = options.store ?? createTestPlansStore();
  const calls = { cost: 0 };
  const computeCost = async (plan, session) => {
    calls.cost++;
    return options.computeCost ? options.computeCost(plan, session) : costFor();
  };
  const { app } = createBackend({
    dataReader: reader,
    now,
    env: { CURSOR_SECRET: 'synthetic-plan-contract-key-at-least-32-bytes' },
    planner:
      options.configured === false
        ? undefined
        : {
            ...options.reports,
            store,
            computeCost,
            verifyToken: async (token) => {
              const match = /^synthetic-token-([1-4])$/.exec(token);
              return match ? { userId: `synthetic-user-${match[1]}` } : null;
            },
          },
  });
  const server = app.listen(0, '127.0.0.1');
  t.after(
    () =>
      new Promise((resolve, reject) => {
        server.closeAllConnections();
        server.close((error) => (error ? reject(error) : resolve(undefined)));
      }),
  );
  await once(server, 'listening');
  const address = server.address();
  assert.ok(address && typeof address === 'object');
  const origin = `http://127.0.0.1:${address.port}`;
  const base = `${origin}/groups/${mockSession.groupId}/plans`;
  return {
    base,
    store,
    reader,
    group,
    calls,
    async request(method, path = '', body, token = 'synthetic-token-1') {
      const headers = {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(['POST', 'PUT', 'PATCH'].includes(method)
          ? { 'Content-Type': 'application/json' }
          : {}),
      };
      return fetch(
        path.startsWith('/groups/') ? `${origin}${path}` : `${base}${path}`,
        {
          method,
          headers,
          body: body === undefined ? undefined : JSON.stringify(body),
        },
      );
    },
  };
}

/** @param {Pick<Awaited<ReturnType<typeof servePlans>>, 'request'>} api */
export async function createDraft(api) {
  const response = await api.request('POST', '', {
    candidatePlaceIds: Array.from(
      { length: 8 },
      (_, i) => `mock-place-${i + 1}`,
    ),
  });
  assert.equal(response.status, 201);
  return response.json();
}

/** @param {Pick<Awaited<ReturnType<typeof servePlans>>, 'request'>} api */
export async function confirmedDraft(api) {
  const draft = await createDraft(api);
  const edited = await api.request('PATCH', `/${draft.id}/candidates`, {
    revision: draft.revision,
    selectedPlaceIds: ['mock-place-1', 'mock-place-2'],
    pinnedPlaceIds: ['mock-place-1'],
  });
  assert.equal(edited.status, 200);
  const selection = await edited.json();
  const response = await api.request('POST', `/${draft.id}/confirm`, {
    revision: selection.revision,
  });
  assert.equal(response.status, 200);
  return response.json();
}

/** @param {Awaited<ReturnType<typeof servePlans>>} api */
export async function reviewedDraft(api) {
  const draft = await confirmedDraft(api);
  const response = await api.request('PUT', `/${draft.id}/schedule`, {
    revision: draft.revision,
    plan: createMockPlan(),
  });
  assert.equal(response.status, 200);
  return response.json();
}

/** @param {Response} response @param {number} status @param {string} type */
export async function problem(response, status, type) {
  assert.equal(response.status, status);
  assert.match(
    response.headers.get('content-type') || '',
    /^application\/problem\+json/,
  );
  assert.equal(response.headers.get('cache-control'), 'no-store');
  const body = await response.json();
  assert.equal(body.type, `/problems/${type}`);
  assert.equal(body.status, status);
  assert.equal(typeof body.title, 'string');
  assert.equal(typeof body.detail, 'string');
  assert.deepEqual(
    Object.keys(body).sort(),
    [
      'detail',
      ...(body.errors ? ['errors'] : []),
      'status',
      'title',
      'type',
    ].sort(),
  );
  return body;
}
