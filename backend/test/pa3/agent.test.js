import test from 'node:test';
import assert from 'node:assert/strict';
import { createMockDataReader } from '../../src/data/mock.js';
import { createMockPlan, mockSession } from '../../src/data/mock/dataset.js';
import { createTools } from '../../src/tools/index.js';
import { runAgent } from '../../src/agent/index.js';

function candidateCall() {
  return {
    candidates: [
      {
        content: {
          parts: [
            {
              functionCall: {
                name: 'search_places',
                args: { date: '2026-12-01', atMinute: 510 },
              },
            },
          ],
        },
      },
    ],
  };
}

function candidateReviewResponse() {
  return textResponse(
    JSON.stringify({
      candidates: Array.from({ length: 12 }, (_, index) => ({
        placeId: `mock-place-${index + 1}`,
        score: 5,
        reason: 'Matches the request using checked catalogue data.',
      })),
    }),
  );
}

function textResponse(text) {
  return {
    candidates: [{ content: { parts: [{ text }] } }],
  };
}

test('agent stops for candidate confirmation before building a schedule', async () => {
  const tools = createTools({
    reader: createMockDataReader(),
    session: mockSession,
  });
  let calls = 0;
  const model = {
    async generate() {
      calls += 1;
      return calls === 1 ? candidateCall() : candidateReviewResponse();
    },
  };

  const result = await runAgent({
    tools,
    model,
    request: { date: '2026-12-01', budgetVnd: 300000 },
  });

  assert.equal(result.status, 'candidate-review-required');
  assert.equal(result.phase, 'candidate-review');
  assert.equal(result.plan, null);
  assert.equal(result.toolCalls, 1);
  assert.ok(result.candidates.length > 0);
  assert.equal(calls, 2);
});

test('confirmed agent run validates and prices the plan before returning ready-to-save', async () => {
  const tools = createTools({
    reader: createMockDataReader(),
    session: mockSession,
  });
  const plan = createMockPlan();
  let calls = 0;
  const model = {
    async generate() {
      calls += 1;
      if (calls === 1) return candidateCall();
      if (calls === 2) return candidateReviewResponse();
      if (calls === 3) return textResponse(JSON.stringify({ plan }));
      throw new Error('The backend should validate the final plan itself.');
    },
  };

  const result = await runAgent({
    tools,
    model,
    request: { date: '2026-12-01', budgetVnd: 300000 },
    candidateConfirmation: true,
  });

  assert.equal(result.status, 'ready-to-save');
  assert.deepEqual(result.plan, plan);
  assert.equal(result.cost.totalVnd, 40000);
  assert.equal(result.validation.valid, true);
  assert.deepEqual(
    result.toolLog.map(({ name }) => name),
    ['search_places', 'validate_plan', 'compute_cost'],
  );
});

test('agent rejects private identity fields before invoking a model', async () => {
  let called = false;
  await assert.rejects(
    runAgent({
      tools: {},
      model: {
        async generate() {
          called = true;
          return textResponse('{}');
        },
      },
      request: { userId: 'private-value' },
    }),
    /** @param {any} error */
    (error) => error.code === 'PRIVATE_INPUT_REJECTED',
  );
  assert.equal(called, false);
});

test('agent stops when the tool-call limit is reached', async () => {
  const tools = createTools({
    reader: createMockDataReader(),
    session: mockSession,
  });
  const model = { generate: async () => candidateCall() };
  const result = await runAgent({
    tools,
    model,
    request: { date: '2026-12-01' },
    limits: { maxToolCalls: 1 },
  });

  assert.equal(result.status, 'limited');
  assert.equal(result.toolCalls, 1);
  assert.match(result.warning, /tool-call/);
  assert.equal(result.stopReason, 'tool-limit');
});

