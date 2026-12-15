// The fixed rules, driven through the agent with a fake model. The tools here
// check nothing themselves and only record that they ran, so a test turns red
// when the agent's own check is removed. The real tools check their arguments
// again, which would hide the missing check.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createMockDataReader } from '../../src/data/mock.js';
import { createMockPlan } from '../../src/data/mock/dataset.js';
import { runAgent } from '../../src/agent/index.js';

const COST = {
  currency: 'VND',
  totalVnd: 120_000,
  perMember: [{ memberRef: 'member-1', amountVnd: 120_000 }],
};

const places = await createMockDataReader().listPlaces();

/** @param {Record<string, Function>} [overrides] */
function recordingTools(overrides = {}) {
  /** @type {{name: string, args: any}[]} */
  const ran = [];
  /** @type {Record<string, Function>} */
  const answers = {
    get_profile: () => ({ members: [] }),
    search_places: () => ({ places: [] }),
    get_menu: () => ({ items: [] }),
    get_travel_time: () => ({ minutes: 5 }),
    get_weather: () => ({ hourly: [] }),
    compute_cost: () => structuredClone(COST),
    validate_plan: () => ({ valid: true, violations: [] }),
    ...overrides,
  };
  const tools = Object.fromEntries(
    Object.entries(answers).map(([name, answer]) => [
      name,
      async (args) => {
        ran.push({ name, args });
        return answer(args);
      },
    ]),
  );
  return { ran, tools };
}

/** Gives the replies in order, then repeats the last one.
 * @param {...object} replies */
function scriptedModel(...replies) {
  /** @type {any[]} */
  const requests = [];
  return {
    requests,
    generate: async (request) => {
      requests.push(structuredClone({ ...request, signal: undefined }));
      return replies[Math.min(requests.length, replies.length) - 1];
    },
  };
}

const say = (text) => ({ candidates: [{ content: { parts: [{ text }] } }] });
const sayPlan = (plan) => say(JSON.stringify({ plan }));
const ask = (...calls) => ({
  candidates: [
    {
      content: {
        parts: calls.map(([name, args]) => ({ functionCall: { name, args } })),
      },
    },
  ],
});

/** Options for a run whose places the user has already confirmed. */
const confirmed = () => ({
  request: {},
  candidateConfirmation: true,
  confirmedCandidates: structuredClone(places),
});

/** The tool answers the model was given in its last request. */
const answersSeen = (model) =>
  model.requests
    .at(-1)
    .contents.flatMap(({ parts }) => parts)
    .map((part) => part.functionResponse)
    .filter(Boolean);

for (const [name, reply] of [
  ['cut off', JSON.stringify({ plan: createMockPlan() }).slice(0, -20)],
  ['not JSON', 'Here is your day: start at the museum, then have lunch.'],
  ['a cut-off code block', '```json\n{"plan": {"days": [\n```'],
])
  test(`a schedule that is ${name} reaches no tool and is not a draft`, async () => {
    const { ran, tools } = recordingTools();
    const result = await runAgent({
      ...confirmed(),
      tools,
      model: scriptedModel(say(reply)),
    });
    assert.equal(result.status, 'limited');
    assert.equal(result.stopReason, 'unusable-plan');
    assert.equal(result.plan, null);
    assert.deepEqual(ran, []);
  });

test('a broken repair reply ends the run instead of passing the refused plan', async () => {
  const { ran, tools } = recordingTools({
    validate_plan: () => ({
      valid: false,
      violations: [{ rule: 'budget', detail: 'Over the cap.' }],
    }),
  });
  const result = await runAgent({
    ...confirmed(),
    tools,
    model: scriptedModel(sayPlan(createMockPlan()), say('{"plan": {"days"')),
  });
  assert.equal(result.status, 'limited');
  assert.equal(result.cost, null);
  assert.deepEqual(
    ran.map(({ name }) => name),
    ['validate_plan'],
  );
});

