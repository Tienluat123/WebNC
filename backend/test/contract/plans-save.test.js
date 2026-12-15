import test from 'node:test';
import assert from 'node:assert/strict';
import { createMockDataReader } from '../../src/data/mock.js';
import { createMockPlan } from '../../src/data/mock/dataset.js';
import {
  servePlans,
  reviewedDraft,
  confirmedDraft,
  createDraft,
  problem,
} from '../fixtures/plans.js';
import { costFor, everyoneChooses } from '../fixtures/validator.js';

test('review is private; Save shares exactly the reviewed schedule/cost with current group members', async (t) => {
  let calls = 0;
  const api = await servePlans(t, {
    computeCost: () => {
      const cost = costFor();
      // PostgreSQL JSONB may return the same values in another property order.
      if (++calls === 2)
        cost.perMember = cost.perMember.map(({ memberRef, amountVnd }) => ({
          amountVnd,
          memberRef,
        }));
      return cost;
    },
  });
  const draft = await reviewedDraft(api);
  assert.equal(draft.status, 'review');
  assert.equal(draft.validation.valid, true);
  assert.equal(draft.cost.totalVnd, 40000);
  await problem(
    await api.request('GET', `/${draft.id}`, undefined, 'synthetic-token-2'),
    404,
    'not-found',
  );
  assert.equal(api.store.savedPlans.size, 0);
  const response = await api.request('POST', `/${draft.id}/save`, {
    revision: draft.revision,
  });
  assert.equal(response.status, 200);
  assert.match(
    response.headers.get('content-type') || '',
    /^application\/json/,
  );
  assert.equal(response.headers.get('cache-control'), 'no-store');
  const saved = await response.json();
  assert.deepEqual(
    Object.keys(saved).sort(),
    ['id', 'revision', 'status', 'plan', 'cost', 'savedAt'].sort(),
  );
  assert.equal(saved.status, 'saved');
  assert.deepEqual(saved.plan, draft.plan);
  assert.deepEqual(saved.cost, draft.cost);
  assert.equal(api.store.savedPlans.size, 1);
  assert.equal(api.calls.cost, 2); // One computation in review and one in final validation.
  const member = await api.request(
    'GET',
    `/${draft.id}`,
    undefined,
    'synthetic-token-2',
  );
  assert.equal(member.status, 200);
  assert.deepEqual(await member.json(), saved);
});

test('two concurrent Saves and subsequent retries return one stable final plan', async (t) => {
  const api = await servePlans(t);
  const draft = await reviewedDraft(api);
  const responses = await Promise.all(
    [1, 2].map(() =>
      api.request('POST', `/${draft.id}/save`, { revision: draft.revision }),
    ),
  );
  assert.deepEqual(
    responses.map((response) => response.status),
    [200, 200],
  );
  const [first, second] = await Promise.all(
    responses.map((response) => response.json()),
  );
  assert.deepEqual(first, second);
  assert.equal(api.store.savedPlans.size, 1);
  const retry = await api.request('POST', `/${draft.id}/save`, {
    revision: first.revision,
  });
  assert.equal(retry.status, 200);
  assert.deepEqual(await retry.json(), first);
  await problem(
    await api.request('POST', `/${draft.id}/save`, { revision: 1 }),
    409,
    'conflict',
  );
  await problem(
    await api.request(
      'POST',
      `/${draft.id}/save`,
      { revision: first.revision },
      'synthetic-token-2',
    ),
    404,
    'not-found',
  );
});

test('saved plans reject edits and candidate reconfirmation', async (t) => {
  const api = await servePlans(t);
  const draft = await reviewedDraft(api);
  const saved = await (
    await api.request('POST', `/${draft.id}/save`, { revision: draft.revision })
  ).json();
  await problem(
    await api.request('PUT', `/${draft.id}/schedule`, {
      revision: saved.revision,
      plan: createMockPlan(),
    }),
    409,
    'conflict',
  );
  await problem(
    await api.request('POST', `/${draft.id}/confirm`, {
      revision: saved.revision,
    }),
    409,
    'conflict',
  );
  assert.deepEqual(
    await (await api.request('GET', `/${draft.id}`)).json(),
    saved,
  );
});