test('agent repairs a validation violation within the two-round limit', async () => {
  const tools = createTools({
    reader: createMockDataReader(),
    session: mockSession,
  });
  const validPlan = createMockPlan();
  const invalidPlan = structuredClone(validPlan);
  invalidPlan.days[0].date = '2026-12-02';
  invalidPlan.days[0].stops[0].placeId = 'mock-place-3';
  invalidPlan.days[0].stops[0].startMinute = 900;
  invalidPlan.days[0].stops[0].endMinute = 960;
  invalidPlan.days[0].stops[0].items[0].itemId = 'mock-place-3-item-1';
  let calls = 0;
  const model = {
    async generate() {
      calls += 1;
      if (calls === 1) return candidateCall();
      if (calls === 2) return candidateReviewResponse();
      if (calls === 3)
        return textResponse(JSON.stringify({ plan: invalidPlan }));
      return textResponse(JSON.stringify({ plan: validPlan }));
    },
  };

  const result = await runAgent({
    tools,
    model,
    request: { date: '2026-12-02', budgetVnd: 300000 },
    candidateConfirmation: true,
  });

  assert.equal(result.status, 'ready-to-save');
  assert.equal(result.repairRounds, 1);
  assert.equal(result.validation.valid, true);
});

test('agent stops after exactly two repair rounds', async () => {
  const tools = createTools({
    reader: createMockDataReader(),
    session: mockSession,
  });
  const invalidPlan = createMockPlan();
  invalidPlan.days[0].date = '2026-12-02';
  invalidPlan.days[0].stops[0].placeId = 'mock-place-3';
  invalidPlan.days[0].stops[0].startMinute = 900;
  invalidPlan.days[0].stops[0].endMinute = 960;
  invalidPlan.days[0].stops[0].items[0].itemId = 'mock-place-3-item-999';
  let calls = 0;
  const model = {
    async generate() {
      calls += 1;
      if (calls === 1) return candidateCall();
      if (calls === 2) return candidateReviewResponse();
      return textResponse(JSON.stringify({ plan: invalidPlan }));
    },
  };

  const result = await runAgent({
    tools,
    model,
    request: { date: '2026-12-02', budgetVnd: 300000 },
    candidateConfirmation: true,
  });

  assert.equal(result.status, 'limited');
  assert.equal(result.repairRounds, 2);
  assert.match(result.warning, /repair limit/);
  assert.equal(result.stopReason, 'repair-limit');
  assert.equal(calls, 5);
});

test('agent stops at the 90-second timeout with a warning', async () => {
  const tools = createTools({
    reader: createMockDataReader(),
    session: mockSession,
  });
  let now = 0;
  const model = {
    async generate() {
      now = 90_001;
      return candidateCall();
    },
  };

  const result = await runAgent({
    tools,
    model,
    request: { date: '2026-12-01', budgetVnd: 300000 },
    clock: () => now,
  });

  assert.equal(result.status, 'limited');
  assert.match(result.warning, /90-second/);
  assert.equal(result.stopReason, 'timeout');
  assert.equal(result.toolCalls, 0);
});

test('agent interrupts a pending model request at the actual deadline and aborts its signal', async () => {
  /** @type {AbortSignal | undefined} */
  let signal;
  const result = await runAgent({
    tools: {},
    request: {},
    limits: { timeoutMs: 20 },
    model: {
      generate: (request) => {
        signal = request.signal;
        return new Promise(() => {});
      },
    },
  });
  assert.equal(result.status, 'limited');
  assert.ok(signal);
  assert.equal(signal.aborted, true);
  assert.equal(result.plan, null);
});

test('a stalled validation preserves the last draft without starting cost or repairs', async () => {
  const reader = createMockDataReader();
  const candidates = await reader.listPlaces();
  const plan = createMockPlan();
  let costCalls = 0;
  const result = await runAgent({
    tools: {
      validate_plan: () => new Promise(() => {}),
      compute_cost: () => {
        costCalls++;
      },
    },
    model: { generate: async () => textResponse(JSON.stringify({ plan })) },
    request: {},
    candidateConfirmation: true,
    confirmedCandidates: candidates,
    limits: { timeoutMs: 20 },
  });
  assert.equal(result.status, 'limited');
  assert.deepEqual(result.plan, plan);
  assert.equal(result.toolCalls, 1);
  assert.equal(costCalls, 0);
  assert.equal(result.repairRounds, 0);
});

