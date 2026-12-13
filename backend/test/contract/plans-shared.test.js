import test from 'node:test';
import assert from 'node:assert/strict';
import { servePlans, reviewedDraft, problem } from '../fixtures/plans.js';

test('GET plans lists only saved schedules, for current group members', async (t) => {
  const api = await servePlans(t);
  const draft = await reviewedDraft(api);
  assert.deepEqual(await (await api.request('GET')).json(), { plans: [] });
  const saved = await (
    await api.request('POST', `/${draft.id}/save`, {
      revision: draft.revision,
    })
  ).json();

  const response = await api.request('GET', '', undefined, 'synthetic-token-2');
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.deepEqual(await response.json(), {
    plans: [
      {
        id: saved.id,
        savedAt: saved.savedAt,
        dates: saved.plan.days.map((day) => day.date),
        stopCount: saved.plan.days.flatMap((day) => day.stops).length,
        totalVnd: saved.cost.totalVnd,
      },
    ],
  });
});

test('GET plans hides the list from anonymous users and other groups', async (t) => {
  const api = await servePlans(t);
  await problem(
    await api.request('GET', '', undefined, null),
    401,
    'unauthorized',
  );
  await problem(
    await api.request('GET', '/groups/another-group/plans'),
    404,
    'not-found',
  );
});
