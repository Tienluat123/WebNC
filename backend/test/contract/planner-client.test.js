import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createPlannerClient,
  PlanApiError,
  getPlannerPlace,
} from '../../../frontend/src/api/plans.ts';
import { createMockPlan } from '../../src/data/mock/dataset.js';
import { servePlans } from '../fixtures/plans.js';

const session = {
  userId: 'synthetic-user-1',
  groupId: 'synthetic-group-1',
  accessToken: 'synthetic-token-1',
  memberRefs: ['member-1', 'member-2', 'member-3', 'member-4'],
};

test('browser planner client sends the authenticated confirmation/review/Save flow through HTTP', async (t) => {
  const api = await servePlans(t);
  const realFetch = globalThis.fetch;
  const requests = [];
  globalThis.fetch = (url, options) => {
    requests.push({ url, options });
    return realFetch(new URL(String(url), api.base), options);
  };
  t.after(() => {
    globalThis.fetch = realFetch;
  });
  const client = createPlannerClient(session);
  const created = await client.create(
    Array.from({ length: 8 }, (_, i) => `mock-place-${i + 1}`),
  );
  const selected = await client.updateCandidates(
    created.id,
    created.revision,
    ['mock-place-1'],
    ['mock-place-1'],
  );
  const confirmed = await client.confirm(selected.id, selected.revision);
  assert.equal(api.store.savedPlans.size, 0);
  const reviewed = await client.review(
    confirmed.id,
    confirmed.revision,
    createMockPlan(),
  );
  assert.equal(reviewed.status, 'review');
  assert.equal(api.store.savedPlans.size, 0);
  const saved = await client.save(reviewed.id, reviewed.revision);
  assert.equal(saved.status, 'saved');
  assert.equal(api.store.savedPlans.size, 1);
  assert.deepEqual(await client.get(saved.id), saved);
  assert.deepEqual(JSON.parse(requests[4].options.body), {
    revision: reviewed.revision,
  });
  for (const { options } of requests)
    assert.equal(options.headers.Authorization, 'Bearer synthetic-token-1');
  for (const { options } of requests.filter(({ options }) => options.body)) {
    const body = JSON.parse(options.body);
    for (const field of [
      'userId',
      'groupId',
      'accessToken',
      'cost',
      'totalVnd',
      'validation',
    ])
      assert.equal(field in body, false);
  }
});

test('planner client preserves rule errors and rejects malformed or unexpected success responses', async (t) => {
  const realFetch = globalThis.fetch;
  t.after(() => {
    globalThis.fetch = realFetch;
  });
  const client = createPlannerClient(session);
  globalThis.fetch = async () =>
    Response.json(
      {
        detail: 'Budget exceeded.',
        errors: [{ rule: 'budget', detail: 'Lowest cap exceeded.' }],
      },
      { status: 422 },
    );
  await assert.rejects(
    client.save('draft', 4),
    (error) =>
      error instanceof PlanApiError &&
      error.status === 422 &&
      error.issues[0].rule === 'budget',
  );
  globalThis.fetch = async () => Response.json({ status: 'saved', plan: null });
  await assert.rejects(client.save('draft', 4), /đúng định dạng/);
  globalThis.fetch = async () =>
    new Response('<html>Unexpected proxy response</html>', { status: 200 });
  await assert.rejects(client.get('draft'), /đúng định dạng/);
  globalThis.fetch = async () =>
    Response.json({
      id: 'draft',
      revision: 1,
      status: 'candidates',
      candidatePlaceIds: Array.from({ length: 8 }, (_, i) => `place-${i}`),
      selectedPlaceIds: [],
      pinnedPlaceIds: [],
      plan: null,
      cost: null,
      validation: null,
      createdAt: '2026-12-01T00:00:00Z',
      savedAt: null,
    });
  await assert.rejects(client.save('draft', 1), /không khớp/);
});

test('planner detail client requires real matching menu/price data rather than inventing it', async (t) => {
  const realFetch = globalThis.fetch;
  t.after(() => {
    globalThis.fetch = realFetch;
  });
  const signal = new AbortController().signal;
  globalThis.fetch = async () => new Response(null, { status: 404 });
  await assert.rejects(getPlannerPlace('place-1', signal));
  const place = {
    id: 'place-1',
    name: 'Synthetic place',
    type: 'cafe',
    district: 'district-1',
    priceLevel: 1,
    ticketPriceVnd: 0,
    menu: [{ id: 'item-1', name: 'Synthetic item', priceVnd: 10000 }],
  };
  globalThis.fetch = async () => Response.json(place);
  assert.deepEqual(await getPlannerPlace('place-1', signal), place);
  await assert.rejects(getPlannerPlace('another-place', signal));
  globalThis.fetch = async () =>
    Response.json({ ...place, menu: [{ ...place.menu[0], priceVnd: -1 }] });
  await assert.rejects(getPlannerPlace('place-1', signal));
});

test('planner client reopens a reviewed draft back to candidate review', async (t) => {
  const api = await servePlans(t);
  const realFetch = globalThis.fetch;
  globalThis.fetch = (url, options) =>
    realFetch(new URL(String(url), api.base), options);
  t.after(() => {
    globalThis.fetch = realFetch;
  });
  const client = createPlannerClient(session);
  const created = await client.create(
    Array.from({ length: 8 }, (_, i) => `mock-place-${i + 1}`),
  );
  const confirmed = await client.confirm(created.id, created.revision);
  const reviewed = await client.review(
    confirmed.id,
    confirmed.revision,
    createMockPlan(),
  );
  const reopened = await client.reopen(reviewed.id, reviewed.revision);
  assert.ok(reopened.status === 'candidates' && reviewed.status === 'review');
  assert.equal(reopened.plan, null);
  assert.deepEqual(reopened.selectedPlaceIds, reviewed.selectedPlaceIds);
  await assert.rejects(
    client.reopen(reopened.id, reopened.revision),
    (error) => {
      assert.ok(error instanceof PlanApiError);
      assert.equal(error.status, 409);
      return true;
    },
  );
  assert.equal(api.store.savedPlans.size, 0);
});
