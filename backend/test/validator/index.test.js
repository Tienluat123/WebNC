import test from 'node:test';
import assert from 'node:assert/strict';
import { costFor, setup, everyoneChooses } from '../fixtures/validator.js';
import { createMockPlan, mockSession } from '../../src/data/mock/dataset.js';
import { ValidatorDependencyError } from '../../src/validator/index.js';
import { SchemaValidationError } from '../../src/contracts/validate.js';

test('valid plans produce the seven-tool validation result without mutating inputs', async () => {
  const plan = createMockPlan();
  const original = structuredClone(plan);
  let calls = 0;
  const { validate } = setup({
    computeCost: (input, session) => {
      calls++;
      assert.deepEqual(input, original);
      assert.deepEqual(session, { ...mockSession });
      input.days.length = 0;
      Object.assign(session, { userId: 'mutated-by-cost' });
      return costFor();
    },
  });
  assert.deepEqual(await validate(plan, mockSession), {
    valid: true,
    violations: [],
  });
  assert.equal(calls, 1);
  assert.deepEqual(plan, original);
  assert.equal(mockSession.userId, 'synthetic-user-1');
});

test('schema is checked before data/cost access; client prices, totals and identity fields are forbidden', async () => {
  const fail = async () => assert.fail('Dependency must not be called');
  const { validate } = setup({
    reader: {
      getPlace: fail,
      getGroup: fail,
      getTravelTime: fail,
      getWeather: fail,
    },
    computeCost: fail,
  });
  for (const field of ['totalVnd', 'cost', 'groupId', 'userId', 'saved']) {
    await assert.rejects(
      validate({ ...createMockPlan(), [field]: 'untrusted' }, mockSession),
      SchemaValidationError,
    );
  }
  for (const quantity of [0, -1, 1.5, '2']) {
    const plan = createMockPlan();
    Object.assign(plan.days[0].stops[0].items[0], { quantity });
    await assert.rejects(validate(plan, mockSession), SchemaValidationError);
  }
  const plan = createMockPlan();
  plan.days[0].date = '2026-02-30';
  await assert.rejects(validate(plan, mockSession), SchemaValidationError);
  const invalidContext = { ...mockSession, ownerId: 'other' };
  await assert.rejects(
    validate(createMockPlan(), invalidContext),
    SchemaValidationError,
  );
});

test('unexpected reader/cost failures and invalid travel values fail closed with redacted errors', async () => {
  const secret = 'private-credential-must-not-appear';
  for (const name of [
    'getGroup',
    'getPlace',
    'getTravelTime',
    'getWeather',
    'computeCost',
  ]) {
    const fail = async () => {
      throw new Error(secret);
    };
    const plan = createMockPlan();
    Object.assign(plan.days[0].stops[0], {
      placeId: 'mock-place-3',
      items: everyoneChooses('mock-place-3'),
    });
    const options =
      name === 'computeCost'
        ? { computeCost: fail }
        : { reader: { [name]: fail } };
    await assert.rejects(
      setup(options).validate(plan, mockSession),
      (error) =>
        error instanceof ValidatorDependencyError &&
        !`${error.message}${JSON.stringify(error)}`.includes(secret),
    );
  }
  for (const minutes of [-1, 1.5, NaN, '10']) {
    const { validate } = setup({
      reader: {
        // @ts-expect-error Intentionally corrupted reader data.
        getTravelTime: async () => minutes,
      },
    });
    await assert.rejects(
      validate(createMockPlan(), mockSession),
      ValidatorDependencyError,
    );
  }
});