test('resuming after candidate confirmation keeps the combined twelve-tool ceiling', async () => {
  const reader = createMockDataReader();
  let calls = 0;
  const result = await runAgent({
    tools: {
      get_menu: async () => {
        calls++;
        return {};
      },
    },
    model: {
      generate: async () => ({
        functionCalls: [
          { name: 'get_menu', args: { placeId: 'mock-place-1' } },
        ],
      }),
    },
    request: {},
    candidateConfirmation: true,
    confirmedCandidates: await reader.listPlaces(),
    initialState: {
      toolCalls: 11,
      repairRounds: 0,
      elapsedMs: 0,
      contents: [],
      toolLog: [],
    },
  });
  assert.equal(result.status, 'limited');
  assert.equal(result.toolCalls, 12);
  assert.equal(calls, 1);
});

test('scheduling keeps three calls back so a greedy model still gets a checked plan', async () => {
  const reader = createMockDataReader();
  const tools = createTools({ reader, session: mockSession });
  let menuCalls = 0;
  const getMenu = tools.get_menu;
  tools.get_menu = async (args) => {
    menuCalls++;
    return getMenu(args);
  };
  const result = await runAgent({
    tools,
    model: {
      generate: async (request) =>
        request.tools.length
          ? {
              functionCalls: Array.from({ length: 14 }, () => ({
                name: 'get_menu',
                args: { placeId: 'mock-place-1' },
              })),
            }
          : textResponse(JSON.stringify({ plan: createMockPlan() })),
    },
    request: {},
    candidateConfirmation: true,
    confirmedCandidates: await reader.listPlaces(),
  });
  assert.equal(menuCalls, 9);
  assert.equal(result.toolCalls, 11);
  assert.equal(result.status, 'ready-to-save');
});

test('backend travel times used for re-timing do not spend tool calls', async () => {
  const reader = createMockDataReader();
  const places = await reader.listPlaces();
  let lookups = 0;
  const result = await runAgent({
    tools: createTools({ reader, session: mockSession }),
    model: {
      generate: async () =>
        textResponse(JSON.stringify({ plan: createMockPlan() })),
    },
    request: {},
    candidateConfirmation: true,
    confirmedCandidates: places,
    retimeFrame: true,
    getTravelTime: (from, to) => {
      lookups++;
      return reader.getTravelTime(from, to);
    },
    initialState: {
      toolCalls: 0,
      repairRounds: 0,
      elapsedMs: 0,
      contents: [],
      toolLog: [
        { name: 'get_profile', result: {} },
        { name: 'search_places', result: { places } },
      ],
    },
  });
  assert.ok(lookups > 0);
  // The chosen stop's menu, then validate_plan and compute_cost.
  assert.deepEqual(
    result.toolLog.slice(2).map(({ name }) => name),
    ['get_menu', 'validate_plan', 'compute_cost'],
  );
  assert.equal(result.toolCalls, 3);
  assert.ok(!result.toolLog.some(({ name }) => name === 'get_travel_time'));
});

test('a hand-picked selection reads profile and places before scheduling', async () => {
  const reader = createMockDataReader();
  const result = await runAgent({
    tools: createTools({ reader, session: mockSession }),
    model: {
      generate: async () =>
        textResponse(JSON.stringify({ plan: createMockPlan() })),
    },
    request: {},
    candidateConfirmation: true,
    confirmedCandidates: await reader.listPlaces(),
    retimeFrame: true,
    getTravelTime: (from, to) => reader.getTravelTime(from, to),
  });
  assert.deepEqual(
    result.toolLog.slice(0, 2).map(({ name }) => name),
    ['get_profile', 'search_places'],
  );
  assert.deepEqual(result.toolLog[0].args, { member: 'self' });
});

