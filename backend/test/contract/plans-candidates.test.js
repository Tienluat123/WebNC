import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createMockPlan } from '../../src/data/mock/dataset.js';
import {
  servePlans,
  createDraft,
  confirmedDraft,
  problem,
} from '../fixtures/plans.js';

test('POST plans creates a private candidate review with public projection and no scheduling/cost', async (t) => {
  const api = await servePlans(t);
  const draft = await createDraft(api);
  assert.deepEqual(
    Object.keys(draft).sort(),
    [
      'id',
      'revision',
      'status',
      'candidatePlaceIds',
      'selectedPlaceIds',
      'pinnedPlaceIds',
      'plan',
      'cost',
      'validation',
      'createdAt',
      'savedAt',
    ].sort(),
  );
  assert.equal(draft.status, 'candidates');
  assert.equal(draft.revision, 1);
  assert.equal(draft.candidatePlaceIds.length, 8);
  assert.deepEqual(draft.selectedPlaceIds, draft.candidatePlaceIds);
  assert.deepEqual(draft.pinnedPlaceIds, []);
  assert.equal(draft.plan, null);
  assert.equal(draft.cost, null);
  assert.equal(draft.savedAt, null);
  assert.equal(api.calls.cost, 0);
  assert.equal(api.store.savedPlans.size, 0);
});

test('draft privacy hides existence from other group members and wrong-group requests', async (t) => {
  const api = await servePlans(t);
  const draft = await createDraft(api);
  const hidden = await problem(
    await api.request('GET', `/${draft.id}`, undefined, 'synthetic-token-2'),
    404,
    'not-found',
  );
  const missing = await problem(
    await api.request(
      'GET',
      `/${randomUUID()}`,
      undefined,
      'synthetic-token-2',
    ),
    404,
    'not-found',
  );
  assert.deepEqual(hidden, missing);
  await problem(
    await api.request('GET', `/groups/another-group/plans/${draft.id}`),
    404,
    'not-found',
  );
  assert.equal((await api.request('GET', `/${draft.id}`)).status, 200);
});

test('authentication precedes body parsing; default bootstrap has no fake authenticated planner', async (t) => {
  const api = await servePlans(t);
  const response = await fetch(api.base, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{broken-private-value',
  });
  await problem(response, 401, 'unauthorized');
  await problem(
    await api.request('POST', '', {}, 'not-a-token'),
    401,
    'unauthorized',
  );
  const unconfigured = await servePlans(t, { configured: false });
  await problem(await unconfigured.request('POST', '', {}), 503, 'unavailable');
  await problem(
    await unconfigured.request('GET', `/${randomUUID()}`, undefined, null),
    401,
    'unauthorized',
  );
});

test('malformed JSON, unsupported media, oversized payloads and unknown queries are structured errors', async (t) => {
  const api = await servePlans(t);
  const headers = {
    Authorization: 'Bearer synthetic-token-1',
    'Content-Type': 'application/json',
  };
  const malformed = await problem(
    await fetch(api.base, {
      method: 'POST',
      headers,
      body: '{private-token-value',
    }),
    400,
    'validation',
  );
  assert.ok(!JSON.stringify(malformed).includes('private-token-value'));
  await problem(
    await fetch(api.base, {
      method: 'POST',
      headers: { ...headers, 'Content-Type': 'text/plain' },
      body: '{}',
    }),
    415,
    'unsupported-media',
  );
  await problem(
    await fetch(api.base, {
      method: 'POST',
      headers,
      body: JSON.stringify({ large: 'x'.repeat(270000) }),
    }),
    413,
    'content-too-large',
  );
  await problem(
    await api.request('GET', '?ownerId=private&ownerId=other'),
    400,
    'validation',
  );
  await problem(await api.request('GET', '/not-a-uuid'), 400, 'validation');
});

test('candidate boundaries reject unknown identity/total fields, duplicate IDs, count violations and unchecked places', async (t) => {
  const api = await servePlans(t);
  const ids = Array.from({ length: 8 }, (_, i) => `mock-place-${i + 1}`);
  for (const body of [
    { candidatePlaceIds: ids, userId: 'synthetic-user-2' },
    { candidatePlaceIds: ids, cost: 0 },
    { candidatePlaceIds: ids.slice(1) },
    { candidatePlaceIds: [...ids, ...ids] },
    { candidatePlaceIds: [...ids.slice(1), ids[1]] },
  ])
    await problem(await api.request('POST', '', body), 400, 'validation');
  await problem(
    await api.request('POST', '', {
      candidatePlaceIds: [...ids.slice(1), 'missing-place'],
    }),
    422,
    'plan-invalid',
  );
  const unchecked = await servePlans(t, {
    reader: {
      getPlace: async (id) => ({
        ...(await api.reader.getPlace(id)),
        checked: /** @type {true} */ (false),
      }),
    },
  });
  await problem(
    await unchecked.request('POST', '', { candidatePlaceIds: ids }),
    422,
    'plan-invalid',
  );
});

