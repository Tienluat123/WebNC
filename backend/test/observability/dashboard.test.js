import test from 'node:test';
import assert from 'node:assert/strict';
import {
  percentile,
  summarizeEvents,
} from '../../src/observability/dashboard.js';

const end = Date.parse('2026-12-23T12:00:00Z');
const window = { start: end - 3_600_000, end };
const runId = '10000000-0000-4000-8000-000000000039';
/** @returns {import('../../src/observability/types.ts').RunEvent} */
function event(name, metrics, offset = 1000, id = runId) {
  return {
    level: 'info',
    time: new Date(end - offset).toISOString(),
    service: 'planner',
    runId: id,
    event: name,
    metrics,
  };
}

test('percentiles interpolate measured samples without mutating them', () => {
  const samples = [9000, 1000, 5000, 3000];
  assert.equal(percentile(samples, 0.5), 4000);
  // Linear interpolation uses binary floating point; allow only numerical noise.
  assert.ok(Math.abs(percentile(samples, 0.9) - 7800) < 1e-8);
  assert.deepEqual(samples, [9000, 1000, 5000, 3000]);
  assert.equal(percentile([], 0.9), null);
  assert.equal(percentile([1200], 0.9), 1200);
  assert.throws(() => percentile([1], 1.1), RangeError);
  assert.throws(() => percentile([NaN], 0.5), TypeError);
});

test('dashboard counts plans, schema shares, actual repairs/blocks and unique tool/time limits', () => {
  const events = [
    ...[9000, 1000, 5000, 3000].map((elapsedMs) =>
      event('plan_saved', { revision: 5, elapsedMs }),
    ),
    ...[true, true, false, true].map((schemaValid) =>
      event('tool_call', {
        tool: 'get_menu',
        source: 'model',
        durationMs: 10,
        schemaValid,
        ok: schemaValid,
      }),
    ),
    event('repair_round', { round: 1 }),
    event('repair_round', { round: 2 }),
    event('validator_run', {
      phase: 'save',
      durationMs: 10,
      valid: false,
      violations: 2,
      rules: ['budget'],
    }),
    event('validator_run', {
      phase: 'agent',
      durationMs: 10,
      valid: true,
      violations: 0,
      rules: [],
    }),
    event('run_limited', {
      reason: 'timeout',
      elapsedMs: 90_000,
      toolCalls: 4,
      repairRounds: 0,
    }),
    event('run_limited', {
      reason: 'timeout',
      elapsedMs: 90_000,
      toolCalls: 4,
      repairRounds: 0,
    }),
    event(
      'run_limited',
      {
        reason: 'tool-limit',
        elapsedMs: 10_000,
        toolCalls: 12,
        repairRounds: 0,
      },
      1000,
      '20000000-0000-4000-8000-000000000039',
    ),
    event('run_limited', {
      reason: 'repair-limit',
      elapsedMs: 10_000,
      toolCalls: 8,
      repairRounds: 2,
    }),
  ];
  const result = summarizeEvents(events, window);
  assert.deepEqual(result.plans, { count: 4, perHour: 4 });
  assert.equal(result.latencyMs.p50, 4000);
  assert.ok(Math.abs(result.latencyMs.p90 - 7800) < 1e-8);
  assert.equal(result.latencyMs.samples, 4);
  assert.deepEqual(result.tools, {
    total: 4,
    schemaValid: 3,
    schemaValidShare: 0.75,
  });
  assert.equal(result.repairs.rounds, 2);
  assert.deepEqual(result.validator, {
    runs: 2,
    blockedRuns: 1,
    violations: 2,
  });
  assert.deepEqual(result.limits, {
    runs: 2,
    timeoutRuns: 1,
    toolRuns: 1,
    repairRuns: 1,
  });
  assert.equal(result.cost.estimatedUsd, 0);
  const bounded = summarizeEvents(
    [
      event('plan_saved', { revision: 2, elapsedMs: 1 }, 3_600_000),
      event('plan_saved', { revision: 2, elapsedMs: 2 }, 0),
      event('plan_saved', { revision: 2, elapsedMs: 3 }, 3_600_001),
    ],
    window,
  );
  assert.equal(bounded.plans.count, 1);
  assert.equal(summarizeEvents([], window).tools.schemaValidShare, null);
  assert.equal(summarizeEvents([], window).latencyMs.p50, null);
});

test('cost uses configured synthetic rates and marks incomplete usage or pricing as unknown', () => {
  const metrics = {
    model: 'synthetic',
    durationMs: 1250,
    ok: true,
    error: 'none',
    status: null,
    providerRequests: 1,
    inputTokens: 1_000_000,
    outputTokens: 500_000,
    thinkingTokens: 500_000,
  };
  const events = [event('model_call', metrics)];
  const pricing = {
    synthetic: { inputPerMillionUsd: 1, outputPerMillionUsd: 2 },
  };
  const result = summarizeEvents(events, window, { pricing, capUsd: 6 });
  assert.equal(result.cost.estimatedUsd, 3);
  assert.equal(result.cost.shareOfCap, 0.5);
  assert.equal(result.cost.capExceeded, false);
  assert.deepEqual(result.model, {
    calls: 1,
    providerRequests: 1,
    errors: 0,
    timeouts: 0,
    durationMs: 1250,
  });
  assert.equal(summarizeEvents(events, window).cost.estimatedUsd, null);
  const retried = summarizeEvents(
    [event('model_call', { ...metrics, providerRequests: 2 })],
    window,
    { pricing },
  );
  assert.equal(retried.model.providerRequests, 2);
  assert.equal(retried.cost.estimatedUsd, null);
  assert.equal(retried.cost.unpricedCalls, 1);
  const withoutThinking = { ...metrics, thinkingTokens: null };
  const partial = summarizeEvents(
    [
      event('model_call', withoutThinking),
      event('model_call', { ...metrics, providerRequests: 3 }),
    ],
    window,
    { pricing, capUsd: 4 },
  );
  assert.equal(partial.cost.estimatedUsd, 2);
  assert.equal(partial.cost.unpricedCalls, 1);
  assert.equal(partial.cost.shareOfCap, 0.5);
  const failed = event('model_call', {
    ...metrics,
    ok: false,
    error: 'timeout',
    inputTokens: null,
  });
  const unknown = summarizeEvents([failed], window, { pricing, capUsd: 0 });
  assert.equal(unknown.cost.estimatedUsd, null);
  assert.equal(unknown.cost.unpricedCalls, 1);
  assert.equal(unknown.model.errors, 1);
  assert.equal(unknown.model.timeouts, 1);
  const zero = summarizeEvents(events, window, { pricing, capUsd: 0 });
  assert.equal(zero.cost.shareOfCap, null);
  assert.equal(zero.cost.capExceeded, true);
});
