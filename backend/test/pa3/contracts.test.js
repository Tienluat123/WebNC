import test from 'node:test';
import assert from 'node:assert/strict';
import { toolSchemas } from '../../src/contracts/schemas.js';
import {
  parseDataset,
  parsePlan,
  parseToolArgs,
  parseToolResult,
  SchemaValidationError,
} from '../../src/contracts/validate.js';
import {
  createMockDataset,
  createMockPlan,
} from '../../src/data/mock/dataset.js';

const dataset = createMockDataset();
const plan = createMockPlan();
const { menu, ...summary } = dataset.places[0];
/** @type {[import('../../src/contracts/types.ts').ToolName, unknown, unknown][]} */
const examples = [
  [
    'get_profile',
    { member: 'self' },
    {
      members: [
        { memberRef: 'member-1', interests: ['cafe'], visitedPlaceIds: [] },
      ],
    },
  ],
  [
    'search_places',
    { type: 'cafe', date: '2026-12-01', atMinute: 510 },
    { datasetVersion: dataset.version, places: [summary] },
  ],
  [
    'get_menu',
    { placeId: summary.id },
    { placeId: summary.id, ticketPriceVnd: 0, items: menu },
  ],
  [
    'get_travel_time',
    { fromPlaceId: 'mock-start', toPlaceId: summary.id },
    { minutes: 17 },
  ],
  ['get_weather', { date: '2026-12-01' }, dataset.weather],
  [
    'compute_cost',
    { plan },
    {
      currency: 'VND',
      totalVnd: 40000,
      perMember: [1, 2, 3, 4].map((i) => ({
        memberRef: `member-${i}`,
        amountVnd: 10000,
      })),
    },
  ],
  [
    'validate_plan',
    { plan },
    {
      valid: false,
      violations: [
        { rule: 'rain', detail: 'Outdoor stop exceeds the rain threshold.' },
      ],
    },
  ],
];

test('profile tool accepts only the current-session scope marker', () => {
  assert.deepEqual(parseToolArgs('get_profile', { member: 'self' }), {
    member: 'self',
  });
  for (const args of [
    {},
    { member: 'member-2' },
    { member: 'self', userId: 'x' },
  ])
    assert.throws(
      () => parseToolArgs('get_profile', args),
      SchemaValidationError,
    );
});

test('internal schemas cover exactly the seven brief tools and accept shared examples', () => {
  assert.deepEqual(
    Object.keys(toolSchemas).sort(),
    examples.map(([name]) => name).sort(),
  );
  parseDataset(dataset);
  parsePlan(plan);
  for (const [name, args, result] of examples) {
    assert.deepEqual(parseToolArgs(name, args), args);
    assert.deepEqual(parseToolResult(name, result), result);
  }
});

for (const [name, args] of examples) {
  test(`${name} rejects caller/group selectors and unknown arguments without mutating input`, () => {
    for (const field of [
      'userId',
      'groupId',
      'ownerId',
      'memberId',
      'unknown',
    ]) {
      const invalid = {
        .../** @type {object} */ (args),
        [field]: 'private-value',
      };
      const original = structuredClone(invalid);
      assert.throws(() => parseToolArgs(name, invalid), SchemaValidationError);
      assert.deepEqual(invalid, original);
    }
  });
}

test('schema errors reject coercion, impossible dates and unpaired date/time filters', () => {
  for (const args of [
    { priceLevel: '1' },
    { date: '2026-02-30', atMinute: 600 },
    { date: '2026-12-01' },
    { atMinute: 600 },
    { date: '2026-12-01', atMinute: 1440 },
  ])
    assert.throws(
      () => parseToolArgs('search_places', args),
      SchemaValidationError,
    );
  assert.throws(() => parseToolArgs('get_menu', []), SchemaValidationError);
  assert.throws(() => {
    // @ts-expect-error An unlisted tool is forbidden at both type and runtime boundaries.
    parseToolArgs('read_database', {});
  }, SchemaValidationError);
});

test('plan schema rejects model totals, nested identity fields and invalid item quantities', () => {
  assert.throws(
    () => parsePlan({ ...plan, totalVnd: 0 }),
    SchemaValidationError,
  );
  const nested = structuredClone(plan);
  Object.assign(nested.days[0].stops[0], { userId: 'private-value' });
  assert.throws(() => parsePlan(nested), SchemaValidationError);
  for (const quantity of [0, -1, 1.5, '1', Number.MAX_SAFE_INTEGER + 1]) {
    const invalid = structuredClone(plan);
    Object.assign(invalid.days[0].stops[0].items[0], { quantity });
    assert.throws(() => parsePlan(invalid), SchemaValidationError);
  }
});

test('dataset rejects missing price/menu, malformed weekly hours and non-integer VND', () => {
  for (const field of ['ticketPriceVnd', 'menu', 'openingHours']) {
    const invalid = structuredClone(dataset);
    Reflect.deleteProperty(invalid.places[0], field);
    assert.throws(() => parseDataset(invalid), SchemaValidationError);
  }
  const invalid = structuredClone(dataset);
  invalid.places[0].openingHours[0].weekday = 7;
  assert.throws(() => parseDataset(invalid), SchemaValidationError);
  invalid.places[0].openingHours[0].weekday = 1;
  invalid.places[0].menu[0].priceVnd = 10000.5;
  assert.throws(() => parseDataset(invalid), SchemaValidationError);
});

test('model results exclude personal identifiers and distinguish validation failure from success', () => {
  const profile = {
    members: [
      {
        memberRef: 'member-1',
        interests: [],
        visitedPlaceIds: [],
        email: 'private-value',
      },
    ],
  };
  assert.throws(
    () => parseToolResult('get_profile', profile),
    SchemaValidationError,
  );
  for (const result of [
    { valid: true, violations: [{ rule: 'budget', detail: 'Exceeded cap.' }] },
    { valid: false, violations: [] },
    {
      valid: false,
      violations: [{ rule: 'unknown-rule', detail: 'Invalid rule.' }],
    },
  ])
    assert.throws(
      () => parseToolResult('validate_plan', result),
      SchemaValidationError,
    );
  assert.deepEqual(
    parseToolResult('validate_plan', { valid: true, violations: [] }),
    { valid: true, violations: [] },
  );
  assert.throws(
    () =>
      parseToolResult('compute_cost', {
        currency: 'VND',
        totalVnd: -1,
        perMember: [],
      }),
    SchemaValidationError,
  );
});

test('structured schema errors do not include rejected payload values', () => {
  try {
    parseToolArgs('get_profile', { userId: 'do-not-echo-this' });
    assert.fail('Expected a schema error');
  } catch (error) {
    assert.ok(error instanceof SchemaValidationError);
    assert.equal(error.code, 'INVALID_SCHEMA');
    assert.ok(error.issues.length > 0);
    assert.ok(!JSON.stringify(error).includes('do-not-echo-this'));
  }
});
