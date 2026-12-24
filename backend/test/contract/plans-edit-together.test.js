import test from 'node:test';
import assert from 'node:assert/strict';
import { createMockDataReader } from '../../src/data/mock.js';
import { createMockPlan } from '../../src/data/mock/dataset.js';
import {
  servePlans,
  reviewedDraft,
  createDraft,
  problem,
} from '../fixtures/plans.js';

const TOKEN_2 = 'synthetic-token-2';
const OUTSIDER = 'synthetic-token-3';

/** Reader where synthetic-user-3 is not in the group. */
function readerWithOutsider() {
  const { getGroup } = createMockDataReader();
  return {
    getGroup: async (session) => {
      if (session.userId === 'synthetic-user-3')
        throw Object.assign(new Error('Not a member.'), {
          code: 'GROUP_ACCESS_DENIED',
        });
      return getGroup({ ...session, userId: 'synthetic-user-1' });
    },
  };
}

/** A saved schedule, plus a way to build an edit that moves the first stop. */
async function savedPlan(t, options) {
  const api = await servePlans(t, options);
  const draft = await reviewedDraft(api);
  const saved = await (
    await api.request('POST', `/${draft.id}/save`, { revision: draft.revision })
  ).json();
  const moved = (startMinute) => {
    const plan = createMockPlan();
    plan.days[0].stops[0].startMinute = startMinute;
    plan.days[0].stops[0].endMinute = startMinute + 60;
    return plan;
  };
  const edit = (revision, plan, token) =>
    api.request('PUT', `/${saved.id}/shared`, { revision, plan }, token);
  return { api, saved, moved, edit };
}

test('a member edits a shared schedule and every member sees the new revision', async (t) => {
  const { api, saved, moved, edit } = await savedPlan(t);
  const response = await edit(saved.revision, moved(540), TOKEN_2);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  const edited = await response.json();
  assert.deepEqual(
    Object.keys(edited).sort(),
    ['id', 'revision', 'status', 'plan', 'cost', 'savedAt'].sort(),
  );
  assert.equal(edited.revision, saved.revision + 1);
  assert.equal(edited.status, 'saved');
  assert.equal(edited.savedAt, saved.savedAt);
  assert.equal(edited.plan.days[0].stops[0].startMinute, 540);
  for (const token of ['synthetic-token-1', TOKEN_2])
    assert.deepEqual(
      await (await api.request('GET', `/${saved.id}`, undefined, token)).json(),
      edited,
    );
});

test('two members editing from the same revision: the second is refused and the first edit survives', async (t) => {
  const { api, saved, moved, edit } = await savedPlan(t);
  const first = await (
    await edit(saved.revision, moved(540), 'synthetic-token-1')
  ).json();

  const late = await edit(saved.revision, moved(600), TOKEN_2);
  assert.equal(late.status, 409);
  assert.match(late.headers.get('content-type') || '', /problem\+json/);
  const body = await late.json();
  assert.equal(body.type, '/problems/conflict');
  // The loser is shown what the other person saved, so nothing is lost silently.
  assert.deepEqual(body.current, first);
  assert.equal(body.current.plan.days[0].stops[0].startMinute, 540);

  // "Keep the last save, drop the other" would leave 600 here.
  const stored = await (await api.request('GET', `/${saved.id}`)).json();
  assert.deepEqual(stored, first);
  assert.equal(api.store.savedPlans.get(saved.id).revision, first.revision);
  assert.equal(
    api.store.savedPlans.get(saved.id).plan.days[0].stops[0].startMinute,
    540,
  );
});

test('simultaneous edits from one revision: exactly one wins, none is overwritten', async (t) => {
  const { api, saved, moved, edit } = await savedPlan(t);
  const responses = await Promise.all([
    edit(saved.revision, moved(540), 'synthetic-token-1'),
    edit(saved.revision, moved(600), TOKEN_2),
  ]);
  assert.deepEqual(responses.map((r) => r.status).sort(), [200, 409]);
  const winner = await (
    responses.find((r) => r.status === 200) ?? responses[0]
  ).json();
  const loser = await responses.find((r) => r.status === 409)?.json();
  assert.deepEqual(loser.current, winner);
  assert.deepEqual(
    await (await api.request('GET', `/${saved.id}`)).json(),
    winner,
  );
});

test('after a refusal the editor can retry from the latest revision', async (t) => {
  const { saved, moved, edit } = await savedPlan(t);
  const first = await (await edit(saved.revision, moved(540))).json();
  const refused = await (
    await edit(saved.revision, moved(600), TOKEN_2)
  ).json();
  const retry = await edit(refused.current.revision, moved(600), TOKEN_2);
  assert.equal(retry.status, 200);
  const second = await retry.json();
  assert.equal(second.revision, first.revision + 1);
  assert.equal(second.plan.days[0].stops[0].startMinute, 600);
});

