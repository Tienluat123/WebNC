import test from 'node:test';
import assert from 'node:assert/strict';
import { createGeminiModel } from '../../src/agent/gemini.js';

test('Gemini retries transient status inside the run budget and reports physical attempts', async () => {
  let calls = 0;
  const model = createGeminiModel({
    apiKey: 'synthetic-provider-key',
    fetchImpl: async () => {
      calls++;
      return calls === 1
        ? new Response('', { status: 503, headers: { 'retry-after': '0' } })
        : Response.json({
            candidates: [{ content: { parts: [{ text: '{}' }] } }],
          });
    },
  });
  const value = await model.generate({
    system: 'test',
    contents: [],
    tools: [],
    signal: new AbortController().signal,
  });
  assert.equal(calls, 2);
  assert.equal(value.providerRequestAttempts, 2);
  const rejected = createGeminiModel({
    apiKey: 'synthetic-provider-key',
    fetchImpl: async () =>
      new Response('synthetic-private-provider-response', { status: 401 }),
  });
  await assert.rejects(
    rejected.generate({
      system: 'test',
      contents: [],
      tools: [],
      signal: new AbortController().signal,
    }),
    (error) =>
      error instanceof Error &&
      'status' in error &&
      'providerRequestAttempts' in error &&
      error.status === 401 &&
      error.providerRequestAttempts === 1 &&
      !error.message.includes('synthetic-private-provider-response'),
  );
});
