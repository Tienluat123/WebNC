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

test('another member cannot view, list, edit, Save or reopen an unsaved draft', async (t) => {
  const api = await servePlans(t);
  const draft = await createDraft(api);
  const other = 'synthetic-token-2';

  await problem(
    await api.request('GET', `/${draft.id}`, undefined, other),
    404,
    'not-found',
  );
  const listed = await api.request('GET', '', undefined, other);
  assert.equal(listed.status, 200);
  assert.deepEqual((await listed.json()).plans, []);
  /** @type {[string, string, object][]} */
  const forbidden = [
    [
      'PATCH',
      `/${draft.id}/candidates`,
      { revision: draft.revision, selectedPlaceIds: [], pinnedPlaceIds: [] },
    ],
    [
      'PUT',
      `/${draft.id}/schedule`,
      { revision: draft.revision, plan: createMockPlan() },
    ],
    ['POST', `/${draft.id}/save`, { revision: draft.revision }],
    ['POST', `/${draft.id}/reopen`, { revision: draft.revision }],
  ];
  for (const [method, path, body] of forbidden)
    await problem(
      await api.request(method, path, body, other),
      404,
      'not-found',
    );

  assert.equal(api.store.savedPlans.size, 0);
});

test('a user can edit the reviewed schedule and Save only the new review', async (t) => {
  const api = await servePlans(t);
  const draft = await reviewedDraft(api);
  const editedPlan = createMockPlan();
  editedPlan.days[0].stops[0].startMinute = 520;
  editedPlan.days[0].stops[0].endMinute = 580;

  const edited = await api.request('PUT', `/${draft.id}/schedule`, {
    revision: draft.revision,
    plan: editedPlan,
  });
  assert.equal(edited.status, 200);
  const review = await edited.json();
  assert.equal(review.revision, draft.revision + 1);
  assert.deepEqual(review.plan, editedPlan);

  const saved = await (
    await api.request('POST', `/${draft.id}/save`, {
      revision: review.revision,
    })
  ).json();
  assert.equal(saved.status, 'saved');
  assert.deepEqual(saved.plan, editedPlan);
});

test('the agent exposes exactly the seven read/compute/validate tools', () => {
  const names = createGeminiToolDeclarations()
    .map(({ name }) => name)
    .sort();
  assert.deepEqual(names, [
    'compute_cost',
    'get_menu',
    'get_profile',
    'get_travel_time',
    'get_weather',
    'search_places',
    'validate_plan',
  ]);
  assert.equal(
    names.some((name) => /write|share|pay|book|charge/i.test(name)),
    false,
  );
});
