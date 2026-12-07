import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createBackend } from '../../src/bootstrap.js';
import { createMockDataReader } from '../../src/data/mock.js';
import { createMockPlan } from '../../src/data/mock/dataset.js';

async function startApp(t) {
  let currentUser = 'synthetic-user-1';
  const auth = {
    async getUser() {
      return { id: currentUser, email: `${currentUser}@example.test` };
    },
  };
  const { app } = createBackend({
    dataReader: createMockDataReader(),
    auth,
    env: { CURSOR_SECRET: 'synthetic-plans-api-key-at-least-32-bytes' },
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
  return {
    base: `http://127.0.0.1:${address.port}`,
    authUser: (value) => {
      currentUser = value;
    },
  };
}

function candidates() {
  return Array.from({ length: 8 }, (_, index) => ({
    placeId: `mock-place-${index + 1}`,
    score: 8,
    reason: 'Matches the checked request data.',
  }));
}

const headers = {
  authorization: 'Bearer synthetic-access-token-123456',
  'content-type': 'application/json',
};

test('plans API enforces both confirmations and duplicate-save protection', async (t) => {
  const { base, authUser } = await startApp(t);
  const create = await fetch(`${base}/plans/drafts`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      groupId: 'synthetic-group-1',
      candidates: candidates(),
    }),
  });
  assert.equal(create.status, 201);
  const draft = await create.json();

  const patch = await fetch(
    `${base}/plans/drafts/${draft.draftId}/candidates`,
    {
      method: 'PATCH',
      headers,
      body: JSON.stringify({
        pinnedPlaceIds: ['mock-place-1'],
        removedPlaceIds: ['mock-place-8'],
      }),
    },
  );
  assert.equal(patch.status, 200);

  const confirm = await fetch(
    `${base}/plans/drafts/${draft.draftId}/candidates/confirm`,
    {
      method: 'POST',
      headers,
      body: JSON.stringify({ confirmedPlaceIds: ['mock-place-1'] }),
    },
  );
  assert.equal(confirm.status, 200);
  assert.equal((await confirm.json()).status, 'schedule-review');

  const plan = createMockPlan();
  const schedule = await fetch(
    `${base}/plans/drafts/${draft.draftId}/schedule`,
    {
      method: 'PUT',
      headers,
      body: JSON.stringify({ plan }),
    },
  );
  assert.equal(schedule.status, 200);
  const review = await schedule.json();
  assert.equal(review.validation.valid, true);
  assert.equal(review.cost.totalVnd, 40000);

  const firstSave = await fetch(`${base}/plans/drafts/${draft.draftId}/save`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ plan }),
  });
  assert.equal(firstSave.status, 201);
  const saved = await firstSave.json();
  assert.equal(saved.duplicate, false);

  const secondSave = await fetch(`${base}/plans/drafts/${draft.draftId}/save`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ plan }),
  });
  assert.equal(secondSave.status, 200);
  const duplicate = await secondSave.json();
  assert.equal(duplicate.duplicate, true);
  assert.equal(duplicate.savedPlanId, saved.savedPlanId);

  const changedPlan = structuredClone(plan);
  changedPlan.days[0].stops[0].endMinute = 600;
  const changedSave = await fetch(
    `${base}/plans/drafts/${draft.draftId}/save`,
    {
      method: 'POST',
      headers,
      body: JSON.stringify({ plan: changedPlan }),
    },
  );
  assert.equal(changedSave.status, 409);

  authUser('synthetic-user-2');
  const privateDraft = await fetch(`${base}/plans/drafts/${draft.draftId}`, {
    headers,
  });
  assert.equal(privateDraft.status, 404);
  const sharedPlan = await fetch(`${base}/plans/${saved.savedPlanId}`, {
    headers,
  });
  assert.equal(sharedPlan.status, 200);
  assert.equal((await sharedPlan.json()).status, 'saved');
});

test('plans API rejects an invalid schedule during Save with rule details', async (t) => {
  const { base } = await startApp(t);
  const create = await fetch(`${base}/plans/drafts`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      groupId: 'synthetic-group-1',
      candidates: candidates(),
    }),
  });
  const draft = await create.json();
  await fetch(`${base}/plans/drafts/${draft.draftId}/candidates/confirm`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ confirmedPlaceIds: ['mock-place-1'] }),
  });
  const invalid = createMockPlan();
  invalid.days[0].stops[0].startMinute = 1200;
  invalid.days[0].stops[0].endMinute = 1300;
  const response = await fetch(`${base}/plans/drafts/${draft.draftId}/save`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ plan: invalid }),
  });
  assert.equal(response.status, 422);
  const body = await response.json();
  assert.ok(body.errors.some(({ rule }) => rule === 'opening-hours'));
});