test('a tool that does not exist is refused by name and the model is told', async () => {
  const { tools } = recordingTools();
  const model = scriptedModel(
    ask(['book_ticket', { placeId: 'mock-place-1' }]),
    sayPlan(createMockPlan()),
  );
  const result = await runAgent({ ...confirmed(), tools, model });
  assert.equal(result.toolLog[0].name, 'book_ticket');
  assert.equal(result.toolLog[0].error?.code, 'TOOL_NOT_ALLOWED');
  const [answer] = answersSeen(model);
  assert.equal(answer.response.error.code, 'TOOL_NOT_ALLOWED');
  assert.equal(result.status, 'ready-to-save');
});

test('a scheduling tool does not run before the places are confirmed', async () => {
  const { ran, tools } = recordingTools();
  const result = await runAgent({
    request: {},
    tools,
    model: scriptedModel(
      ask(['validate_plan', { plan: createMockPlan() }]),
      say('done'),
    ),
  });
  assert.deepEqual(ran, []);
  assert.equal(result.toolLog[0].error?.code, 'TOOL_NOT_ALLOWED');
  assert.equal(result.status, 'candidate-review-required');
  assert.equal(result.plan, null);
});

test('a plan with a place the user did not confirm is never checked or kept', async () => {
  const [kept] = createMockPlan().days[0].stops;
  const { ran, tools } = recordingTools();
  const result = await runAgent({
    ...confirmed(),
    confirmedCandidateIds: places
      .map(({ id }) => id)
      .filter((id) => id !== kept.placeId),
    tools,
    model: scriptedModel(
      ask(['validate_plan', { plan: createMockPlan() }]),
      sayPlan(createMockPlan()),
    ),
  });
  assert.deepEqual(ran, []);
  assert.equal(result.toolLog[0].error?.code, 'UNCONFIRMED_PLACE');
  assert.equal(result.status, 'limited');
  assert.equal(result.plan, null);
});

test('a tool call with a missing argument does not run and the model is told', async () => {
  const { ran, tools } = recordingTools();
  const model = scriptedModel(
    ask(
      ['get_travel_time', { fromPlaceId: 'mock-place-1' }],
      ['validate_plan', {}],
    ),
    say('done'),
  );
  const result = await runAgent({ ...confirmed(), tools, model });
  assert.deepEqual(
    result.toolLog.map(({ error }) => error?.code),
    ['INVALID_SCHEMA', 'INVALID_SCHEMA'],
  );
  assert.deepEqual(result.toolLog[0].args, { fromPlaceId: 'mock-place-1' });
  assert.deepEqual(ran, []);
  assert.deepEqual(
    answersSeen(model).map(({ response }) => response.error.code),
    ['INVALID_SCHEMA', 'INVALID_SCHEMA'],
  );
});

test('a missing argument is refused before the places are confirmed too', async () => {
  const { ran, tools } = recordingTools();
  const result = await runAgent({
    request: {},
    tools,
    model: scriptedModel(ask(['get_menu', {}]), say('done')),
  });
  assert.deepEqual(ran, []);
  assert.equal(result.toolLog[0].error?.code, 'INVALID_SCHEMA');
});

for (const [name, addTotal] of /** @type {[string, (plan: any) => void][]} */ ([
  ['the plan', (plan) => (plan.totalVnd = 1)],
  ['a day', (plan) => (plan.days[0].totalVnd = 1)],
  ['an item', (plan) => (plan.days[0].stops[0].items[0].priceVnd = 1)],
]))
  test(`a plan with the model's own money on ${name} is refused`, async () => {
    const plan = createMockPlan();
    addTotal(plan);
    const { ran, tools } = recordingTools();
    const result = await runAgent({
      ...confirmed(),
      tools,
      model: scriptedModel(sayPlan(plan)),
    });
    assert.deepEqual(ran, []);
    assert.equal(result.status, 'limited');
    assert.equal(result.plan, null);
    assert.equal(result.cost, null);
  });

test('the cost comes from compute_cost, not from a total next to the plan', async () => {
  const { tools } = recordingTools();
  const result = await runAgent({
    ...confirmed(),
    tools,
    model: scriptedModel(
      say(
        JSON.stringify({
          plan: createMockPlan(),
          totalVnd: 1,
          cost: { currency: 'VND', totalVnd: 1, perMember: [] },
        }),
      ),
    ),
  });
  assert.equal(result.status, 'ready-to-save');
  assert.deepEqual(result.cost, COST);
});

