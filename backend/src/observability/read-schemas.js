import { eventMetricSchemas } from './schemas.js';

const number = { type: 'number', minimum: 0 };
const integer = { type: 'integer', minimum: 0 };
const nullable = (schema) => ({ anyOf: [schema, { type: 'null' }] });
const date = { type: 'string', format: 'date-time' };
const runId = { type: 'string', format: 'uuid' };
const sequence = { type: 'string', pattern: '^[1-9][0-9]{0,18}$' };
const object = (properties) => ({
  type: 'object',
  additionalProperties: false,
  properties,
  required: Object.keys(properties),
});
const run = object({ runId, mode: { enum: ['ai', 'manual'] }, openedAt: date });
export const dashboardSchema = object({
  window: object({ start: date, end: date, hours: { enum: [1, 6, 24] } }),
  metrics: object({
    plans: object({ count: integer, perHour: number }),
    latencyMs: object({
      p50: nullable(number),
      p90: nullable(number),
      samples: integer,
    }),
    tools: object({
      total: integer,
      schemaValid: integer,
      schemaValidShare: nullable({ ...number, maximum: 1 }),
    }),
    repairs: object({ rounds: integer }),
    validator: object({
      runs: integer,
      blockedRuns: integer,
      violations: integer,
    }),
    limits: object({
      runs: integer,
      timeoutRuns: integer,
      toolRuns: integer,
      repairRuns: integer,
    }),
    model: object({
      calls: integer,
      providerRequests: integer,
      errors: integer,
      timeouts: integer,
      durationMs: number,
    }),
    cost: object({
      estimatedUsd: nullable(number),
      unpricedCalls: integer,
      capUsd: nullable(number),
      shareOfCap: nullable(number),
      capExceeded: nullable({ type: 'boolean' }),
    }),
  }),
  runs: { type: 'array', maxItems: 20, items: run },
});
const traceEvent = {
  ...object({
    id: sequence,
    level: { enum: ['info', 'warn'] },
    time: date,
    service: { const: 'planner' },
    runId,
    event: { type: 'string' },
    metrics: { type: 'object' },
    costEstimateUsd: nullable(number),
  }),
  oneOf: Object.entries(eventMetricSchemas).map(([name, schema]) => ({
    properties: { event: { const: name }, metrics: schema },
  })),
};
export const traceSchema = object({
  run,
  events: { type: 'array', maxItems: 100, items: traceEvent },
  nextAfter: nullable(sequence),
});