test('a malformed or refused tool call is still logged with the model arguments', async () => {
  const tools = createTools({
    reader: createMockDataReader(),
    session: mockSession,
  });
  const plan = createMockPlan();
  const call = (name, args) => ({
    candidates: [{ content: { parts: [{ functionCall: { name, args } }] } }],
  });
  let calls = 0;
  const model = {
    async generate() {
      calls += 1;
      if (calls === 1) return candidateCall();
      if (calls === 2) return candidateReviewResponse();
      if (calls === 3) return call('get_menu', { place: 'mock-place-1' });
      if (calls === 4) return call('book_ticket', { placeId: 'mock-place-1' });
      return textResponse(JSON.stringify({ plan }));
    },
  };
  const result = await runAgent({
    tools,
    model,
    request: { date: '2026-12-01', budgetVnd: 300000 },
    candidateConfirmation: true,
  });
  assert.equal(result.status, 'ready-to-save');
  assert.equal(result.toolLog.length, result.toolCalls);
  assert.deepEqual(result.toolLog[1].args, { place: 'mock-place-1' });
  assert.ok(result.toolLog[1].error);
  assert.equal(result.toolLog[2].name, 'book_ticket');
  assert.ok(result.toolLog[2].error);
});

test('the request, not the model, sets the starting place and day window', async () => {
  const reader = createMockDataReader();
  const plan = createMockPlan();
  const asked = structuredClone(plan.days);
  plan.days[0].startPlaceId = plan.days[0].stops[0].placeId;
  plan.days[0].startMinute = plan.days[0].stops[0].startMinute;
  const result = await runAgent({
    tools: createTools({ reader, session: mockSession }),
    model: { generate: async () => textResponse(JSON.stringify({ plan })) },
    request: {
      days: asked.map((day) => ({
        date: day.date,
        startPlaceId: day.startPlaceId,
        startMinute: day.startMinute,
        endMinute: day.endMinute,
      })),
    },
    candidateConfirmation: true,
    confirmedCandidates: await reader.listPlaces(),
    retimeFrame: true,
    getTravelTime: (from, to) => reader.getTravelTime(from, to),
  });
  assert.equal(result.status, 'ready-to-save');
  assert.equal(result.plan.days[0].startPlaceId, asked[0].startPlaceId);
  assert.equal(result.plan.days[0].startMinute, asked[0].startMinute);
});

test('after a greedy model reads menus, one repair can still be checked and costed', async () => {
  const reader = createMockDataReader();
  const invalid = createMockPlan();
  invalid.days[0].stops[0].items = [];
  let plans = 0;
  const result = await runAgent({
    tools: createTools({ reader, session: mockSession }),
    model: {
      generate: async (request) => {
        if (request.tools.length)
          return {
            functionCalls: Array.from({ length: 14 }, () => ({
              name: 'get_menu',
              args: { placeId: 'mock-place-1' },
            })),
          };
        plans += 1;
        return textResponse(
          JSON.stringify({ plan: plans === 1 ? invalid : createMockPlan() }),
        );
      },
    },
    request: {},
    candidateConfirmation: true,
    confirmedCandidates: await reader.listPlaces(),
  });
  assert.equal(result.status, 'ready-to-save');
  assert.equal(result.repairRounds, 1);
  assert.equal(result.toolCalls, 12);
});

test('a raw line break inside a JSON string does not make a plan unreadable', async () => {
  const reader = createMockDataReader();
  const text = JSON.stringify({ note: 'MARK', plan: createMockPlan() }).replace(
    'MARK',
    'first line\nsecond line',
  );
  assert.ok(text.includes('\n'));
  const result = await runAgent({
    tools: createTools({ reader, session: mockSession }),
    model: { generate: async () => textResponse(text) },
    request: {},
    candidateConfirmation: true,
    confirmedCandidates: await reader.listPlaces(),
  });
  assert.equal(result.status, 'ready-to-save');
});

