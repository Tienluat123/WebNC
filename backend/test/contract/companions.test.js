import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createBackend } from '../../src/bootstrap.js';
import { createMockDataReader } from '../../src/data/mock.js';
import { createGeminiModel } from '../../src/agent/gemini.js';
import {
  companionFixture,
  companionIds as ids,
  companionPrivateText as privateText,
} from '../fixtures/companions.js';
import { problem } from '../fixtures/plans.js';

const scores = () => ({
  text: JSON.stringify({
    matches: [
      { memberRef: 'match-1', score: 83 },
      { memberRef: 'match-2', score: 41 },
    ],
  }),
});
async function serve(
  t,
  {
    model = { generate: async () => scores() },
    store = companionFixture(),
  } = {},
) {
  const backend = createBackend({
    env: { CURSOR_SECRET: 'synthetic-companions-key-at-least-32-bytes' },
    dataReader: createMockDataReader(),
    companions: {
      store,
      model,
      verifyToken: async (token) =>
        /^[abcd]$/.test(token) ? { userId: `synthetic-user-${token}` } : null,
    },
  });
  const server = backend.app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(async () => {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
    await backend.close();
  });
  return {
    store,
    url: `http://127.0.0.1:${server.address().port}/companions`,
    /** @param {string} [path] @param {{method?:string,token?:string,body?:unknown}} [options] */
    call(path = '', { method = 'GET', token = 'a', body } = {}) {
      return fetch(
        `http://127.0.0.1:${server.address().port}/companions${path}`,
        {
          method,
          headers: {
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
            ...(body === undefined
              ? {}
              : { 'Content-Type': 'application/json' }),
          },
          ...(body === undefined ? {} : { body: JSON.stringify(body) }),
        },
      );
    },
  };
}

test('discovery projects only opted-in public aliases/interests and requires authenticated consent', async (t) => {
  const api = await serve(t);
  for (const token of ['', 'invalid'])
    await problem(
      await api.call('?userId=private', { token }),
      401,
      'unauthorized',
    );
  const response = await api.call();
  assert.equal(response.status, 200);
  assert.match(response.headers.get('content-type'), /^application\/json/);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  const body = await response.json();
  assert.deepEqual(body.self, { enabled: true, interests: ['museum'] });
  assert.equal(body.limit, 12);
  assert.deepEqual(
    body.candidates.map((row) => row.id),
    [ids[1], ids[3]],
  );
  assert.deepEqual(Object.keys(body.candidates[0]).sort(), ['id', 'interests']);
  assert.equal(JSON.stringify(body).includes(privateText), false);
  assert.equal(JSON.stringify(body).includes('synthetic-user-'), false);
  const optedOut = await (await api.call('', { token: 'c' })).json();
  assert.equal(optedOut.self.enabled, false);
  assert.deepEqual(optedOut.candidates, []);
});

test('preference writes reject spoofing, duplicate/free-text interests and unknown selectors', async (t) => {
  const api = await serve(t);
  for (const body of [
    { enabled: true, interests: [] },
    { enabled: true, interests: ['museum', 'museum'] },
    { enabled: true, interests: [privateText] },
    { enabled: true, interests: ['museum'], userId: 'synthetic-user-b' },
  ])
    await problem(
      await api.call('/self', { method: 'PATCH', token: 'c', body }),
      400,
      'validation',
    );
  await problem(await api.call('?groupId=private'), 400, 'validation');
  await problem(
    await api.call('/scores?ownerId=private', { method: 'POST', body: {} }),
    400,
    'validation',
  );
  await problem(
    await api.call('/scores', { method: 'POST', token: 'c', body: {} }),
    409,
    'consent-required',
  );
  await problem(
    await fetch(`${api.url}/self`, {
      method: 'PATCH',
      headers: {
        Authorization: 'Bearer c',
        'Content-Type': 'application/json',
      },
      body: '{',
    }),
    400,
    'validation',
  );
  await problem(
    await fetch(`${api.url}/self`, {
      method: 'PATCH',
      headers: { Authorization: 'Bearer c', 'Content-Type': 'text/plain' },
      body: '{}',
    }),
    415,
    'unsupported-media-type',
  );
  const enabled = await api.call('/self', {
    method: 'PATCH',
    token: 'c',
    body: { enabled: true, interests: ['coffee'] },
  });
  assert.equal(enabled.status, 200);
  assert.equal(
    (await (await api.call()).json()).candidates.some(
      (row) => row.id === ids[2],
    ),
    true,
  );
  assert.equal(
    (
      await api.call('/self', {
        method: 'PATCH',
        token: 'c',
        body: { enabled: false, interests: ['coffee'] },
      })
    ).status,
    200,
  );
  assert.equal(
    (await (await api.call()).json()).candidates.some(
      (row) => row.id === ids[2],
    ),
    false,
  );
});

