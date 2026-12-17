import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import http from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createGeminiModel, retryWaitMs } from '../../src/agent/gemini.js';
import { spaceRequests } from '../../src/agent/pace.js';
import { parseArgs } from '../../src/agent/travel-eval-cli.js';
import { runTravelEval } from '../../src/agent/travel-eval.js';
import { CLASS_DATA_DIR } from '../../src/data/class-dataset.js';
import { baseRequest, failingModel } from './eval-run.js';

async function workFolder(t, requests) {
  const dir = await mkdtemp(join(tmpdir(), 'held-out-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const requestsPath = join(dir, 'requests.jsonl');
  await writeFile(
    requestsPath,
    requests.map((request) => JSON.stringify(request)).join('\n'),
  );
  return { dir, requestsPath };
}

const lines = async (path) =>
  (await readFile(path, 'utf8')).split('\n').filter(Boolean);

test('a run killed halfway leaves the finished plans on disk', async (t) => {
  const { dir, requestsPath } = await workFolder(t, [
    baseRequest,
    { ...baseRequest, id: 'x02' },
  ]);
  // Files of an older run in the same folder must not mix with this one.
  await writeFile(join(dir, 'plans.jsonl'), '{"requestId":"old"}\n');
  const onDisk = [];
  await runTravelEval({
    dataDir: CLASS_DATA_DIR,
    requestsPath,
    outDir: dir,
    model: {
      generate: async () => {
        onDisk.push({
          plans: (await lines(join(dir, 'plans.jsonl'))).map(
            (line) => JSON.parse(line).requestId,
          ),
          calls: (await lines(join(dir, 'tool-log.jsonl'))).length,
        });
        return failingModel.generate();
      },
    },
  });
  assert.deepEqual(onDisk, [
    { plans: [], calls: 0 },
    { plans: ['x01'], calls: 3 },
  ]);
  const report = JSON.parse(
    await readFile(join(dir, 'run-report.json'), 'utf8'),
  );
  assert.equal(report.requests.length, 2);
  assert.deepEqual(report.totals.plannedBy, {
    model: 0,
    backend: 2,
    nobody: 0,
  });
});

test('waiting for the provider quota is part of the seconds of a plan', async (t) => {
  const { dir, requestsPath } = await workFolder(t, [
    baseRequest,
    { ...baseRequest, id: 'x02' },
    { ...baseRequest, id: 'x03' },
  ]);
  let now = 0;
  const { plans } = await runTravelEval({
    dataDir: CLASS_DATA_DIR,
    requestsPath,
    outDir: dir,
    clock: () => now,
    model: spaceRequests(failingModel, {
      perMinute: 15,
      now: () => now,
      sleep: async (ms) => {
        now += ms;
      },
    }),
  });
  // Nothing between the plans is left out, so our sum is the measured time.
  assert.equal(now, 8000);
  assert.equal(
    plans.reduce((sum, { seconds }) => sum + seconds, 0),
    now / 1000,
  );
});

test('model requests are spaced by what is left of the gap', async () => {
  let now = 1000;
  const waits = [];
  const spaced = (perMinute) =>
    spaceRequests(
      {
        generate: async () => {
          now += 1500;
          return {};
        },
      },
      {
        perMinute,
        now: () => now,
        sleep: async (ms) => {
          waits.push(ms);
          now += ms;
        },
      },
    );
  const model = spaced(15);
  await model.generate({});
  await model.generate({});
  now += 10_000;
  await model.generate({});
  assert.deepEqual(waits, [2500]);

  const free = spaced(0);
  await free.generate({});
  await free.generate({});
  assert.deepEqual(waits, [2500]);
});

test('the wait for the quota ends when the run is cut off', async () => {
  const controller = new AbortController();
  const model = spaceRequests({ generate: async () => ({}) }, { perMinute: 1 });
  await model.generate({ signal: controller.signal });
  const second = model.generate({ signal: controller.signal });
  controller.abort(new Error('cut off'));
  await assert.rejects(second, /cut off/);
});

test('the command no longer pauses between requests by default', () => {
  const given = ['--data', 'd', '--requests', 'r', '--out', 'o'];
  const defaults = /** @type {any} */ (parseArgs(given));
  assert.equal(defaults.pauseMs, 0);
  assert.equal(defaults.perMinute, 15);
  const changed = /** @type {any} */ (parseArgs([...given, '--rpm', '0']));
  assert.equal(changed.perMinute, 0);
  assert.throws(() => parseArgs([...given, '--rpm', 'fast']), /--rpm/);
});

const quotaError = (detail) =>
  Response.json({ error: { code: 429, details: [detail] } }, { status: 429 });

test('a 429 waits as long as the provider asks, but not for a daily quota', async () => {
  const run = async (...responses) => {
    let calls = 0;
    const model = createGeminiModel({
      apiKey: 'synthetic-provider-key',
      fetchImpl: async () =>
        responses[Math.min(calls++, responses.length - 1)](),
    });
    const started = Date.now();
    const value = await model
      .generate({ system: '', contents: [], tools: [], signal: undefined })
      .catch((error) => error);
    return { calls, value, ms: Date.now() - started };
  };
  const retried = await run(
    () =>
      quotaError({
        '@type': 'type.googleapis.com/google.rpc.RetryInfo',
        retryDelay: '0.05s',
      }),
    () => Response.json({ candidates: [] }),
  );
  assert.equal(retried.calls, 2);
  assert.ok(retried.ms < 900, `${retried.ms} ms`);

  const daily = await run(() =>
    quotaError({
      '@type': 'type.googleapis.com/google.rpc.QuotaFailure',
      violations: [{ quotaId: 'GenerateRequestsPerDayPerProjectPerModel' }],
    }),
  );
  assert.equal(daily.calls, 1);
  assert.equal(daily.value.status, 429);
});

const [major, minor] = process.versions.node.split('.').map(Number);
test(
  'the command reaches the model host through HTTPS_PROXY',
  { skip: major === 22 && minor < 21 && 'needs the Node version in .nvmrc' },
  async (t) => {
    const { dir, requestsPath } = await workFolder(t, [baseRequest]);
    const hosts = [];
    // Refuses every tunnel, so no request can leave this machine.
    const proxy = http.createServer();
    proxy.on('connect', (request, socket) => {
      hosts.push(request.url);
      socket.end('HTTP/1.1 403 Forbidden\r\n\r\n');
    });
    proxy.listen(0, '127.0.0.1');
    await once(proxy, 'listening');
    t.after(() => proxy.close());
    const { port } = /** @type {import('node:net').AddressInfo} */ (
      proxy.address()
    );
    const child = spawn(
      process.execPath,
      [
        'backend/src/agent/travel-eval-cli.js',
        ...['--data', CLASS_DATA_DIR],
        ...['--requests', requestsPath],
        ...['--out', dir],
      ],
      {
        env: {
          ...process.env,
          GEMINI_API_KEY: 'synthetic-provider-key',
          HTTPS_PROXY: `http://127.0.0.1:${port}`,
          NODE_USE_ENV_PROXY: '',
        },
        stdio: 'ignore',
      },
    );
    const [code] = await once(child, 'close');
    assert.equal(code, 0);
    assert.ok(hosts.length);
    assert.ok(
      hosts.every((h) => h === 'generativelanguage.googleapis.com:443'),
    );
    const [plan] = await lines(join(dir, 'plans.jsonl'));
    assert.ok(JSON.parse(plan).stops.length);
  },
);

test('a model request that hangs is dropped and asked again', async () => {
  const run = async (hangs) => {
    let calls = 0;
    const model = createGeminiModel({
      apiKey: 'synthetic-provider-key',
      attemptTimeoutMs: 30,
      fetchImpl: (_url, { signal }) => {
        calls += 1;
        return calls > hangs
          ? Promise.resolve(Response.json({ candidates: [] }))
          : new Promise((_, reject) => {
              signal.addEventListener('abort', () => reject(signal.reason));
            });
      },
    });
    const value = await model
      .generate({ system: '', contents: [], tools: [], signal: undefined })
      .catch((error) => error);
    return { calls, value };
  };
  const recovered = await run(1);
  assert.deepEqual(recovered.value.candidates, []);
  assert.equal(recovered.value.providerRequestAttempts, 2);

  const down = await run(Infinity);
  assert.equal(down.calls, 3);
  assert.equal(down.value.code, 'MODEL_REQUEST_FAILED');
  assert.equal(down.value.providerRequestAttempts, 3);
});

test('a reply that stops halfway is dropped and asked again', async () => {
  let calls = 0;
  const model = createGeminiModel({
    apiKey: 'synthetic-provider-key',
    attemptTimeoutMs: 30,
    fetchImpl: async (_url, { signal }) => {
      calls += 1;
      if (calls > 1) return Response.json({ candidates: [] });
      return new Response(
        new ReadableStream({
          start(stream) {
            stream.enqueue(new TextEncoder().encode('{"candidates":'));
            signal.addEventListener('abort', () => stream.error(signal.reason));
          },
        }),
      );
    },
  });
  const value = await model.generate({
    system: '',
    contents: [],
    tools: [],
    signal: undefined,
  });
  assert.equal(value.providerRequestAttempts, 2);
});

test('an overloaded provider is asked again for as long as the caller allows', async () => {
  const run = async (options) => {
    let calls = 0;
    const model = createGeminiModel({
      apiKey: 'synthetic-provider-key',
      fetchImpl: async () => {
        calls += 1;
        return calls > 5
          ? Response.json({ candidates: [] })
          : new Response('', { status: 503, headers: { 'retry-after': '0' } });
      },
      ...options,
    });
    return model
      .generate({ system: '', contents: [], tools: [], signal: undefined })
      .catch((error) => error);
  };
  const patient = await run({ maxAttempts: 10 });
  assert.deepEqual(patient.candidates, []);
  assert.equal(patient.providerRequestAttempts, 6);
  // Without the option there are three attempts.
  const byDefault = await run({});
  assert.equal(byDefault.status, 503);
  assert.equal(byDefault.providerRequestAttempts, 3);
});

test('the wait between attempts stops growing at four seconds', () => {
  assert.deepEqual(
    [0, 1, 2, 3, 8].map((attempt) => retryWaitMs(attempt, NaN)),
    [1000, 2000, 4000, 4000, 4000],
  );
  assert.equal(retryWaitMs(0, 7), 7000);
  assert.equal(retryWaitMs(0, 90), 20_000);
});