/** A model that reads menus until the tools run out, then answers the last,
 * tool-less turn with the given responses in order. */
function lastTurnModel(lastTurns) {
  let index = 0;
  return {
    generate: async (request) =>
      request.tools.length
        ? {
            functionCalls: Array.from({ length: 14 }, () => ({
              name: 'get_menu',
              args: { placeId: 'mock-place-1' },
            })),
          }
        : lastTurns[Math.min(index++, lastTurns.length - 1)],
  };
}

test('a plan sent as a validate_plan call on the last turn is still checked', async () => {
  const reader = createMockDataReader();
  const result = await runAgent({
    tools: createTools({ reader, session: mockSession }),
    model: lastTurnModel([
      {
        functionCalls: [
          { name: 'validate_plan', args: { plan: createMockPlan() } },
        ],
      },
    ]),
    request: {},
    candidateConfirmation: true,
    confirmedCandidates: await reader.listPlaces(),
  });
  assert.equal(result.status, 'ready-to-save');
  assert.equal(result.toolCalls, 11);
});

test('a last turn that asks for tools is asked once more for the plan', async () => {
  const reader = createMockDataReader();
  const result = await runAgent({
    tools: createTools({ reader, session: mockSession }),
    model: lastTurnModel([
      {
        functionCalls: [
          { name: 'get_menu', args: { placeId: 'mock-place-1' } },
        ],
      },
      textResponse(JSON.stringify({ plan: createMockPlan() })),
    ]),
    request: {},
    candidateConfirmation: true,
    confirmedCandidates: await reader.listPlaces(),
  });
  assert.equal(result.status, 'ready-to-save');
  assert.equal(result.toolCalls, 11);
});

test('two-step scheduling reads menus for the chosen stops only, within the limit', async () => {
  const reader = createMockDataReader();
  const places = await reader.listPlaces();
  const plan = createMockPlan();
  const chosen = new Set(
    plan.days.flatMap((d) => d.stops.map((s) => s.placeId)),
  );
  /** @type {any[]} */
  const offered = [];
  const result = await runAgent({
    tools: createTools({ reader, session: mockSession }),
    model: {
      generate: async (request) => {
        offered.push(request.tools.length);
        return textResponse(JSON.stringify({ plan }));
      },
    },
    request: {},
    candidateConfirmation: true,
    confirmedCandidates: places,
    retimeFrame: true,
    getTravelTime: (from, to) => reader.getTravelTime(from, to),
    initialState: {
      toolCalls: 9,
      repairRounds: 0,
      elapsedMs: 0,
      contents: [],
      toolLog: [
        { name: 'get_profile', result: {} },
        { name: 'search_places', result: { places } },
      ],
    },
  });
  const menus = result.toolLog
    .filter(({ name }) => name === 'get_menu')
    .map(({ args }) => args.placeId);
  assert.ok(menus.every((id) => chosen.has(id)));
  assert.ok(offered.every((count) => count === 0));
  assert.ok(result.toolCalls <= 12);
  assert.equal(result.status, 'ready-to-save');
});

test('an unusable stop choice falls back to the tool loop', async () => {
  const reader = createMockDataReader();
  let calls = 0;
  const result = await runAgent({
    tools: createTools({ reader, session: mockSession }),
    model: {
      generate: async () => {
        calls++;
        return textResponse(
          calls <= 2 ? 'no stops' : JSON.stringify({ plan: createMockPlan() }),
        );
      },
    },
    request: {},
    candidateConfirmation: true,
    confirmedCandidates: await reader.listPlaces(),
    retimeFrame: true,
    getTravelTime: (from, to) => reader.getTravelTime(from, to),
  });
  assert.equal(result.status, 'ready-to-save');
  assert.ok(!result.toolLog.some(({ name }) => name === 'get_menu'));
});
