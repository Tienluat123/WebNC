import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createBackend } from '../../src/bootstrap.js';
import { createMockDataReader } from '../../src/data/mock.js';
import { createMockPlan, mockSession } from '../../src/data/mock/dataset.js';
import {
  createTestPlansStore,
  createDraft,
  confirmedDraft,
  problem,
} from '../fixtures/plans.js';
import { now } from '../fixtures/validator.js';

async function serve(t, model) {
  const store = createTestPlansStore();
  let modelCalls = 0;
  const requests = [];
  const backend = createBackend({
    env: { CURSOR_SECRET: 'synthetic-generated-plan-key-at-least-32-bytes' },
    dataReader: createMockDataReader(),
    now,
    planner: {
      store,
      verifyToken: async (token) =>
        token === 'synthetic-token-1'
          ? { userId: mockSession.userId }
          : token === 'synthetic-token-2'
            ? { userId: 'synthetic-user-2' }
            : null,
      ...(model
        ? {
            model: {
              generate: async (request) => {
                modelCalls++;
                requests.push(request);
                return model.generate(request);
              },
            },
          }
        : {}),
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
    store,
    requests,
    get modelCalls() {
      return modelCalls;
    },
    async request(method, path = '', body, token = 'synthetic-token-1') {
      return fetch(`${base}${path}`, {
        method,
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
    },
  };
}
const plan = createMockPlan();
const days = plan.days.map(
  ({ date, startPlaceId, startMinute, endMinute }) => ({
    date,
    startPlaceId,
    startMinute,
    endMinute,
  }),
);
const model = { generate: async () => ({ text: JSON.stringify({ plan }) }) };

test('generated schedules use real backend cost and stay private until explicit, idempotent Save', async (t) => {
  const api = await serve(t, model);
  const draft = await confirmedDraft(api);
  const response = await api.request('POST', `/${draft.id}/generate`, {
    revision: draft.revision,
    days,
  });
  assert.equal(response.status, 200);
  assert.match(response.headers.get('content-type'), /^application\/json/);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  const generated = await response.json();
  assert.equal(generated.warning, null);
  assert.equal(generated.draft.status, 'review');
  assert.equal(generated.draft.validation.valid, true);
  assert.equal(generated.draft.cost.totalVnd, 40000);
  assert.equal(api.store.savedPlans.size, 0);
  assert.equal(
    JSON.stringify(api.requests).includes(mockSession.userId),
    false,
  );
  assert.equal(
    JSON.stringify(api.requests).includes(mockSession.groupId),
    false,
  );
  await problem(
    await api.request('GET', `/${draft.id}`, undefined, 'synthetic-token-2'),
    404,
    'not-found',
  );
  const body = { revision: generated.draft.revision };
  const saved = await (
    await api.request('POST', `/${draft.id}/save`, body)
  ).json();
  assert.equal(saved.status, 'saved');
  assert.deepEqual(
    await (await api.request('POST', `/${draft.id}/save`, body)).json(),
    saved,
  );
  assert.equal(api.store.savedPlans.size, 1);
});

test('generation rejects missing auth, another creator, unconfirmed/stale drafts and private input before calling a model', async (t) => {
  const api = await serve(t, model);
  const candidate = await createDraft(api);
  const url = `/${candidate.id}/generate`;
  await problem(
    await api.request('POST', url, { revision: candidate.revision, days }, ''),
    401,
    'unauthorized',
  );
  await problem(
    await api.request(
      'POST',
      url,
      { revision: candidate.revision, days },
      'synthetic-token-2',
    ),
    404,
    'not-found',
  );
  await problem(
    await api.request('POST', url, { revision: candidate.revision, days }),
    409,
    'conflict',
  );
  await problem(
    await api.request('POST', url, {
      revision: candidate.revision,
      days,
      userId: 'caller',
    }),
    400,
    'validation',
  );
  const draft = await confirmedDraft(api);
  await problem(
    await api.request('POST', `/${draft.id}/generate`, {
      revision: draft.revision - 1,
      days,
    }),
    409,
    'conflict',
  );
  assert.equal(api.modelCalls, 0);
});

test('missing and failed model dependencies return redacted errors without changing the draft', async (t) => {
  for (const supplied of [
    undefined,
    {
      generate: async () => {
        throw Error('synthetic-private-provider-detail');
      },
    },
  ]) {
    const api = await serve(t, supplied);
    const draft = await confirmedDraft(api);
    const body = await problem(
      await api.request('POST', `/${draft.id}/generate`, {
        revision: draft.revision,
        days,
      }),
      503,
      'unavailable',
    );
    assert.equal(
      JSON.stringify(body).includes('synthetic-private-provider-detail'),
      false,
    );
    assert.equal(
      (await (await api.request('GET', `/${draft.id}`)).json()).revision,
      draft.revision,
    );
    assert.equal(api.store.savedPlans.size, 0);
  }
});

test('repair exhaustion returns a private invalid review and warning; Save revalidates and rejects it', async (t) => {
  const invalid = structuredClone(plan);
  invalid.days[0].stops[0].items[0].quantity = 100;
  const api = await serve(t, {
    generate: async () => ({ text: JSON.stringify({ plan: invalid }) }),
  });
  const draft = await confirmedDraft(api);
  const response = await api.request('POST', `/${draft.id}/generate`, {
    revision: draft.revision,
    days,
  });
  assert.equal(response.status, 200);
  const generated = await response.json();
  assert.match(generated.warning, /sửa lịch 2 lần/);
  assert.equal(generated.draft.validation.valid, false);
  // Stops, then items, then two repairs: scheduling takes two model turns.
  assert.equal(api.modelCalls, 4);
  await problem(
    await api.request('POST', `/${draft.id}/save`, {
      revision: generated.draft.revision,
    }),
    422,
    'plan-invalid',
  );
  assert.equal(api.store.savedPlans.size, 0);
});

test('an unreadable schedule is reported as such, not as a reached limit', async (t) => {
  const api = await serve(t, {
    generate: async () => ({ text: 'not a schedule' }),
  });
  const draft = await confirmedDraft(api);
  const response = await api.request('POST', `/${draft.id}/generate`, {
    revision: draft.revision,
    days,
  });
  assert.equal(response.status, 200);
  const generated = await response.json();
  assert.match(generated.warning, /không trả về được lịch/);
  assert.doesNotMatch(generated.warning, /90 giây|12 lần|bản nháp/);
  assert.equal(generated.preview, null);
  assert.equal(generated.draft.revision, draft.revision);
});

test('a limited draft missing a pin is an unreviewed private preview, not a stored schedule', async (t) => {
  const incomplete = structuredClone(plan);
  incomplete.days[0].stops[0].placeId = 'mock-place-2';
  incomplete.days[0].stops[0].items.forEach((item) => {
    item.itemId = 'mock-place-2-item-1';
  });
  const api = await serve(t, {
    generate: async () => ({ text: JSON.stringify({ plan: incomplete }) }),
  });
  const draft = await confirmedDraft(api);
  const response = await api.request('POST', `/${draft.id}/generate`, {
    revision: draft.revision,
    days,
  });
  assert.equal(response.status, 200);
  const generated = await response.json();
  assert.ok(generated.warning);
  assert.deepEqual(generated.preview, incomplete);
  assert.equal(generated.draft.revision, draft.revision);
  assert.equal(generated.draft.status, 'confirmed');
  assert.equal(generated.draft.plan, null);
  await problem(
    await api.request('POST', `/${draft.id}/save`, {
      revision: draft.revision,
    }),
    409,
    'conflict',
  );
  assert.equal(api.store.savedPlans.size, 0);
});
