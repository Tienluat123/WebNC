export const SLO = Object.freeze({
  targetShare: 0.9,
  maxDurationMs: 60_000,
  minSamples: 5,
  windowMs: 3_600_000,
  intervalMs: 900_000,
  cooldownMs: 3_600_000,
});

const object = (properties) => ({
  type: 'object',
  additionalProperties: false,
  properties,
  required: Object.keys(properties),
});
const date = { type: 'string', format: 'date-time' };
const nullable = (schema) => ({ anyOf: [schema, { type: 'null' }] });
const count = { type: 'integer', minimum: 0, maximum: 50_000 };
export const sloCheckSchema = object({
  sloId: { const: 'model-requests-60s' },
  windowStart: date,
  windowEnd: date,
  checkedAt: date,
  source: { enum: ['run-events', 'intentional-test'] },
  deliveryConfigured: { type: 'boolean' },
  status: { enum: ['met', 'missed', 'insufficient'] },
  samples: count,
  good: count,
  goodShare: nullable({ type: 'number', minimum: 0, maximum: 1 }),
  targetShare: { const: SLO.targetShare },
  maxDurationMs: { const: SLO.maxDurationMs },
  minSamples: { const: SLO.minSamples },
});
export const sloAlertSchema = object({
  id: { type: 'string', format: 'uuid' },
  createdAt: date,
  intentional: { type: 'boolean' },
  check: sloCheckSchema,
  status: { enum: ['pending', 'sent', 'failed'] },
  sentAt: nullable(date),
  failure: nullable({ const: 'notification-failed' }),
});
export const sloHistorySchema = object({
  definition: object(
    Object.fromEntries(
      Object.entries(SLO).map(([key, value]) => [key, { const: value }]),
    ),
  ),
  lastCheck: nullable(sloCheckSchema),
  alerts: { type: 'array', maxItems: 20, items: sloAlertSchema },
});