test('manually edited invalid schedules remain private and cannot pass Save', async (t) => {
  const api = await servePlans(t);
  const draft = await confirmedDraft(api);
  const plan = createMockPlan();
  plan.days[0].stops[0].endMinute = 750; // Cross the midday closure.
  const edited = await api.request('PUT', `/${draft.id}/schedule`, {
    revision: draft.revision,
    plan,
  });
  assert.equal(edited.status, 200);
  const review = await edited.json();
  assert.equal(review.validation.valid, false);
  assert.ok(
    review.validation.violations.some(({ rule }) => rule === 'opening-hours'),
  );
  const rejected = await problem(
    await api.request('POST', `/${draft.id}/save`, {
      revision: review.revision,
    }),
    422,
    'plan-invalid',
  );
  assert.ok(rejected.errors.some(({ rule }) => rule === 'opening-hours'));
  assert.equal(api.store.savedPlans.size, 0);
  await problem(
    await api.request('GET', `/${draft.id}`, undefined, 'synthetic-token-2'),
    404,
    'not-found',
  );
  const repaired = await api.request('PUT', `/${draft.id}/schedule`, {
    revision: review.revision,
    plan: createMockPlan(),
  });
  assert.equal(repaired.status, 200);
  const fixed = await repaired.json();
  assert.equal(
    (
      await api.request('POST', `/${draft.id}/save`, {
        revision: fixed.revision,
      })
    ).status,
    200,
  );
});

test('invalid item references have no invented cost and are rejected again at Save', async (t) => {
  const api = await servePlans(t);
  const draft = await confirmedDraft(api);
  const plan = createMockPlan();
  plan.days[0].stops[0].items[0].itemId = 'missing-item';
  const response = await api.request('PUT', `/${draft.id}/schedule`, {
    revision: draft.revision,
    plan,
  });
  assert.equal(response.status, 200);
  const review = await response.json();
  assert.equal(review.cost, null);
  assert.equal(api.calls.cost, 0);
  await problem(
    await api.request('POST', `/${draft.id}/save`, {
      revision: review.revision,
    }),
    422,
    'plan-invalid',
  );
  assert.equal(api.calls.cost, 0);
  assert.equal(api.store.savedPlans.size, 0);
});

test('lowered caps after a valid review are enforced by the final backend validator', async (t) => {
  const api = await servePlans(t);
  const draft = await reviewedDraft(api);
  api.group.members[0].capVnd = 9999;
  const rejected = await problem(
    await api.request('POST', `/${draft.id}/save`, {
      revision: draft.revision,
    }),
    422,
    'plan-invalid',
  );
  assert.ok(rejected.errors.some(({ rule }) => rule === 'budget'));
  assert.equal(api.store.savedPlans.size, 0);
});

test('fresh opening-hours and matrix data are rechecked at Save', async (t) => {
  for (const rule of ['opening-hours', 'travel-gap']) {
    const reader = createMockDataReader();
    let changed = false;
    const api = await servePlans(t, {
      reader: {
        getPlace: async (id) => {
          const place = await reader.getPlace(id);
          if (changed && rule === 'opening-hours')
            place.openingHours.forEach((day) => {
              day.intervals = [];
            });
          return place;
        },
        getTravelTime: async (from, to) =>
          changed && rule === 'travel-gap'
            ? 31
            : reader.getTravelTime(from, to),
      },
    });
    const draft = await reviewedDraft(api);
    changed = true;
    const rejected = await problem(
      await api.request('POST', `/${draft.id}/save`, {
        revision: draft.revision,
      }),
      422,
      'plan-invalid',
    );
    assert.ok(rejected.errors.some((error) => error.rule === rule));
    assert.equal(api.store.savedPlans.size, 0);
  }
});

test('fresh rain forecast is rechecked at Save for an outdoor schedule', async (t) => {
  const reader = createMockDataReader();
  let rainy = false;
  const api = await servePlans(t, {
    reader: {
      getWeather: async (date) => {
        const forecast = await reader.getWeather(date);
        if (rainy)
          forecast.hourly.forEach((hour) => {
            hour.rainProbabilityPercent = 80;
          });
        return forecast;
      },
    },
  });
  const draft = await createDraft(api);
  const selected = await (
    await api.request('PATCH', `/${draft.id}/candidates`, {
      revision: draft.revision,
      selectedPlaceIds: ['mock-place-3'],
      pinnedPlaceIds: ['mock-place-3'],
    })
  ).json();
  const confirmed = await (
    await api.request('POST', `/${draft.id}/confirm`, {
      revision: selected.revision,
    })
  ).json();
  const plan = createMockPlan();
  Object.assign(plan.days[0].stops[0], {
    placeId: 'mock-place-3',
    items: everyoneChooses('mock-place-3'),
  });
  const review = await (
    await api.request('PUT', `/${draft.id}/schedule`, {
      revision: confirmed.revision,
      plan,
    })
  ).json();
  assert.equal(review.validation.valid, true);
  rainy = true;
  const rejected = await problem(
    await api.request('POST', `/${draft.id}/save`, {
      revision: review.revision,
    }),
    422,
    'plan-invalid',
  );
  assert.ok(rejected.errors.some(({ rule }) => rule === 'rain'));
});

