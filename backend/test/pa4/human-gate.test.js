import test from 'node:test';
import assert from 'node:assert/strict';
import { createGeminiToolDeclarations } from '../../src/agent/index.js';
import { createMockPlan } from '../../src/data/mock/dataset.js';
import {
  confirmedDraft,
  createDraft,
  problem,
  reviewedDraft,
  servePlans,
} from '../fixtures/plans.js';

test('a schedule and Save are refused before candidate confirmation', async (t) => {
  const api = await servePlans(t);
  const draft = await createDraft(api);

  await problem(
    await api.request('PUT', `/${draft.id}/schedule`, {
      revision: draft.revision,
      plan: createMockPlan(),
    }),
    409,
    'conflict',
  );
  await problem(
    await api.request('POST', `/${draft.id}/save`, {
      revision: draft.revision,
    }),
    409,
    'conflict',
  );
  assert.equal(api.store.savedPlans.size, 0);
});

test('Save refuses an invalid reviewed schedule and keeps it private', async (t) => {
  const api = await servePlans(t);
  const draft = await confirmedDraft(api);
  const plan = createMockPlan();
  plan.days[0].stops[0].endMinute = 750;

  const review = await (
    await api.request('PUT', `/${draft.id}/schedule`, {
      revision: draft.revision,
      plan,
    })
  ).json();
  assert.equal(review.validation.valid, false);
  const rejected = await problem(
    await api.request('POST', `/${draft.id}/save`, {
      revision: review.revision,
    }),
    422,
    'plan-invalid',
  );
  assert.ok(rejected.errors.length > 0);
  assert.equal(api.store.savedPlans.size, 0);
});

test("an outsider cannot Save another member's reviewed schedule", async (t) => {
  const api = await servePlans(t);
  const draft = await reviewedDraft(api);

  await problem(
    await api.request(
      'POST',
      `/${draft.id}/save`,
      { revision: draft.revision },
      'synthetic-token-2',
    ),
    404,
    'not-found',
  );
  assert.equal(api.store.savedPlans.size, 0);
});

test('Save requires authentication even with a valid reviewed schedule', async (t) => {
  const api = await servePlans(t);
  const draft = await reviewedDraft(api);

  await problem(
    await api.request(
      'POST',
      `/${draft.id}/save`,
      { revision: draft.revision },
      null,
    ),
    401,
    'unauthorized',
  );
  assert.equal(api.store.savedPlans.size, 0);
});
