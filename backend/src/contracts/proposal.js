import Ajv from 'ajv';
import { SchemaValidationError } from './validate.js';

const object = (properties, required = Object.keys(properties)) => ({
  type: 'object',
  additionalProperties: false,
  properties,
  required,
});
const id = { type: 'string', pattern: '^[A-Za-z0-9_-]{1,64}$' };
const score = { type: 'integer', minimum: 0, maximum: 10 };
const reason = { type: 'string', minLength: 1, maxLength: 500 };
export const proposalRequestSchema = object(
  {
    date: { type: 'string', format: 'date' },
    endDate: { type: 'string', format: 'date' },
    startPlaceId: id,
    startMinute: { type: 'integer', minimum: 0, maximum: 1439 },
    endMinute: { type: 'integer', minimum: 1, maximum: 1440 },
    type: {
      type: 'string',
      pattern: '^[a-z0-9]+(?:-[a-z0-9]+)*$',
      maxLength: 64,
    },
    district: {
      type: 'string',
      pattern: '^[a-z0-9]+(?:-[a-z0-9]+)*$',
      maxLength: 64,
    },
    priceLevel: { type: 'integer', minimum: 1, maximum: 4 },
  },
  ['date', 'startPlaceId', 'startMinute', 'endMinute'],
);
export const candidateScoreSchema = object({
  placeId: id,
  score,
  reason,
  memberScores: {
    type: 'array',
    minItems: 1,
    maxItems: 30,
    items: object({ memberRef: id, score, reason }),
  },
  timeOfDay: { enum: ['morning', 'afternoon', 'evening'] },
});
export const proposalSchema = object({
  request: proposalRequestSchema,
  candidates: {
    type: 'array',
    minItems: 8,
    maxItems: 12,
    items: candidateScoreSchema,
  },
});
const ajv = new Ajv({ allErrors: true, jsonPointers: true, format: 'full' });
const validators = new Map([
  ['request', ajv.compile(proposalRequestSchema)],
  ['proposal', ajv.compile(proposalSchema)],
]);
/** @param {'request'|'proposal'} boundary @param {unknown} value */
export function parseProposal(boundary, value) {
  const validate = validators.get(boundary);
  if (!validate(value))
    throw new SchemaValidationError(
      `candidate ${boundary}`,
      validate.errors ?? [],
    );
  return value;
}