test('changed spending requires a new review; alias ordering alone does not', async (t) => {
  let amount = 10000;
  let reverse = false;
  const api = await servePlans(t, {
    computeCost: () => {
      const cost = costFor(amount);
      if (reverse) cost.perMember.reverse();
      return cost;
    },
  });
  const draft = await reviewedDraft(api);
  amount = 11000;
  await problem(
    await api.request('POST', `/${draft.id}/save`, {
      revision: draft.revision,
    }),
    409,
    'conflict',
  );
  assert.equal(api.store.savedPlans.size, 0);
  const review = await (
    await api.request('PUT', `/${draft.id}/schedule`, {
      revision: draft.revision,
      plan: createMockPlan(),
    })
  ).json();
  reverse = true;
  assert.equal(
    (
      await api.request('POST', `/${draft.id}/save`, {
        revision: review.revision,
      })
    ).status,
    200,
  );
});

test('Save rejects caller totals, validation flags and unreviewed replacement plans', async (t) => {
  const api = await servePlans(t);
  const draft = await reviewedDraft(api);
  for (const extra of [
    { totalVnd: 0 },
    { validation: { valid: true } },
    { plan: createMockPlan() },
    { userId: 'synthetic-user-2' },
  ])
    await problem(
      await api.request('POST', `/${draft.id}/save`, {
        revision: draft.revision,
        ...extra,
      }),
      400,
      'validation',
    );
  assert.equal(api.store.savedPlans.size, 0);
});

test('an edit winning during Save validation prevents an older schedule from being shared', async (t) => {
  let pause = false;
  let release = () => {};
  let entered = () => {};
  const waiting = new Promise((resolve) => {
    release = () => resolve(undefined);
  });
  const started = new Promise((resolve) => {
    entered = () => resolve(undefined);
  });
  const api = await servePlans(t, {
    computeCost: async () => {
      if (pause) {
        entered();
        await waiting;
      }
      return costFor();
    },
  });
  const draft = await reviewedDraft(api);
  pause = true;
  const saving = api.request('POST', `/${draft.id}/save`, {
    revision: draft.revision,
  });
  await started;
  pause = false;
  const plan = createMockPlan();
  plan.days[0].stops[0].endMinute = 600;
  const edit = await api.request('PUT', `/${draft.id}/schedule`, {
    revision: draft.revision,
    plan,
  });
  release();
  assert.equal(edit.status, 200);
  await problem(await saving, 409, 'conflict');
  assert.equal(api.store.savedPlans.size, 0);
  const current = await (await api.request('GET', `/${draft.id}`)).json();
  assert.equal(current.plan.days[0].stops[0].endMinute, 600);
});

test('unexpected store errors are redacted and cannot share a schedule', async (t) => {
  const api = await servePlans(t);
  const draft = await reviewedDraft(api);
  api.store.get = async () => {
    throw new Error('private-database-password');
  };
  const rejected = await problem(
    await api.request('POST', `/${draft.id}/save`, {
      revision: draft.revision,
    }),
    500,
    'internal',
  );
  assert.equal(rejected.detail, 'The request could not be completed.');
  assert.ok(!JSON.stringify(rejected).includes('private-database-password'));
  assert.equal(api.store.savedPlans.size, 0);
});

test('a failed cost dependency at Save is a redacted 503 and leaves the draft private', async (t) => {
  let failed = false;
  const api = await servePlans(t, {
    computeCost: () => {
      if (failed) throw new Error('private-provider-credential');
      return costFor();
    },
  });
  const draft = await reviewedDraft(api);
  failed = true;
  const response = await problem(
    await api.request('POST', `/${draft.id}/save`, {
      revision: draft.revision,
    }),
    503,
    'unavailable',
  );
  assert.ok(!JSON.stringify(response).includes('private-provider-credential'));
  assert.equal(api.store.savedPlans.size, 0);
  await problem(
    await api.request('GET', `/${draft.id}`, undefined, 'synthetic-token-2'),
    404,
    'not-found',
  );
});
