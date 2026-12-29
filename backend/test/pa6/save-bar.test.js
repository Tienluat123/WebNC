import test from 'node:test';
import assert from 'node:assert/strict';
import { saveState } from '../../../frontend/src/features/planner/review/saveState.ts';

/** @returns {import('../../../frontend/src/api/plans.ts').Cost} */
const cost = (/** @type {number[]} */ ...amounts) => ({
  currency: 'VND',
  totalVnd: amounts.reduce((sum, value) => sum + value, 0),
  perMember: amounts.map((amountVnd, index) => ({
    memberRef: `member-${index + 1}`,
    amountVnd,
  })),
});
/** @type {import('../../../frontend/src/features/planner/review/saveState.ts').ReviewState} */
const good = {
  dirty: false,
  reviewed: true,
  blocked: false,
  ready: true,
  busy: false,
  cost: cost(100000, 100000),
  validation: { valid: true, violations: [] },
};
/** @type {import('../../../frontend/src/api/plans.ts').ValidationResult['violations'][number]} */
const violation = { rule: 'budget', detail: 'Over the cap.' };

test('Save is locked in exactly the same cases as before', () => {
  const flags = [false, true];
  let checked = 0;
  for (const dirty of flags)
    for (const reviewed of flags)
      for (const blocked of flags)
        for (const ready of flags)
          for (const busy of flags)
            for (const money of [null, good.cost])
              for (const validation of [
                null,
                good.validation,
                { valid: false, violations: [violation] },
              ]) {
                const locked =
                  busy ||
                  dirty ||
                  blocked ||
                  !reviewed ||
                  !ready ||
                  !money ||
                  !validation?.valid;
                const state = saveState({
                  dirty,
                  reviewed,
                  blocked,
                  ready,
                  busy,
                  cost: money,
                  validation,
                });
                assert.equal(state.canSave, !locked);
                checked += 1;
              }
  assert.equal(checked, 192);
});

test('an edited or unreviewed schedule is unchecked and shows no old cost', () => {
  for (const patch of [{ dirty: true }, { reviewed: false }]) {
    const state = saveState({ ...good, ...patch });
    assert.equal(state.status, 'unchecked');
    assert.equal(state.highestVnd, null);
  }
});

test('violations are counted, and a refused save asks for a new check', () => {
  const failed = saveState({
    ...good,
    validation: { valid: false, violations: [violation, violation] },
  });
  assert.equal(failed.status, 'violations');
  assert.equal(failed.violations, 2);
  assert.equal(saveState({ ...good, blocked: true }).status, 'recheck');
  assert.equal(saveState({ ...good, cost: null }).status, 'recheck');
  assert.equal(saveState(good).status, 'passed');
});

test('the bar shows the highest amount and says when members differ', () => {
  const same = saveState(good);
  assert.equal(same.highestVnd, 100000);
  assert.equal(same.sameForAll, true);
  const mixed = saveState({ ...good, cost: cost(90000, 210000, 150000) });
  assert.equal(mixed.highestVnd, 210000);
  assert.equal(mixed.sameForAll, false);
});
