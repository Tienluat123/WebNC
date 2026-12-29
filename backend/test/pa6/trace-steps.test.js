import test from 'node:test';
import assert from 'node:assert/strict';
import { eventMetricSchemas } from '../../src/observability/schemas.js';
import {
  countSteps,
  durationShare,
  longestStep,
  stepFailed,
  stepTime,
  stepKind,
} from '../../../frontend/src/utils/traceSteps.ts';

const step = (event, durationMs) => ({
  event,
  metrics: durationMs === undefined ? {} : { durationMs },
});

test('model, tool, validator and repair each have their own kind', () => {
  assert.equal(stepKind('model_call'), 'model');
  assert.equal(stepKind('tool_call'), 'tool');
  assert.equal(stepKind('validator_run'), 'validator');
  assert.equal(stepKind('repair_round'), 'repair');
  const others = Object.keys(eventMetricSchemas).filter(
    (event) => stepKind(event) === 'other',
  );
  assert.deepEqual(others.sort(), [
    'plan_saved',
    'problem_reported',
    'request_opened',
    'run_limited',
    'schedule_edited',
  ]);
});

test('bars are proportional to the longest step', () => {
  const events = [
    step('request_opened'),
    step('model_call', 4000),
    step('tool_call', 1000),
  ];
  const longest = longestStep(events);
  assert.equal(longest, 4000);
  assert.equal(durationShare(events[1], longest), 1);
  assert.equal(durationShare(events[2], longest), 0.25);
});

test('a step without a duration has no bar', () => {
  assert.equal(durationShare(step('repair_round'), 4000), null);
  assert.equal(longestStep([]), 0);
  assert.equal(longestStep([step('repair_round')]), 0);
});

test('zero durations do not divide by zero', () => {
  const events = [step('tool_call', 0)];
  assert.equal(durationShare(events[0], longestStep(events)), 0);
});

test('the legend counts the four kinds and leaves the others out', () => {
  assert.deepEqual(
    countSteps([
      step('request_opened'),
      step('tool_call', 1),
      step('tool_call', 2),
      step('validator_run', 3),
    ]),
    { model: 0, tool: 2, validator: 1, repair: 0 },
  );
});

test('only steps that went wrong are marked as failed', () => {
  const failed = (event, metrics) => stepFailed({ event, metrics });
  assert.equal(failed('model_call', { ok: true }), false);
  assert.equal(failed('model_call', { ok: false }), true);
  assert.equal(failed('tool_call', { ok: true, schemaValid: true }), false);
  assert.equal(failed('tool_call', { ok: true, schemaValid: false }), true);
  assert.equal(failed('tool_call', { ok: false, schemaValid: true }), true);
  assert.equal(failed('validator_run', { valid: true }), false);
  assert.equal(failed('validator_run', { valid: false }), true);
  assert.equal(failed('run_limited', { reason: 'timeout' }), true);
  assert.equal(failed('repair_round', { round: 1 }), false);
});

test('short durations read in milliseconds and long ones in seconds', () => {
  assert.equal(stepTime(12.31), '12 ms');
  assert.equal(stepTime(0.4), '< 1 ms');
  assert.equal(stepTime(999.7), '1 giây');
  assert.equal(stepTime(2134.52), '2,1 giây');
  assert.equal(stepTime(0), '0 ms');
});
