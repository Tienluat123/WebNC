import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createBackend } from '../../src/bootstrap.js';
import { createMockDataReader } from '../../src/data/mock.js';
import { createMockPlan, mockSession } from '../../src/data/mock/dataset.js';
import { createTestPlansStore, problem } from '../fixtures/plans.js';
import { now } from '../fixtures/validator.js';
import { runAgent } from '../../src/agent/index.js';

const privateText =
  'synthetic-private-name private@example.invalid synthetic-private-key';
const plan = createMockPlan();
const days = plan.days.map(
  ({ date, startPlaceId, startMinute, endMinute }) => ({
    date,
    startPlaceId,
    startMinute,
    endMinute,
  }),
);
// The proposal starts at a checked place; the schedule can start at a matrix-only origin.
const proposalRequest = { ...days[0], startPlaceId: 'mock-place-1' };
const candidates = Array.from({ length: 8 }, (_, i) => `mock-place-${i + 1}`);

async function serve(t, { failModel = false, failStore = false } = {}) {
  const reader = createMockDataReader();
  const profile = await reader.getProfile(mockSession);
  const runs = new Map();
  const events = [];
  const stdout = [];
  const requests = [];
  const plans = createTestPlansStore();
  let time = now();
  let scheduleCalls = 0;
  const runStore = {
    async create(record) {
      runs.set(record.id, structuredClone(record));
    },
    async get(id) {
      return structuredClone(runs.get(id) ?? null);
    },
    async append(entry) {
      if (failStore) throw Error(privateText);
      events.push(structuredClone(entry));
    },
  };
  const backend = createBackend({
    env: { CURSOR_SECRET: 'synthetic-run-contract-key-at-least-32-bytes' },
    dataReader: reader,
    now: () => time,
    planner: {
      store: plans,
      runStore,
      writeEvent: (line) => stdout.push(JSON.parse(line)),
      verifyToken: async (token) =>
        /^synthetic-[12]$/.test(token)
          ? {
              userId:
                token === 'synthetic-1'
                  ? mockSession.userId
                  : 'synthetic-user-2',
            }
          : null,
      model: {
        model: failModel ? privateText : 'synthetic',
        async generate(request) {
          requests.push(request);
          if (failModel)
            throw Object.assign(Error(privateText), {
              status: 429,
              code: privateText,
            });
          let value;
          if (request.system.includes('Build a plan')) {
            scheduleCalls++;
            const schedule = structuredClone(plan);
            if (scheduleCalls <= 2)
              schedule.days[0].stops[0].items[0].quantity = 100;
            value = { plan: schedule };
          } else {
            value = {
              candidates: candidates.map((placeId) => ({
                placeId,
                score: 8,
                reason: privateText,
                timeOfDay: 'morning',
                memberScores: profile.members.map(({ memberRef }) => ({
                  memberRef,
                  score: 8,
                  reason: privateText,
                })),
              })),
            };
          }
          return {
            text: JSON.stringify(value),
            usageMetadata: {
              promptTokenCount: 100,
              candidatesTokenCount: 20,
              thoughtsTokenCount: 3,
            },
            providerRequestAttempts: 1,
            privateText,
          };
        },
      },
    },
  });
  const server = backend.app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(async () => {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
    await backend.close();
  });
  const base = `http://127.0.0.1:${server.address().port}/groups/${mockSession.groupId}/plans`;
  return {
    events,
    stdout,
    requests,
    plans,
    runs,
    advance(ms) {
      time += ms;
    },
    /** @param {string} method @param {string} path @param {unknown} body
     * @param {{token?: string, runId?: string}} options */
    call(method, path, body, { token = 'synthetic-1', runId } = {}) {
      return fetch(base + path, {
        method,
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...(runId ? { 'X-Run-Id': runId } : {}),
        },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      });
    },
  };
}

async function open(api, mode) {
  const response = await api.call('POST', '/runs', { mode });
  assert.equal(response.status, 201);
  assert.match(response.headers.get('content-type'), /^application\/json/);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  const body = await response.json();
  assert.deepEqual(Object.keys(body), ['runId']);
  assert.match(body.runId, /^[0-9a-f-]{36}$/);
  return body.runId;
}

async function confirm(api, draft) {
  const selected = await (
    await api.call('PATCH', `/${draft.id}/candidates`, {
      revision: draft.revision,
      selectedPlaceIds: ['mock-place-1', 'mock-place-2'],
      pinnedPlaceIds: ['mock-place-1'],
    })
  ).json();
  const response = await api.call('POST', `/${draft.id}/confirm`, {
    revision: selected.revision,
  });
  assert.equal(response.status, 200);
  return response.json();
}