test('pin/remove persists through first confirmation; schedule cannot bypass it', async (t) => {
  const api = await servePlans(t);
  const draft = await createDraft(api);
  await problem(
    await api.request('PUT', `/${draft.id}/schedule`, {
      revision: 1,
      plan: createMockPlan(),
    }),
    409,
    'conflict',
  );
  await problem(
    await api.request('POST', `/${draft.id}/save`, { revision: 1 }),
    409,
    'conflict',
  );
  const response = await api.request('PATCH', `/${draft.id}/candidates`, {
    revision: 1,
    selectedPlaceIds: ['mock-place-1'],
    pinnedPlaceIds: ['mock-place-1'],
  });
  const selected = await response.json();
  assert.equal(response.status, 200);
  assert.equal(selected.revision, 2);
  const confirmed = await api.request('POST', `/${draft.id}/confirm`, {
    revision: 2,
  });
  assert.equal(confirmed.status, 200);
  const result = await confirmed.json();
  assert.equal(result.status, 'confirmed');
  assert.deepEqual(result.selectedPlaceIds, ['mock-place-1']);
  assert.deepEqual(result.pinnedPlaceIds, ['mock-place-1']);
  assert.equal(api.calls.cost, 0);
  await problem(
    await api.request('PATCH', `/${draft.id}/candidates`, {
      revision: 3,
      selectedPlaceIds: [],
      pinnedPlaceIds: [],
    }),
    409,
    'conflict',
  );
});

test('selection/pins and stale revisions cannot be forged or overwrite newer choices', async (t) => {
  const api = await servePlans(t);
  const draft = await createDraft(api);
  for (const body of [
    { revision: 1, selectedPlaceIds: ['mock-place-12'], pinnedPlaceIds: [] },
    {
      revision: 1,
      selectedPlaceIds: ['mock-place-1'],
      pinnedPlaceIds: ['mock-place-2'],
    },
  ])
    await problem(
      await api.request('PATCH', `/${draft.id}/candidates`, body),
      409,
      'conflict',
    );
  const empty = await api.request('PATCH', `/${draft.id}/candidates`, {
    revision: 1,
    selectedPlaceIds: [],
    pinnedPlaceIds: [],
  });
  assert.equal(empty.status, 200);
  await problem(
    await api.request('POST', `/${draft.id}/confirm`, { revision: 2 }),
    409,
    'conflict',
  );
  await problem(
    await api.request('PATCH', `/${draft.id}/candidates`, {
      revision: 1,
      selectedPlaceIds: ['mock-place-1'],
      pinnedPlaceIds: [],
    }),
    409,
    'conflict',
  );
  await problem(
    await api.request(
      'POST',
      `/${draft.id}/confirm`,
      { revision: 2 },
      'synthetic-token-2',
    ),
    404,
    'not-found',
  );
});

test('schedules must honor removed candidates and every pin', async (t) => {
  const api = await servePlans(t);
  const draft = await confirmedDraft(api);
  for (const placeId of ['mock-place-2', 'mock-place-3']) {
    const plan = createMockPlan();
    Object.assign(plan.days[0].stops[0], { placeId, items: [] });
    await problem(
      await api.request('PUT', `/${draft.id}/schedule`, {
        revision: draft.revision,
        plan,
      }),
      409,
      'conflict',
    );
  }
  assert.equal(api.store.savedPlans.size, 0);
});

test('an invented place is refused by name of the rule and leaves the draft unchanged', async (t) => {
  const api = await servePlans(t);
  const draft = await confirmedDraft(api);
  const plan = createMockPlan();
  plan.days[0].stops[0].placeId = 'invented-place';
  const rejected = await problem(
    await api.request('PUT', `/${draft.id}/schedule`, {
      revision: draft.revision,
      plan,
    }),
    422,
    'plan-invalid',
  );
  assert.deepEqual(
    rejected.errors.map(({ rule }) => rule),
    ['existence'],
  );
  assert.doesNotMatch(JSON.stringify(rejected), /invented-place/);
  const current = await (await api.request('GET', `/${draft.id}`)).json();
  assert.equal(current.revision, draft.revision);
  assert.equal(current.status, 'confirmed');
  assert.equal(api.store.savedPlans.size, 0);
});

test('twelve candidates are accepted; malformed schedule/revision updates leave the current draft intact', async (t) => {
  const api = await servePlans(t);
  const response = await api.request('POST', '', {
    candidatePlaceIds: Array.from(
      { length: 12 },
      (_, i) => `mock-place-${i + 1}`,
    ),
  });
  assert.equal(response.status, 201);
  const draft = await response.json();
  const confirmed = await (
    await api.request('POST', `/${draft.id}/confirm`, {
      revision: draft.revision,
    })
  ).json();
  for (const revision of ['2', 0, -1, 2.5])
    await problem(
      await api.request('PUT', `/${draft.id}/schedule`, {
        revision,
        plan: createMockPlan(),
      }),
      400,
      'validation',
    );
  const invalid = createMockPlan();
  Object.assign(invalid.days[0].stops[0].items[0], { priceVnd: 0 });
  await problem(
    await api.request('PUT', `/${draft.id}/schedule`, {
      revision: confirmed.revision,
      plan: invalid,
    }),
    400,
    'validation',
  );
  assert.deepEqual(
    await (await api.request('GET', `/${draft.id}`)).json(),
    confirmed,
  );
});
