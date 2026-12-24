import test from 'node:test';
import assert from 'node:assert/strict';
import { compare, median, measureRun } from '../../scripts/study-report.mjs';

const at = (second) => new Date(Date.UTC(2026, 11, 24) + second * 1000);
const event = (second, name, metrics = {}) => ({
  time: at(second),
  event: name,
  metrics,
});
const aiRun = (start, length) => [
  event(start, 'request_opened', { mode: 'ai' }),
  event(start + 1, 'model_call'),
  event(start + 2, 'validator_run', { valid: false, violations: 3 }),
  event(start + 3, 'repair_round', { round: 1 }),
  event(start + 4, 'schedule_edited', { source: 'ai' }),
  event(start + 5, 'schedule_edited', { source: 'manual' }),
  event(start + length, 'plan_saved'),
  // A shared edit after Save is not part of the measured work.
  event(start + length + 9, 'validator_run', { valid: false, violations: 7 }),
  event(start + length + 9, 'schedule_edited', { source: 'manual' }),
];
const manualRun = (start, length) => [
  event(start, 'request_opened', { mode: 'manual' }),
  event(start + length, 'plan_saved'),
];

test('a run is measured from request_opened to the first plan_saved', () => {
  assert.deepEqual(measureRun(aiRun(0, 60), 'ai'), {
    ms: 60_000,
    blockedRuns: 1,
    violations: 3,
    repairs: 1,
    edits: 1,
    limits: [],
  });
});

test('unusable runs are refused, never filled in', () => {
  assert.throws(() => measureRun([], 'ai'), /request_opened/);
  assert.throws(() => measureRun(aiRun(0, 60).slice(0, 5), 'ai'), /plan_saved/);
  assert.throws(() => measureRun(manualRun(0, 60), 'ai'), /Expected a ai run/);
  assert.throws(
    () =>
      measureRun(
        [
          event(0, 'request_opened', { mode: 'manual' }),
          event(1, 'model_call'),
          event(2, 'plan_saved'),
        ],
        'manual',
      ),
    /model call/,
  );
});

test('the conclusion uses the median ratio and the order found in the log', () => {
  const log = new Map([
    ['a1', aiRun(0, 100)],
    ['m1', manualRun(500, 400)],
    ['m2', manualRun(1000, 100)],
    ['a2', aiRun(2000, 150)],
  ]);
  const runs = [
    { id: 's01', aiRun: 'a1', manualRun: 'm1' },
    { id: 's02', aiRun: 'a2', manualRun: 'm2' },
  ];
  const result = compare(runs, log);
  assert.deepEqual(
    result.rows.map(({ first, ratio }) => [first, ratio]),
    [
      ['ai', 0.25],
      ['manual', 1.5],
    ],
  );
  assert.equal(result.median, 0.875);
  assert.equal(result.met, false);
  assert.equal(median([3, 1, 2]), 2);
  assert.throws(
    () => compare([runs[0], { ...runs[1], aiRun: 'a1' }], log),
    /used twice/,
  );
});
