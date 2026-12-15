import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createBackend } from '../../src/bootstrap.js';
import { createMockDataReader } from '../../src/data/mock.js';
import { createMockPlan, mockSession } from '../../src/data/mock/dataset.js';
import { createTestPlansStore, problem } from '../fixtures/plans.js';
import { now } from '../fixtures/validator.js';

const request = {
  date: '2026-12-01',
  startPlaceId: 'mock-place-1',
  startMinute: 480,
  endMinute: 1080,
};
async function serve(t, mutate) {
  const store = createTestPlansStore();
  const reader = createMockDataReader();
  const profile = await reader.getProfile(mockSession);
  let calls = 0;
  const candidateIds = Array.from(
    { length: 8 },
    (_, i) => `mock-place-${i + 1}`,
  );
  const model = {
    generate: async ({ system, contents }) => {
      calls++;
      assert.equal(
        JSON.stringify(contents).includes(mockSession.userId),
        false,
      );
      assert.equal(
        JSON.stringify(contents).includes(mockSession.groupId),
        false,
      );
      if (system.includes('Build a plan')) {
        const plan = createMockPlan();
        plan.days[0].startPlaceId = request.startPlaceId;
        return { text: JSON.stringify({ plan }) };
      }
      const candidates = candidateIds.map((placeId, i) => ({
        placeId,
        score: 8,
        reason: 'Matches checked type and interests.',
        timeOfDay: i < 4 ? 'morning' : 'afternoon',
        memberScores: profile.members.map((member) => ({
          memberRef: member.memberRef,
          score: 8,
          reason: 'Matches the member interests.',
        })),
      }));
      mutate?.(candidates);
      return { text: JSON.stringify({ candidates }) };
    },
  };
  const backend = createBackend({
    env: { CURSOR_SECRET: 'synthetic-proposal-http-key-at-least-32-bytes' },
    dataReader: reader,
    now,
    planner: {
      store,
      model,
      verifyToken: async (token) =>
        token === 'synthetic-1'
          ? { userId: mockSession.userId }
          : token === 'synthetic-2'
            ? { userId: 'synthetic-user-2' }
            : null,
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
    get calls() {
      return calls;
    },
    async call(method, path, body, token = 'synthetic-1') {
      return fetch(base + path, {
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

test('proposals persist private scores/frame and shared tool state, then require confirmation and Save', async (t) => {
  const api = await serve(t);
  const response = await api.call('POST', '/propose', request);
  assert.equal(response.status, 201);
  assert.match(response.headers.get('content-type'), /^application\/json/);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  const { draft } = await response.json();
  assert.equal(draft.status, 'candidates');
  assert.equal(draft.plan, null);
  assert.equal(draft.proposal.candidates.length, 8);
  assert.equal(draft.proposal.candidates[0].memberScores.length, 4);
  assert.equal('agentState' in draft, false);
  assert.equal((await api.store.get(draft.id)).agentState.toolCalls, 3);
  assert.equal(api.store.savedPlans.size, 0);
  assert.deepEqual(await (await api.call('GET', `/${draft.id}`)).json(), draft);
  await problem(
    await api.call('GET', `/${draft.id}`, undefined, 'synthetic-2'),
    404,
    'not-found',
  );
  const days = [{ ...request, userId: 'private-selector' }];
  await problem(
    await api.call('POST', `/${draft.id}/generate`, {
      revision: draft.revision,
      days,
    }),
    400,
    'validation',
  );
  const window = {
    date: request.date,
    startPlaceId: request.startPlaceId,
    startMinute: request.startMinute,
    endMinute: request.endMinute,
  };
  await problem(
    await api.call('POST', `/${draft.id}/generate`, {
      revision: draft.revision,
      days: [window],
    }),
    409,
    'conflict',
  );
  const selected = await (
    await api.call('PATCH', `/${draft.id}/candidates`, {
      revision: draft.revision,
      selectedPlaceIds: ['mock-place-1', 'mock-place-2'],
      pinnedPlaceIds: ['mock-place-1'],
    })
  ).json();
  const confirmed = await (
    await api.call('POST', `/${draft.id}/confirm`, {
      revision: selected.revision,
    })
  ).json();
  const generated = await (
    await api.call('POST', `/${draft.id}/generate`, {
      revision: confirmed.revision,
      days: [window],
    })
  ).json();
  assert.equal(generated.draft.status, 'review');
  assert.equal(generated.draft.validation.valid, true);
  assert.equal(api.store.savedPlans.size, 0);
  const saved = await (
    await api.call('POST', `/${draft.id}/save`, {
      revision: generated.draft.revision,
    })
  ).json();
  assert.equal(saved.status, 'saved');
  assert.equal('proposal' in saved, false);
  assert.equal(api.store.savedPlans.size, 1);
});

test('proposal auth/body/filter failures call no model and create no draft', async (t) => {
  const api = await serve(t);
  await problem(
    await api.call('POST', '/propose', request, ''),
    401,
    'unauthorized',
  );
  await problem(
    await api.call('POST', '/propose', { ...request, userId: 'caller' }),
    400,
    'validation',
  );
  await problem(
    await api.call('POST', '/propose', { ...request, endMinute: 100 }),
    422,
    'plan-invalid',
  );
  await problem(
    await api.call('POST', '/propose', { ...request, type: 'unknown-type' }),
    422,
    'plan-invalid',
  );
  assert.equal(api.calls, 0);
  assert.equal(api.store.savedPlans.size, 0);
});

test('a proposal may cover several days and keeps the end date', async (t) => {
  const api = await serve(t);
  const response = await api.call('POST', '/propose', {
    ...request,
    endDate: '2026-12-03',
  });
  assert.equal(response.status, 201);
  const { draft } = await response.json();
  assert.equal(draft.proposal.request.endDate, '2026-12-03');
  assert.equal(draft.proposal.request.date, request.date);
});

test('an end date before the start or over seven days is refused before any model call', async (t) => {
  const api = await serve(t);
  for (const endDate of ['2026-11-30', '2026-12-08'])
    await problem(
      await api.call('POST', '/propose', { ...request, endDate }),
      422,
      'plan-invalid',
    );
  await problem(
    await api.call('POST', '/propose', { ...request, endDate: 'tomorrow' }),
    400,
    'validation',
  );
  assert.equal(api.calls, 0);
  assert.equal(api.store.savedPlans.size, 0);
});

test('duplicate or incomplete member scoring is rejected without silently inventing scores', async (t) => {
  for (const mutate of [
    (c) => {
      c[1] = c[0];
    },
    (c) => {
      c[0].memberScores.pop();
    },
  ]) {
    const api = await serve(t, mutate);
    await problem(
      await api.call('POST', '/propose', request),
      502,
      'agent-result',
    );
    assert.equal(api.store.savedPlans.size, 0);
  }
});