test('one AI run records ordered model/tool/repair/validator/edit/Save events without private content', async (t) => {
  const api = await serve(t);
  const runId = await open(api, 'ai');
  const proposal = await api.call('POST', '/propose', proposalRequest, {
    runId,
  });
  assert.equal(proposal.status, 201);
  let draft = (await proposal.json()).draft;
  assert.equal(draft.runId, runId);
  draft = await confirm(api, draft);
  const generated = await api.call('POST', `/${draft.id}/generate`, {
    revision: draft.revision,
    days,
  });
  assert.equal(generated.status, 200);
  draft = (await generated.json()).draft;
  assert.equal(draft.validation.valid, true);
  const edited = await api.call('PUT', `/${draft.id}/schedule`, {
    revision: draft.revision,
    plan,
  });
  assert.equal(edited.status, 200);
  draft = await edited.json();
  const body = { revision: draft.revision };
  const saved = await api.call('POST', `/${draft.id}/save`, body);
  assert.equal(saved.status, 200);
  assert.equal((await saved.json()).runId, runId);
  assert.equal((await api.call('POST', `/${draft.id}/save`, body)).status, 200);
  assert.equal(api.events[0].event, 'request_opened');
  assert.equal(api.events.at(-1).event, 'plan_saved');
  assert.equal(
    api.events.filter(({ event }) => event === 'plan_saved').length,
    1,
  );
  const repair = api.events.findIndex(({ event }) => event === 'repair_round');
  assert.ok(repair > 0);
  assert.ok(
    api.events
      .slice(0, repair)
      .some(
        ({ event, metrics }) => event === 'validator_run' && !metrics.valid,
      ),
  );
  assert.ok(
    api.events
      .slice(repair)
      .some(({ event, metrics }) => event === 'validator_run' && metrics.valid),
  );
  assert.deepEqual(
    api.events
      .filter(({ event }) => event === 'schedule_edited')
      .map(({ metrics }) => metrics.source),
    ['ai', 'manual'],
  );
  assert.deepEqual(api.stdout, api.events);
  for (const event of api.events) {
    assert.deepEqual(Object.keys(event).sort(), [
      'event',
      'level',
      'metrics',
      'runId',
      'service',
      'time',
    ]);
    assert.equal(event.runId, runId);
    assert.equal(event.service, 'planner');
    assert.ok(Number.isFinite(Date.parse(event.time)));
  }
  const measured = api.events.find(
    ({ event }) => event === 'model_call',
  ).metrics;
  assert.equal(measured.inputTokens, 100);
  assert.equal(measured.outputTokens, 20);
  assert.equal(measured.thinkingTokens, 3);
  const finalTools = api.events.filter(
    ({ event, metrics }) =>
      event === 'tool_call' &&
      ['validate_plan', 'compute_cost'].includes(metrics.tool),
  );
  assert.ok(finalTools.length >= 2);
  assert.ok(finalTools.every(({ metrics }) => metrics.source === 'backend'));
  assert.equal(api.plans.savedPlans.size, 1);
  for (const forbidden of [
    privateText,
    'private@example.invalid',
    mockSession.userId,
    mockSession.groupId,
    'systemInstruction',
    'contents',
    'args',
  ])
    assert.equal(JSON.stringify(api.events).includes(forbidden), false);
  assert.equal(JSON.stringify(api.requests).includes(runId), false);
});

test('manual measurement starts when the form opens, before selecting or creating a draft', async (t) => {
  const api = await serve(t);
  const runId = await open(api, 'manual');
  assert.equal(api.plans.savedPlans.size, 0);
  assert.deepEqual(
    api.events.map(({ event }) => event),
    ['request_opened'],
  );
  api.advance(25_000);
  const response = await api.call(
    'POST',
    '',
    { candidatePlaceIds: candidates },
    { runId },
  );
  assert.equal(response.status, 201);
  let draft = await confirm(api, await response.json());
  draft = await (
    await api.call('PUT', `/${draft.id}/schedule`, {
      revision: draft.revision,
      plan,
    })
  ).json();
  assert.equal(
    (await api.call('POST', `/${draft.id}/save`, { revision: draft.revision }))
      .status,
    200,
  );
  assert.equal(api.events.at(-1).metrics.elapsedMs, 25_000);
  assert.equal(api.events[0].metrics.mode, 'manual');
  assert.equal(api.requests.length, 0);
  assert.notEqual(await open(api, 'manual'), runId);
});

test('run creation and binding enforce auth, strict schema and creator ownership before model calls', async (t) => {
  const api = await serve(t);
  await problem(
    await api.call('POST', '/runs', { mode: 'ai' }, { token: '' }),
    401,
    'unauthorized',
  );
  for (const body of [
    { mode: 'other' },
    { mode: 'ai', userId: privateText },
    {},
  ])
    await problem(await api.call('POST', '/runs', body), 400, 'validation');
  const runId = await open(api, 'ai');
  await problem(
    await api.call('POST', '/propose', proposalRequest, {
      token: 'synthetic-2',
      runId,
    }),
    404,
    'not-found',
  );
  await problem(
    await api.call('POST', '/propose', proposalRequest, {
      runId: 'not-a-uuid',
    }),
    400,
    'validation',
  );
  await problem(
    await api.call('POST', '/propose', proposalRequest, {
      runId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    }),
    404,
    'not-found',
  );
  assert.equal(api.requests.length, 0);
  assert.equal(api.events.length, 1);
});

