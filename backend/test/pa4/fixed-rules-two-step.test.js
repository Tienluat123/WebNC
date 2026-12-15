// The fixed rules in two-step scheduling, the path the web app and the agent
// command use: the model picks stops, the backend reads their menus, the model
// picks items. This path has its own copies of the limit and place checks.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createMockPlan } from '../../src/data/mock/dataset.js';
import { runAgent } from '../../src/agent/index.js';
import {
  confirmed,
  places,
  recordingTools,
  say,
  sayPlan,
  scriptedModel,
} from './fakes.js';

const INVALID = {
  valid: false,
  violations: [{ rule: 'budget', detail: 'Over the cap.' }],
};

/** @param {{toolCalls?: number, menusRead?: string[]}} [state] */
const twoStep = ({ toolCalls = 3, menusRead = [] } = {}) => ({
  ...confirmed(),
  retimeFrame: true,
  getTravelTime: async () => 5,
  initialState: {
    toolCalls,
    repairRounds: 0,
    elapsedMs: 0,
    contents: [],
    toolLog: [
      { name: 'get_profile', args: {}, result: {} },
      { name: 'search_places', args: {}, result: { places } },
      ...menusRead.map((placeId) => ({
        name: 'get_menu',
        args: { placeId },
        result: { items: [] },
      })),
    ],
  },
});

/** The model's first answer: stops without items.
 * @param {...string} placeIds */
const sayStops = (...placeIds) =>
  say(
    JSON.stringify({
      days: [
        {
          date: '2026-12-01',
          stops: placeIds.map((placeId, index) => ({
            placeId,
            startMinute: 510 + index * 40,
            endMinute: 540 + index * 40,
          })),
        },
      ],
    }),
  );

const names = (ran) => ran.map(({ name }) => name);
const menusOf = (ran) =>
  ran.filter(({ name }) => name === 'get_menu').map(({ args }) => args.placeId);

test('a stop the user did not confirm is dropped before any menu is read', async () => {
  const { ran, tools } = recordingTools();
  const result = await runAgent({
    ...twoStep(),
    // Two places are allowed, so the count limit alone would keep the stranger.
    confirmedCandidateIds: ['mock-place-1', 'mock-place-3'],
    tools,
    model: scriptedModel(
      sayStops('mock-place-2', 'mock-place-1'),
      sayPlan(createMockPlan()),
    ),
  });
  assert.deepEqual(menusOf(ran), ['mock-place-1']);
  // Not even requested: the log holds no refused call for the other place.
  assert.ok(result.toolLog.every(({ error }) => !error));
  assert.equal(result.status, 'ready-to-save');
});

test('the stop choice is cut to the menus that can still be read', async () => {
  const { tools } = recordingTools();
  const model = scriptedModel(
    sayStops('mock-place-1', 'mock-place-2', 'mock-place-3'),
    sayPlan(createMockPlan()),
  );
  // Eight calls used and three kept back leave one menu.
  await runAgent({ ...twoStep({ toolCalls: 8 }), tools, model });
  const { contents } = model.requests[1];
  const kept = contents.find(({ role }) => role === 'model').parts[0].text;
  assert.deepEqual(
    JSON.parse(kept).days[0].stops.map(({ placeId }) => placeId),
    ['mock-place-1'],
  );
});

test('menu reads stop while the plan can still be checked twice and costed', async () => {
  const { ran, tools } = recordingTools();
  const result = await runAgent({
    ...twoStep({ toolCalls: 8, menusRead: ['mock-place-3'] }),
    tools,
    model: scriptedModel(
      sayStops('mock-place-1', 'mock-place-2'),
      sayPlan(createMockPlan()),
    ),
  });
  assert.deepEqual(names(ran), ['get_menu', 'validate_plan', 'compute_cost']);
  assert.equal(result.toolCalls, 11);
});

test('an unreadable plan is asked for once more, then refused', async () => {
  const fixed = recordingTools();
  const recovered = await runAgent({
    ...twoStep(),
    tools: fixed.tools,
    model: scriptedModel(
      sayStops('mock-place-1'),
      say('{"plan": {"days"'),
      sayPlan(createMockPlan()),
    ),
  });
  assert.equal(recovered.status, 'ready-to-save');

  const broken = recordingTools();
  const refused = await runAgent({
    ...twoStep(),
    tools: broken.tools,
    model: scriptedModel(sayStops('mock-place-1'), say('{"plan": {"days"')),
  });
  assert.equal(refused.status, 'limited');
  assert.equal(refused.plan, null);
  assert.ok(!names(broken.ran).includes('validate_plan'));
});

