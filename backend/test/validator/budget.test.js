import test from 'node:test';
import assert from 'node:assert/strict';
import {
  costFor,
  setup,
  hasRule,
  everyoneChooses,
} from '../fixtures/validator.js';
import { createMockPlan, mockSession } from '../../src/data/mock/dataset.js';
import { createMockDataReader } from '../../src/data/mock.js';
import { ValidatorDependencyError } from '../../src/validator/index.js';

test('budget accepts exact lowest cap and total; one dong over either limit is rejected', async () => {
  const base = createMockDataReader();
  const group = await base.getGroup(mockSession);
  const { validate } = setup({
    reader: { getGroup: async () => structuredClone(group) },
    computeCost: () => costFor(50000),
  });
  group.totalBudgetVnd = 200000;
  assert.equal((await validate(createMockPlan(), mockSession)).valid, true);
  group.totalBudgetVnd = 199999;
  hasRule(await validate(createMockPlan(), mockSession), 'budget');
  group.totalBudgetVnd = 300000;
  group.members[0].capVnd = 49999;
  hasRule(await validate(createMockPlan(), mockSession), 'budget');
});

test('a higher personal cap cannot bypass the lowest group cap', async () => {
  const cost = costFor();
  cost.perMember[3].amountVnd = 50001; // Own cap is 100000, group minimum is 50000.
  cost.totalVnd = 80001;
  hasRule(
    await setup({ computeCost: () => cost }).validate(
      createMockPlan(),
      mockSession,
    ),
    'budget',
  );
});

test('single-person groups use that member cap and reject a one-dong excess', async () => {
  const group = await createMockDataReader().getGroup(mockSession);
  group.members = [group.members[0]];
  let amount = 50000;
  const { validate } = setup({
    reader: { getGroup: async () => group },
    computeCost: () => ({
      currency: 'VND',
      totalVnd: amount,
      perMember: [{ memberRef: 'member-1', amountVnd: amount }],
    }),
  });
  assert.equal(
    (
      await validate(
        {
          days: [
            {
              ...createMockPlan().days[0],
              stops: [
                {
                  ...createMockPlan().days[0].stops[0],
                  items: everyoneChooses('mock-place-1', ['member-1']),
                },
              ],
            },
          ],
        },
        mockSession,
      )
    ).valid,
    true,
  );
  amount++;
  hasRule(
    await validate(
      {
        days: [
          {
            ...createMockPlan().days[0],
            stops: [
              {
                ...createMockPlan().days[0].stops[0],
                items: everyoneChooses('mock-place-1', ['member-1']),
              },
            ],
          },
        ],
      },
      mockSession,
    ),
    'budget',
  );
});

test('zero budgets/caps permit only zero spending', async () => {
  const group = await createMockDataReader().getGroup(mockSession);
  group.totalBudgetVnd = 0;
  group.members[0].capVnd = 0;
  const options = { reader: { getGroup: async () => group } };
  assert.equal(
    (
      await setup({ ...options, computeCost: () => costFor(0) }).validate(
        createMockPlan(),
        mockSession,
      )
    ).valid,
    true,
  );
  hasRule(
    await setup({ ...options, computeCost: () => costFor(1) }).validate(
      createMockPlan(),
      mockSession,
    ),
    'budget',
  );
});

test('each invocation rereads caps and recomputes cost for a later Save check', async () => {
  const group = await createMockDataReader().getGroup(mockSession);
  let calls = 0;
  const { validate } = setup({
    reader: { getGroup: async () => structuredClone(group) },
    computeCost: () => {
      calls++;
      return costFor();
    },
  });
  assert.equal((await validate(createMockPlan(), mockSession)).valid, true);
  group.members[0].capVnd = 9999;
  hasRule(await validate(createMockPlan(), mockSession), 'budget');
  assert.equal(calls, 2);
});

test('inconsistent cost totals/member coverage or invalid amounts are dependency errors', async () => {
  for (const mutate of [
    (cost) => {
      cost.totalVnd--;
    },
    (cost) => {
      cost.perMember.pop();
      cost.totalVnd = 30000;
    },
    (cost) => {
      cost.perMember[0].memberRef = 'outsider';
    },
    (cost) => {
      cost.perMember[0].memberRef = 'member-2';
    },
    (cost) => {
      cost.perMember[0].amountVnd = -1;
    },
    (cost) => {
      cost.perMember[0].amountVnd = 1.5;
    },
    (cost) => {
      cost.perMember[0].amountVnd = '10000';
    },
    (cost) => {
      cost.totalVnd = Number.MAX_SAFE_INTEGER + 1;
    },
    (cost) => {
      cost.perMember.forEach((member) => {
        member.amountVnd = Number.MAX_SAFE_INTEGER;
      });
    },
  ]) {
    const cost = costFor();
    mutate(cost);
    await assert.rejects(
      setup({ computeCost: () => cost }).validate(
        createMockPlan(),
        mockSession,
      ),
      (error) =>
        error instanceof ValidatorDependencyError &&
        error.dependency === 'cost',
    );
  }
});
