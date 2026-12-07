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

test('class ticket allocations replace admission once per member, including reduced/free tickets', async () => {
  const { createClassDataReader, CLASS_DATA_DIR } =
    await import('../../src/data/class-dataset.js');
  const base = createMockDataReader();
  const catalogue = createClassDataReader(CLASS_DATA_DIR);
  const reader = {
    ...catalogue,
    getGroup: (session) => base.getGroup(session),
  };
  const plan = createMockPlan();
  plan.days[0].stops[0].placeId = 'p001';
  plan.days[0].stops[0].items = [
    { memberRef: 'member-1', itemId: 'p001-m1', quantity: 1 },
    { memberRef: 'member-2', itemId: 'p001-m2', quantity: 1 },
    { memberRef: 'member-3', itemId: 'p001-m3', quantity: 1 },
  ];
  const cost = await calculatePlanCost(reader, mockSession, plan);
  assert.equal(cost.totalVnd, 90000);
  assert.deepEqual(
    cost.perMember.map((member) => member.amountVnd),
    [60000, 30000, 0, 0],
  );
});
