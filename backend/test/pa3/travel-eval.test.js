import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  evalContext,
  evalToolArgs,
  planToStops,
  runTravelEval,
  toInternalWeather,
} from '../../src/agent/travel-eval.js';
import { CLASS_DATA_DIR } from '../../src/data/class-dataset.js';

const individual = {
  id: 'x01',
  asOf: '2026-12-14',
  dates: ['2026-12-14'],
  hours: { from: '08:00', to: '18:00' },
  startingPoint: 'p014',
  budget: { kind: 'individual', amount: 300000 },
  interests: { me: ['history'] },
};

test('requests become a session, a group bound by the lowest cap, and day windows', () => {
  const one = evalContext(individual);
  assert.deepEqual(one.memberIds, ['me']);
  assert.equal(one.group.totalBudgetVnd, 300000);
  assert.equal(one.group.members[0].capVnd, 300000);
  assert.deepEqual(one.days, [
    {
      date: '2026-12-14',
      startPlaceId: 'p014',
      startMinute: 480,
      endMinute: 1080,
    },
  ]);
  assert.equal(one.now, Date.parse('2026-12-14T00:00:00+07:00'));
  assert.doesNotMatch(
    JSON.stringify(one.publicRequest),
    /eval-|userId|groupId/,
  );

  const group = evalContext({
    ...individual,
    budget: {
      kind: 'group',
      total: 900000,
      members: [
        { id: 'm1', cap: 200000 },
        { id: 'm2', cap: 400000 },
        { id: 'm3' },
      ],
    },
    interests: { m1: ['food'], m2: [], m3: ['art'] },
  });
  assert.deepEqual(
    group.group.members.map(({ memberRef, capVnd }) => [memberRef, capVnd]),
    [
      ['m1', 200000],
      ['m2', 400000],
      ['m3', 200000],
    ],
  );
  const uncapped = evalContext({
    ...individual,
    budget: {
      kind: 'group',
      total: 1600000,
      members: [{ id: 'a' }, { id: 'b' }],
    },
  });
  assert.deepEqual(
    uncapped.group.members.map(({ capVnd }) => capVnd),
    [1600000, 1600000],
  );
  for (const bad of [
    { ...individual, hours: { from: '18:00', to: '08:00' } },
    { ...individual, budget: { kind: 'shared' } },
    { ...individual, dates: [] },
  ])
    assert.throws(() => evalContext(bad), { code: 'EVAL_INPUT' });
});

test('eval weather is read as the forecast available on asOf', () => {
  const weather = toInternalWeather(
    {
      days: { '2026-12-15': { holiday: 'Test day', rain: Array(24).fill(59) } },
    },
    '2026-12-14',
  );
  assert.equal(weather.forecastIssuedAt, '2026-12-14T00:00:00+07:00');
  assert.equal(weather.hourly.length, 24);
  assert.deepEqual(weather.hourly[16], {
    date: '2026-12-15',
    hour: 16,
    rainProbabilityPercent: 59,
  });
  assert.deepEqual(weather.publicHolidays, [
    { date: '2026-12-15', name: 'Test day' },
  ]);
  assert.throws(() =>
    toInternalWeather({ days: { '2026-12-15': { rain: [1] } } }, '2026-12-14'),
  );
});

test('plans become eval stops; "for" only when not everyone has the item', () => {
  const plan = {
    days: [
      {
        date: '2026-12-15',
        startPlaceId: 'p017',
        startMinute: 540,
        endMinute: 1200,
        stops: [
          {
            placeId: 'p001',
            startMinute: 545,
            endMinute: 600,
            items: [
              { memberRef: 'm1', itemId: 'p001-m1', quantity: 1 },
              { memberRef: 'm2', itemId: 'p001-m1', quantity: 1 },
              { memberRef: 'm2', itemId: 'p001-m2', quantity: 1 },
              { memberRef: 'm2', itemId: 'p001-m2', quantity: 1 },
            ],
          },
        ],
      },
    ],
  };
  assert.deepEqual(planToStops(plan, ['m1', 'm2']), [
    {
      date: '2026-12-15',
      place: 'p001',
      start: '09:05',
      end: '10:00',
      items: [{ item: 'p001-m1' }, { item: 'p001-m2', qty: 2, for: ['m2'] }],
    },
  ]);
});

test('logged arguments use the eval names and keep a malformed call malformed', () => {
  assert.deepEqual(evalToolArgs('get_menu', { placeId: 'p001' }, ['me']), {
    place: 'p001',
  });
  assert.deepEqual(
    evalToolArgs(
      'get_travel_time',
      { fromPlaceId: 'p001', toPlaceId: 'p002' },
      ['me'],
    ),
    { from: 'p001', to: 'p002' },
  );
  assert.deepEqual(
    evalToolArgs(
      'search_places',
      { type: 'museum', date: '2026-12-14', atMinute: 600 },
      ['me'],
    ),
    { type: 'museum', date: '2026-12-14', time: '10:00' },
  );
  assert.deepEqual(
    evalToolArgs('get_menu', { placeId: 'p001', extra: 1 }, ['me']),
    {
      place: 'p001',
      extra: 1,
    },
  );
  assert.deepEqual(evalToolArgs('get_profile', {}, ['me']), {});
  assert.deepEqual(evalToolArgs('get_profile', { member: 'self' }, ['me']), {
    member: 'self',
  });
  assert.equal(evalToolArgs('get_menu', '{"placeId":', ['me']), '{"placeId":');
});