test('compute_cost refuses a total sent by the model', async () => {
  const { ran, tools } = recordingTools();
  const result = await runAgent({
    ...confirmed(),
    tools,
    model: scriptedModel(
      ask(['compute_cost', { plan: createMockPlan(), totalVnd: 1 }]),
      say('done'),
    ),
  });
  assert.deepEqual(ran, []);
  assert.equal(result.toolLog[0].error?.code, 'INVALID_SCHEMA');
});

test('the thirteenth tool call does not run', async () => {
  const { ran, tools } = recordingTools();
  const result = await runAgent({
    request: {},
    tools,
    model: scriptedModel(
      ask(
        ...Array.from({ length: 13 }, () => [
          'get_menu',
          { placeId: 'mock-place-1' },
        ]),
      ),
    ),
  });
  assert.equal(ran.length, 12);
  assert.equal(result.toolCalls, 12);
  assert.equal(result.toolLog.length, 12);
  assert.equal(result.status, 'limited');
  assert.equal(result.stopReason, 'tool-limit');
});

test('with one call left a plan is not checked without also being costed', async () => {
  const { ran, tools } = recordingTools();
  const result = await runAgent({
    ...confirmed(),
    tools,
    model: scriptedModel(sayPlan(createMockPlan())),
    initialState: {
      toolCalls: 11,
      repairRounds: 0,
      elapsedMs: 0,
      contents: [],
      toolLog: [],
    },
  });
  assert.deepEqual(ran, []);
  assert.equal(result.status, 'limited');
  assert.equal(result.stopReason, 'tool-limit');
});

test('a third repair round does not start, even if it would fix the plan', async () => {
  let checks = 0;
  const { tools } = recordingTools({
    validate_plan: () => {
      checks += 1;
      return checks > 3
        ? { valid: true, violations: [] }
        : {
            valid: false,
            violations: [{ rule: 'budget', detail: 'Over the cap.' }],
          };
    },
  });
  const model = scriptedModel(sayPlan(createMockPlan()));
  const result = await runAgent({ ...confirmed(), tools, model });
  // The first plan and two repairs: three model turns and three checks.
  assert.equal(model.requests.length, 3);
  assert.equal(checks, 3);
  assert.equal(result.repairRounds, 2);
  assert.equal(result.status, 'limited');
  assert.equal(result.stopReason, 'repair-limit');
});

test('the model is not asked again once 90 seconds have passed', async () => {
  for (const [elapsed, requests] of [
    [89_999, 2],
    [90_000, 1],
  ]) {
    let now = 0;
    const { tools } = recordingTools({
      get_menu: () => {
        now = elapsed;
        return { items: [] };
      },
    });
    const model = scriptedModel(
      ask(['get_menu', { placeId: 'mock-place-1' }]),
      say('done'),
    );
    const result = await runAgent({
      ...confirmed(),
      tools,
      model,
      clock: () => now,
    });
    assert.equal(model.requests.length, requests);
    assert.equal(
      result.stopReason,
      elapsed < 90_000 ? 'unusable-plan' : 'timeout',
    );
  }
});

test('a tool call that arrives after 90 seconds does not run', async () => {
  let now = 0;
  const { ran, tools } = recordingTools();
  const result = await runAgent({
    ...confirmed(),
    tools,
    model: {
      generate: async () => {
        now = 90_000;
        return ask(['get_menu', { placeId: 'mock-place-1' }]);
      },
    },
    clock: () => now,
  });
  assert.deepEqual(ran, []);
  assert.equal(result.toolCalls, 0);
  assert.equal(result.stopReason, 'timeout');
});

test('a model that never answers is cut off at 90 seconds', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { tools } = recordingTools();
  let finished = false;
  const run = runAgent({
    ...confirmed(),
    tools,
    model: { generate: () => new Promise(() => {}) },
  }).finally(() => (finished = true));
  t.mock.timers.tick(89_999);
  await new Promise((done) => setImmediate(done));
  assert.equal(finished, false);
  t.mock.timers.tick(1);
  const result = await run;
  assert.equal(result.status, 'limited');
  assert.equal(result.stopReason, 'timeout');
  assert.match(result.warning, /90-second/);
});
