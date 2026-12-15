import test from 'node:test';
import assert from 'node:assert/strict';
import { createMockPlan } from '../../src/data/mock/dataset.js';
import {
  servePlans,
  createDraft,
  confirmedDraft,
  reviewedDraft,
  problem,
} from '../fixtures/plans.js';

const reopen = (api, draft, revision = draft.revision, token) =>
  api.request('POST', `/${draft.id}/reopen`, { revision }, token);

test('reopen returns a reviewed draft to candidate review and drops its schedule', async (t) => {
  const api = await servePlans(t);
  const reviewed = await reviewedDraft(api);
  assert.equal(reviewed.status, 'review');
  assert.ok(reviewed.plan);
  const response = await reopen(api, reviewed);
  assert.equal(response.status, 200);
  const reopened = await response.json();
  assert.equal(reopened.status, 'candidates');
  assert.equal(reopened.revision, reviewed.revision + 1);
  assert.deepEqual(reopened.candidatePlaceIds, reviewed.candidatePlaceIds);
  assert.deepEqual(reopened.selectedPlaceIds, ['mock-place-1', 'mock-place-2']);
  assert.deepEqual(reopened.pinnedPlaceIds, ['mock-place-1']);
  assert.equal(reopened.plan, null);
  assert.equal(reopened.cost, null);
  assert.equal(reopened.validation, null);
  assert.equal(reopened.savedAt, null);
  assert.equal(api.store.savedPlans.size, 0);
});

test('a confirmed draft without a schedule can also be reopened', async (t) => {
  const api = await servePlans(t);
  const confirmed = await confirmedDraft(api);
  const response = await reopen(api, confirmed);
  assert.equal(response.status, 200);
  assert.equal((await response.json()).status, 'candidates');
});

test('after reopen nothing is scheduled or saved until the user confirms again', async (t) => {
  const api = await servePlans(t);
  const reviewed = await reviewedDraft(api);
  const reopened = await (await reopen(api, reviewed)).json();
  const { revision } = reopened;
  await problem(
    await api.request('PUT', `/${reopened.id}/schedule`, {
      revision,
      plan: createMockPlan(),
    }),
    409,
    'conflict',
  );
  await problem(
    await api.request('POST', `/${reopened.id}/save`, { revision }),
    409,
    'conflict',
  );
  await problem(
    await api.request('POST', `/${reopened.id}/generate`, {
      revision,
      days: createMockPlan().days.map((day) => {
        const window = { ...day };
        delete window.stops;
        return window;
      }),
    }),
    409,
    'conflict',
  );
  assert.equal(api.store.savedPlans.size, 0);

  // A new selection replaces the old one: a removed place stays out.
  const edited = await api.request('PATCH', `/${reopened.id}/candidates`, {
    revision,
    selectedPlaceIds: ['mock-place-1', 'mock-place-3'],
    pinnedPlaceIds: ['mock-place-3'],
  });
  assert.equal(edited.status, 200);
  const selection = await edited.json();
  const confirmed = await api.request('POST', `/${reopened.id}/confirm`, {
    revision: selection.revision,
  });
  assert.equal(confirmed.status, 200);
  const again = await confirmed.json();
  assert.equal(again.status, 'confirmed');
  assert.deepEqual(again.pinnedPlaceIds, ['mock-place-3']);
  const removed = createMockPlan();
  Object.assign(removed.days[0].stops[0], {
    placeId: 'mock-place-2',
    items: [],
  });
  await problem(
    await api.request('PUT', `/${again.id}/schedule`, {
      revision: again.revision,
      plan: removed,
    }),
    409,
    'conflict',
  );
});

test('reopen is refused for candidate and saved drafts, stale revisions and other members', async (t) => {
  const api = await servePlans(t);
  const fresh = await createDraft(api);
  await problem(await reopen(api, fresh), 409, 'conflict');

  const reviewed = await reviewedDraft(api);
  await problem(
    await reopen(api, reviewed, reviewed.revision - 1),
    409,
    'conflict',
  );
  await problem(
    await reopen(api, reviewed, reviewed.revision, 'synthetic-token-2'),
    404,
    'not-found',
  );
  const unchanged = await (await api.request('GET', `/${reviewed.id}`)).json();
  assert.equal(unchanged.status, 'review');
  assert.equal(unchanged.revision, reviewed.revision);

  const saved = await api.request('POST', `/${reviewed.id}/save`, {
    revision: reviewed.revision,
  });
  assert.equal(saved.status, 200);
  const shared = await saved.json();
  await problem(await reopen(api, shared), 409, 'conflict');
  await problem(
    await reopen(api, shared, shared.revision, 'synthetic-token-2'),
    404,
    'not-found',
  );
  assert.equal(api.store.savedPlans.size, 1);
});

test('reopen accepts only a strict revision body', async (t) => {
  const api = await servePlans(t);
  const reviewed = await reviewedDraft(api);
  for (const body of [
    {},
    { revision: '2' },
    { revision: reviewed.revision, plan: null },
    { revision: reviewed.revision, userId: 'synthetic-user-2' },
  ])
    await problem(
      await api.request('POST', `/${reviewed.id}/reopen`, body),
      400,
      'validation',
    );
  await problem(
    await api.request(
      'POST',
      `/${reviewed.id}/reopen`,
      {
        revision: reviewed.revision,
      },
      null,
    ),
    401,
    'unauthorized',
  );
});
