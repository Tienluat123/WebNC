import test from 'node:test';
import assert from 'node:assert/strict';
import { createMockDataReader } from '../../src/data/mock.js';
import { createMockPlan, mockSession } from '../../src/data/mock/dataset.js';
import { calculatePlanCost } from '../../src/cost/index.js';

test('calculatePlanCost returns checked ticket and menu totals per member', async () => {
  const cost = await calculatePlanCost(
    createMockDataReader(),
    mockSession,
    createMockPlan(),
  );

  assert.deepEqual(cost, {
    currency: 'VND',
    totalVnd: 40000,
    perMember: [
      { memberRef: 'member-1', amountVnd: 10000 },
      { memberRef: 'member-2', amountVnd: 10000 },
      { memberRef: 'member-3', amountVnd: 10000 },
      { memberRef: 'member-4', amountVnd: 10000 },
    ],
  });
});

test('calculatePlanCost rejects an allocation outside the session group', async () => {
  const plan = createMockPlan();
  plan.days[0].stops[0].items[0].memberRef = 'not-a-member';

  await assert.rejects(
    calculatePlanCost(createMockDataReader(), mockSession, plan),
    /** @param {any} error */
    (error) => error.code === 'MEMBER_NOT_IN_SESSION',
  );
});