test('an edit that breaks a rule is refused with its rule and is not stored', async (t) => {
  const { api, saved, moved, edit } = await savedPlan(t);
  const response = await edit(saved.revision, moved(730)); // Crosses the midday closure.
  const body = await problem(response, 422, 'plan-invalid');
  assert.ok(body.errors.length > 0);
  assert.equal(typeof body.errors[0].rule, 'string');
  assert.deepEqual(
    await (await api.request('GET', `/${saved.id}`)).json(),
    saved,
  );
  const unknown = createMockPlan();
  unknown.days[0].stops[0].placeId = 'invented-place';
  const invented = await problem(
    await edit(saved.revision, unknown),
    422,
    'plan-invalid',
  );
  assert.equal(invented.errors[0].rule, 'existence');
  assert.deepEqual(
    await (await api.request('GET', `/${saved.id}`)).json(),
    saved,
  );
});

test('only current group members may edit, and only saved schedules', async (t) => {
  const { api, saved, moved, edit } = await savedPlan(t, {
    reader: readerWithOutsider(),
  });
  await problem(
    await edit(saved.revision, moved(540), OUTSIDER),
    404,
    'not-found',
  );
  await problem(
    await edit(saved.revision, moved(540), null),
    401,
    'unauthorized',
  );
  const draft = await createDraft(api);
  await problem(
    await api.request('PUT', `/${draft.id}/shared`, {
      revision: draft.revision,
      plan: moved(540),
    }),
    409,
    'conflict',
  );
  // Another member must not learn that someone else's draft exists.
  await problem(
    await api.request(
      'PUT',
      `/${draft.id}/shared`,
      { revision: draft.revision, plan: moved(540) },
      TOKEN_2,
    ),
    404,
    'not-found',
  );
  assert.deepEqual(
    await (await api.request('GET', `/${saved.id}`)).json(),
    saved,
  );
});

test('the edit body is strict', async (t) => {
  const { saved, moved, api } = await savedPlan(t);
  for (const body of [
    { plan: moved(540) },
    { revision: saved.revision },
    { revision: 0, plan: moved(540) },
    { revision: saved.revision, plan: moved(540), userId: 'someone' },
  ])
    await problem(
      await api.request('PUT', `/${saved.id}/shared`, body),
      400,
      'validation',
    );
});

test('shared edits by any member are recorded in the original run', async (t) => {
  const runs = new Map();
  const events = [];
  const { api, saved, moved, edit } = await savedPlan(t, {
    reader: readerWithOutsider(),
    reports: {
      runStore: {
        create: async (run) => void runs.set(run.id, run),
        get: async (id) => runs.get(id) ?? null,
        append: async (event) => void events.push(event),
      },
      writeEvent: () => {},
    },
  });
  const [run] = runs.values();
  assert.equal(run.creatorId, 'synthetic-user-1');
  const since = async (work) => {
    const start = events.length;
    const response = await work();
    return {
      status: response.status,
      added: events.slice(start).map(({ event, runId, metrics }) => {
        assert.equal(runId, run.id);
        assert.doesNotMatch(JSON.stringify(metrics), /synthetic-user/);
        const { durationMs, ...rest } = metrics;
        assert.equal(event === 'validator_run', Number.isFinite(durationMs));
        return [event, rest];
      }),
    };
  };
  const passed = [
    'validator_run',
    { phase: 'review', valid: true, violations: 0, rules: [] },
  ];

  assert.deepEqual(
    await since(() => edit(saved.revision, moved(540), TOKEN_2)),
    {
      status: 200,
      added: [
        passed,
        ['schedule_edited', { revision: saved.revision + 1, source: 'manual' }],
      ],
    },
  );
  // A stale edit is refused before validation and stores no event.
  assert.deepEqual(await since(() => edit(saved.revision, moved(600))), {
    status: 409,
    added: [],
  });
  assert.deepEqual(
    await since(() => edit(saved.revision + 1, moved(600), OUTSIDER)),
    { status: 404, added: [] },
  );
  const invented = moved(600);
  invented.days[0].stops[0].placeId = 'invented-place';
  assert.deepEqual(
    await since(() => edit(saved.revision + 1, invented, TOKEN_2)),
    {
      status: 422,
      added: [
        [
          'validator_run',
          {
            phase: 'review',
            valid: false,
            violations: 1,
            rules: ['existence'],
          },
        ],
      ],
    },
  );
  // Reading a run's scope directly stays limited to its creator.
  const reuse = await fetch(api.base, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${TOKEN_2}`,
      'Content-Type': 'application/json',
      'X-Run-Id': run.id,
    },
    body: JSON.stringify({
      candidatePlaceIds: Array.from(
        { length: 8 },
        (_, i) => `mock-place-${i + 1}`,
      ),
    }),
  });
  await problem(reuse, 404, 'not-found');
});