test('blocking hides both directions, while a recorded report hides only from its reporter', async (t) => {
  const api = await serve(t);
  for (let attempt = 0; attempt < 2; attempt++)
    assert.equal(
      (await api.call(`/${ids[1]}/block`, { method: 'POST', body: {} })).status,
      204,
    );
  assert.equal(
    (await (await api.call()).json()).candidates.some(
      (row) => row.id === ids[1],
    ),
    false,
  );
  assert.equal(
    (await (await api.call('', { token: 'b' })).json()).candidates.some(
      (row) => row.id === ids[0],
    ),
    false,
  );
  for (let attempt = 0; attempt < 2; attempt++)
    assert.equal(
      (
        await api.call(`/${ids[3]}/report`, {
          method: 'POST',
          body: { reason: 'spam' },
        })
      ).status,
      204,
    );
  assert.equal(api.store.reports.size, 1);
  assert.deepEqual((await (await api.call()).json()).candidates, []);
  assert.equal(
    (await (await api.call('', { token: 'd' })).json()).candidates.some(
      (row) => row.id === ids[0],
    ),
    true,
  );
  await problem(
    await api.call(`/${ids[0]}/report`, {
      method: 'POST',
      token: 'b',
      body: { reason: 'other' },
    }),
    404,
    'not-found',
  );
  await problem(
    await api.call('/not-a-uuid/block', { method: 'POST', body: {} }),
    400,
    'validation',
  );
});

test('the full serialized Gemini request contains only the validated profile tool projection and fresh aliases', async (t) => {
  const captured = [];
  const model = createGeminiModel({
    apiKey: 'synthetic-companion-provider-key',
    fetchImpl: async (_url, init) => {
      captured.push(JSON.parse(init.body));
      return Response.json({
        candidates: [
          {
            content: {
              parts: [{ text: '```json\n' + scores().text + '\n```' }],
            },
          },
        ],
      });
    },
  });
  const api = await serve(t, { model });
  const response = await api.call('/scores', { method: 'POST', body: {} });
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
    basis: 'interests-only',
    scores: [
      { id: ids[1], score: 83 },
      { id: ids[3], score: 41 },
    ],
  });
  assert.equal(captured.length, 1);
  const serialized = JSON.stringify(captured);
  for (const forbidden of [
    privateText,
    'private@example.invalid',
    'Synthetic private display name',
    'synthetic-user-',
    ...ids,
  ])
    assert.equal(serialized.includes(forbidden), false);
  const tool = JSON.parse(captured[0].contents[0].parts[0].text);
  assert.equal(tool.tool, 'get_profile');
  assert.deepEqual(
    tool.result.members.map((member) => member.memberRef),
    ['self', 'match-1', 'match-2'],
  );
  assert.ok(
    tool.result.members.every((member) => member.visitedPlaceIds.length === 0),
  );
  assert.deepEqual(captured[0].toolConfig, {
    functionCallingConfig: { mode: 'NONE' },
  });
});

test('provider failures and invalid score aliases/JSON are redacted without fabricated fallback scores', async (t) => {
  for (const model of [
    {
      generate: async () => {
        throw Error(privateText);
      },
    },
    { generate: async () => ({ text: privateText }) },
    {
      generate: async () => ({
        text: JSON.stringify({
          matches: [{ memberRef: 'unknown', score: 999 }],
        }),
      }),
    },
    null,
  ]) {
    const api = await serve(t, { model });
    const body = await problem(
      await api.call('/scores', { method: 'POST', body: {} }),
      503,
      'unavailable',
    );
    assert.equal(JSON.stringify(body).includes(privateText), false);
    assert.equal((await api.call()).status, 200);
  }
});

test(
  'a concurrent score is refused and opt-out during scoring removes the person before returning',
  { timeout: 5000 },
  async (t) => {
    /** @type {(value:ReturnType<typeof scores>)=>void} */
    let finish;
    let started;
    const ready = new Promise((resolve) => {
      started = resolve;
    });
    const api = await serve(t, {
      model: {
        generate: async () => {
          started();
          return new Promise((resolve) => {
            finish = resolve;
          });
        },
      },
    });
    const pending = api.call('/scores', { method: 'POST', body: {} });
    await ready;
    await problem(
      await api.call('/scores', { method: 'POST', body: {} }),
      429,
      'busy',
    );
    api.store.states.get('synthetic-user-b').enabled = false;
    finish(scores());
    const response = await pending;
    assert.equal(response.status, 200);
    assert.deepEqual((await response.json()).scores, [
      { id: ids[3], score: 41 },
    ]);
  },
);

test(
  'withdrawn caller consent during scoring prevents returning matches',
  { timeout: 5000 },
  async (t) => {
    /** @type {(value:ReturnType<typeof scores>)=>void} */
    let finish;
    let started;
    const ready = new Promise((resolve) => {
      started = resolve;
    });
    const api = await serve(t, {
      model: {
        generate: async () => {
          started();
          return new Promise((resolve) => {
            finish = resolve;
          });
        },
      },
    });
    const pending = api.call('/scores', { method: 'POST', body: {} });
    await ready;
    api.store.states.get('synthetic-user-a').enabled = false;
    finish(scores());
    await problem(await pending, 409, 'consent-required');
  },
);
