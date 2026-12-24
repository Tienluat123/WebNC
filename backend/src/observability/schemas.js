import Ajv from 'ajv';
import { toolSchemas } from '../contracts/schemas.js';
import { reportLabels } from '../reports/schemas.js';

const number = { type: 'number', minimum: 0 };
const integer = {
  type: 'integer',
  minimum: 0,
  maximum: Number.MAX_SAFE_INTEGER,
};
const nullableCount = { anyOf: [integer, { type: 'null' }] };
const boolean = { type: 'boolean' };
const label = (...values) => ({ enum: values });
const object = (properties) => ({
  type: 'object',
  additionalProperties: false,
  properties,
  required: Object.keys(properties),
});
export const RULE_LABELS = [
  'existence',
  'opening-hours',
  'travel-gap',
  'budget',
  'rain',
  'selection',
];
export const MODEL_LABELS = ['gemini-3.5-flash-lite', 'synthetic', 'unknown'];
export const eventMetricSchemas = {
  problem_reported: object(reportLabels),
  request_opened: object({ mode: label('ai', 'manual') }),
  model_call: object({
    model: label(...MODEL_LABELS),
    durationMs: number,
    ok: boolean,
    error: label('none', 'provider', 'timeout', 'invalid', 'unavailable'),
    status: {
      anyOf: [
        { type: 'integer', minimum: 100, maximum: 599 },
        { type: 'null' },
      ],
    },
    providerRequests: { ...integer, minimum: 1 },
    inputTokens: nullableCount,
    outputTokens: nullableCount,
    thinkingTokens: nullableCount,
  }),
  tool_call: object({
    tool: label(...Object.keys(toolSchemas), 'unknown'),
    source: label('model', 'backend'),
    durationMs: number,
    schemaValid: boolean,
    ok: boolean,
  }),
  repair_round: object({ round: { ...integer, minimum: 1 } }),
  validator_run: object({
    phase: label('agent', 'review', 'save'),
    durationMs: number,
    valid: boolean,
    violations: integer,
    rules: { type: 'array', uniqueItems: true, items: label(...RULE_LABELS) },
  }),
  run_limited: object({
    reason: label('timeout', 'tool-limit', 'repair-limit'),
    elapsedMs: number,
    toolCalls: integer,
    repairRounds: integer,
  }),
  schedule_edited: object({
    revision: { ...integer, minimum: 1 },
    source: label('ai', 'manual'),
  }),
  plan_saved: object({
    revision: { ...integer, minimum: 1 },
    elapsedMs: number,
  }),
};
const ajv = new Ajv({ allErrors: true });
const validators = new Map(
  Object.entries(eventMetricSchemas).map(([name, schema]) => [
    name,
    ajv.compile(schema),
  ]),
);

/** Reject unexpected fields instead of attempting to redact arbitrary content. */
export function validateEventMetrics(event, value) {
  const validate = validators.get(event);
  if (!validate || !validate(value))
    throw new TypeError('Invalid run event metrics.');
}