test('an unreadable repair is asked for once more within the same round', async () => {
  let checks = 0;
  const { tools } = recordingTools({
    validate_plan: () =>
      ++checks === 1 ? INVALID : { valid: true, violations: [] },
  });
  const result = await runAgent({
    ...twoStep(),
    tools,
    model: scriptedModel(
      sayStops('mock-place-1'),
      sayPlan(createMockPlan()),
      say('{"plan": {"days"'),
      sayPlan(createMockPlan()),
    ),
  });
  assert.equal(result.status, 'ready-to-save');
  assert.equal(result.repairRounds, 1);
});

test('a repair that adds an unconfirmed place is refused unchecked', async () => {
  const { ran, tools } = recordingTools({ validate_plan: () => INVALID });
  const repaired = createMockPlan();
  repaired.days[0].stops[0].placeId = 'mock-place-2';
  const result = await runAgent({
    ...twoStep(),
    confirmedCandidateIds: ['mock-place-1'],
    tools,
    model: scriptedModel(
      sayStops('mock-place-1'),
      sayPlan(createMockPlan()),
      sayPlan(repaired),
    ),
  });
  assert.equal(result.status, 'limited');
  assert.deepEqual(names(ran), ['get_menu', 'validate_plan']);
  assert.doesNotMatch(JSON.stringify(result.plan), /mock-place-2/);
});

test('a third repair round does not start in two-step scheduling', async () => {
  const { ran, tools } = recordingTools({ validate_plan: () => INVALID });
  const model = scriptedModel(
    sayStops('mock-place-1'),
    sayPlan(createMockPlan()),
  );
  const result = await runAgent({ ...twoStep(), tools, model });
  // Stops, items and two repairs.
  assert.equal(model.requests.length, 4);
  assert.equal(names(ran).filter((name) => name === 'validate_plan').length, 3);
  assert.equal(result.repairRounds, 2);
  assert.equal(result.stopReason, 'repair-limit');
});

test('90 seconds end each two-step turn without another model request', async () => {
  /** @type {[string, number, (late: (value?: any) => any) => any][]} */
  const cases = [
    [
      'the stop choice',
      1,
      (late) => ({ replies: [() => late(say('no stops'))] }),
    ],
    [
      'the menu reads',
      1,
      (late) => ({
        replies: [() => sayStops('mock-place-1')],
        tools: { get_menu: () => late({ items: [] }) },
      }),
    ],
    [
      'the check before a repair',
      2,
      (late) => ({
        replies: [
          () => sayStops('mock-place-1'),
          () => sayPlan(createMockPlan()),
        ],
        tools: { validate_plan: () => late(INVALID) },
      }),
    ],
  ];
  for (const [name, requests, build] of cases) {
    let now = 0;
    const { replies, tools: overrides } = build((value) => {
      now = 90_000;
      return value;
    });
    const { tools } = recordingTools(overrides);
    let asked = 0;
    const result = await runAgent({
      ...twoStep(),
      tools,
      model: {
        generate: async () => replies[Math.min(asked++, replies.length - 1)](),
      },
      clock: () => now,
    });
    assert.equal(asked, requests, name);
    assert.equal(result.status, 'limited', name);
    assert.equal(result.stopReason, 'timeout', name);
  }
});

test('a plan that arrives after 90 seconds is not checked', async () => {
  let now = 0;
  const { ran, tools } = recordingTools();
  const result = await runAgent({
    ...confirmed(),
    tools,
    model: {
      generate: async () => {
        now = 90_000;
        return sayPlan(createMockPlan());
      },
    },
    clock: () => now,
  });
  assert.deepEqual(ran, []);
  assert.equal(result.stopReason, 'timeout');
});

test('a plan is not checked when re-timing used up the time or the calls', async () => {
  let now = 0;
  const late = recordingTools();
  const timedOut = await runAgent({
    ...twoStep(),
    getTravelTime: async () => {
      now = 90_000;
      return 5;
    },
    tools: late.tools,
    model: scriptedModel(sayStops('mock-place-1'), sayPlan(createMockPlan())),
    clock: () => now,
  });
  assert.equal(timedOut.status, 'limited');
  assert.equal(timedOut.stopReason, 'timeout');
  assert.ok(!names(late.ran).includes('validate_plan'));

  // Without a backend matrix, re-timing spends a counted get_travel_time call.
  const spent = recordingTools();
  const outOfCalls = await runAgent({
    ...twoStep({ toolCalls: 10 }),
    getTravelTime: undefined,
    tools: spent.tools,
    model: scriptedModel(sayPlan(createMockPlan())),
  });
  assert.equal(outOfCalls.status, 'limited');
  assert.equal(outOfCalls.stopReason, 'tool-limit');
  assert.deepEqual(names(spent.ran), ['get_travel_time']);
});