/** A fake model: scores the backend's shortlist, then schedules one stop with
 * an item from the menu the backend read. No network. */
function fakeModel() {
  const results = (contents, name) =>
    contents
      .flatMap((message) => message.parts ?? [])
      .map((part) => {
        try {
          return JSON.parse(part.text).backendToolResult;
        } catch {
          return null;
        }
      })
      .filter((value) => value?.name === name)
      .map((value) => value.result);
  return {
    async generate({ system, contents }) {
      const places = results(contents, 'search_places')[0]?.places ?? [];
      const menu = results(contents, 'get_menu')[0];
      if (/Score and propose/.test(system)) {
        return {
          text: JSON.stringify({
            candidates: places.slice(0, 8).map(({ id }) => ({
              placeId: id,
              score: 7,
              reason: 'Open on the requested day in the checked data.',
              memberScores: [
                { memberRef: 'me', score: 7, reason: 'Fits the interests.' },
              ],
              timeOfDay: 'morning',
            })),
          }),
        };
      }
      const plan = {
        days: [
          {
            date: '2026-12-14',
            startPlaceId: 'p014',
            startMinute: 480,
            endMinute: 1080,
            stops: [
              {
                placeId: menu.placeId,
                startMinute: 600,
                endMinute: 660,
                items: [
                  { memberRef: 'me', itemId: menu.items[0].id, quantity: 1 },
                ],
              },
            ],
          },
        ],
      };
      return { text: JSON.stringify({ plan }) };
    },
  };
}

test('a fake-model run writes files that eval.mjs reads without schema, count or cost mismatches', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'travel-eval-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const requestsPath = join(dir, 'requests.jsonl');
  await writeFile(requestsPath, JSON.stringify(individual) + '\n');
  const { plans, toolLog } = await runTravelEval({
    dataDir: CLASS_DATA_DIR,
    requestsPath,
    outDir: dir,
    model: fakeModel(),
  });
  assert.equal(plans.length, 1);
  assert.equal(plans[0].toolCalls, toolLog.length);
  assert.deepEqual(toolLog[0].args, { member: 'self' });
  assert.deepEqual(
    toolLog.slice(0, 3).map(({ tool }) => tool),
    ['get_profile', 'search_places', 'get_menu'],
  );
  const summaryPath = join(dir, 'summary.json');
  const run = spawnSync(
    process.execPath,
    [
      'travel-eval/eval.mjs',
      '--data',
      CLASS_DATA_DIR,
      '--requests',
      requestsPath,
      '--plans',
      join(dir, 'plans.jsonl'),
      '--tools',
      join(dir, 'tool-log.jsonl'),
      '--json',
      summaryPath,
    ],
    { encoding: 'utf8' },
  );
  assert.notEqual(run.status, 2, run.stderr || run.stdout);
  const summary = JSON.parse(await readFile(summaryPath, 'utf8'));
  const rules = summary.violations.map(({ rule }) => rule);
  for (const rule of [
    'SCHEMA',
    'TOOL_COUNT_MISMATCH',
    'COST_MISMATCH',
    'NO_ITEM',
    'MISSING_PLAN',
  ])
    assert.ok(
      !rules.includes(rule),
      `${rule}: ${JSON.stringify(summary.violations)}`,
    );
  assert.equal(summary.metrics.toolStructure.total, toolLog.length);
  assert.equal(
    summary.metrics.toolStructure.correct,
    summary.metrics.toolStructure.total,
  );
});

test('a provider error still writes a plan line and keeps the calls already made', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'travel-eval-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const requestsPath = join(dir, 'requests.jsonl');
  await writeFile(requestsPath, JSON.stringify(individual) + '\n');
  const failing = {
    async generate() {
      throw Object.assign(new Error('rejected'), {
        code: 'MODEL_REQUEST_FAILED',
        status: 429,
      });
    },
  };
  const { plans, toolLog, report } = await runTravelEval({
    dataDir: CLASS_DATA_DIR,
    requestsPath,
    outDir: dir,
    model: failing,
  });
  // PA4: the backend now fills in a plan; the failed calls stay in the log.
  assert.ok(plans[0].stops.length);
  assert.equal(report[0].plannedBy, 'backend');
  assert.equal(plans[0].toolCalls, toolLog.length);
  assert.equal(toolLog.length, 3);
  assert.equal(report[0].error.providerStatus, 429);
});