test('provider errors and unknown model labels cannot put raw private strings into event logs', async (t) => {
  const api = await serve(t, { failModel: true });
  const runId = await open(api, 'ai');
  await problem(
    await api.call('POST', '/propose', proposalRequest, { runId }),
    503,
    'unavailable',
  );
  const model = api.events.find(({ event }) => event === 'model_call');
  assert.ok(model);
  assert.equal(model.metrics.ok, false);
  assert.equal(model.metrics.model, 'unknown');
  assert.equal(model.metrics.error, 'provider');
  assert.equal(model.metrics.status, 429);
  assert.equal(model.metrics.inputTokens, null);
  assert.deepEqual(api.stdout, api.events);
  assert.equal(JSON.stringify(api.events).includes(privateText), false);
});

test('event persistence failures are explicit redacted 503 responses', async (t) => {
  const api = await serve(t, { failStore: true });
  const body = await problem(
    await api.call('POST', '/runs', { mode: 'manual' }),
    503,
    'unavailable',
  );
  assert.equal(JSON.stringify(body).includes(privateText), false);
  assert.equal(api.events.length, 0);
  assert.equal(api.requests.length, 0);
});

test('boundary rule refusals and a blocked Save are traced without recording edits or a successful Save', async (t) => {
  const api = await serve(t);
  const runId = await open(api, 'manual');
  let draft = await confirm(
    api,
    await (
      await api.call('POST', '', { candidatePlaceIds: candidates }, { runId })
    ).json(),
  );
  for (const [placeId, status, rule] of /** @type {const} */ ([
    ['missing-place', 422, 'existence'],
    ['mock-place-3', 409, 'selection'],
  ])) {
    const invalid = structuredClone(plan);
    invalid.days[0].stops[0].placeId = placeId;
    const before = api.events.length;
    await problem(
      await api.call('PUT', `/${draft.id}/schedule`, {
        revision: draft.revision,
        plan: invalid,
      }),
      status,
      status === 422 ? 'plan-invalid' : 'conflict',
    );
    assert.equal(api.events.length, before + 1);
    assert.equal(api.events.at(-1).event, 'validator_run');
    assert.equal(api.events.at(-1).metrics.valid, false);
    assert.deepEqual(api.events.at(-1).metrics.rules, [rule]);
  }
  const overBudget = structuredClone(plan);
  overBudget.days[0].stops[0].items[0].quantity = 100;
  draft = await (
    await api.call('PUT', `/${draft.id}/schedule`, {
      revision: draft.revision,
      plan: overBudget,
    })
  ).json();
  await problem(
    await api.call('POST', `/${draft.id}/save`, { revision: draft.revision }),
    422,
    'plan-invalid',
  );
  assert.equal(api.events.at(-1).event, 'validator_run');
  assert.equal(api.events.at(-1).metrics.phase, 'save');
  assert.ok(api.events.at(-1).metrics.rules.includes('budget'));
  assert.equal(
    api.events.some(({ event }) => event === 'plan_saved'),
    false,
  );
  assert.equal(api.plans.savedPlans.size, 0);
});

test('rejected tool schemas and actual limits are logged without recording arguments', async () => {
  const events = [];
  const result = await runAgent({
    tools: {},
    model: {
      generate: async () => ({
        functionCalls: [{ name: privateText, args: { email: privateText } }],
      }),
    },
    request: {},
    limits: { maxToolCalls: 1 },
    observe: (event, metrics) => events.push({ event, metrics }),
  });
  assert.equal(result.status, 'limited');
  const tool = events.find(({ event }) => event === 'tool_call');
  assert.ok(tool);
  assert.equal(tool.metrics.tool, 'unknown');
  assert.equal(tool.metrics.schemaValid, false);
  assert.equal(tool.metrics.ok, false);
  assert.equal(events.at(-1).event, 'run_limited');
  assert.equal(events.at(-1).metrics.reason, 'tool-limit');
  assert.equal(JSON.stringify(events).includes(privateText), false);
});

test('a pending model timeout records a failed call and actual timeout limit', async () => {
  const events = [];
  const result = await runAgent({
    tools: {},
    model: { generate: () => new Promise(() => {}) },
    request: {},
    limits: { timeoutMs: 20 },
    observe: (event, metrics) => events.push({ event, metrics }),
  });
  assert.equal(result.stopReason, 'timeout');
  assert.deepEqual(
    events.map(({ event }) => event),
    ['model_call', 'run_limited'],
  );
  assert.equal(events[0].metrics.error, 'timeout');
  assert.equal(events[0].metrics.ok, false);
  assert.equal(events[1].metrics.reason, 'timeout');
});
