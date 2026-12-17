import test from 'node:test';
import assert from 'node:assert/strict';
import { createMockDataReader } from '../../src/data/mock.js';
import { problem, reviewedDraft, servePlans } from '../fixtures/plans.js';

/** Plans API where the named users are not in the group.
 * @param {import('node:test').TestContext} t @param {Set<string>} outsiders */
async function serveWithOutsiders(t, outsiders) {
  const { getGroup } = createMockDataReader();
  return servePlans(t, {
    reader: {
      getGroup: async (session) => {
        if (outsiders.has(session.userId))
          throw Object.assign(new Error('Not a member.'), {
            code: 'GROUP_ACCESS_DENIED',
          });
        return getGroup({ ...session, userId: 'synthetic-user-1' });
      },
    },
  });
}

test('a saved schedule is open to the group and closed to everybody else', async (t) => {
  const api = await serveWithOutsiders(t, new Set(['synthetic-user-3']));
  const draft = await reviewedDraft(api);
  const saved = await api.request('POST', `/${draft.id}/save`, {
    revision: draft.revision,
  });
  assert.equal(saved.status, 200);

  const member = 'synthetic-token-2';
  const outsider = 'synthetic-token-3';
  const read = (token) => api.request('GET', `/${draft.id}`, undefined, token);
  assert.equal((await read(member)).status, 200);
  await problem(await read(outsider), 404, 'not-found');
  await problem(
    await api.request('GET', '', undefined, outsider),
    404,
    'not-found',
  );
});

test('an outsider cannot start a plan in the group', async (t) => {
  const api = await serveWithOutsiders(t, new Set(['synthetic-user-3']));
  const body = {
    candidatePlaceIds: Array.from(
      { length: 8 },
      (_, i) => `mock-place-${i + 1}`,
    ),
  };
  // The same request works for a member, so only the group check refuses it.
  assert.equal((await api.request('POST', '', body)).status, 201);
  await problem(
    await api.request('POST', '', body, 'synthetic-token-3'),
    404,
    'not-found',
  );
});

test('a creator who is no longer in the group cannot Save the draft', async (t) => {
  const outsiders = new Set();
  const api = await serveWithOutsiders(t, outsiders);
  const draft = await reviewedDraft(api);
  outsiders.add('synthetic-user-1');
  await problem(
    await api.request('POST', `/${draft.id}/save`, {
      revision: draft.revision,
    }),
    404,
    'not-found',
  );
  assert.equal(api.store.savedPlans.size, 0);
});
