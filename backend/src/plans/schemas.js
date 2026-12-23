import Ajv from 'ajv';
import { planSchema } from '../contracts/schemas.js';
import { Problem } from '../places.js';

const id = { type: 'string', pattern: '^[A-Za-z0-9_-]{1,64}$' };
const revision = {
  type: 'integer',
  minimum: 1,
  maximum: Number.MAX_SAFE_INTEGER,
};
const ids = (minItems = 0) => ({
  type: 'array',
  items: id,
  minItems,
  maxItems: 12,
  uniqueItems: true,
});
const object = (properties) => ({
  type: 'object',
  additionalProperties: false,
  properties,
  required: Object.keys(properties),
});
const ajv = new Ajv({ allErrors: true, jsonPointers: true, format: 'full' });
const validators = {
  openRun: ajv.compile(object({ mode: { enum: ['ai', 'manual'] } })),
  create: ajv.compile(object({ candidatePlaceIds: ids(8) })),
  candidates: ajv.compile(
    object({ revision, selectedPlaceIds: ids(), pinnedPlaceIds: ids() }),
  ),
  confirm: ajv.compile(object({ revision })),
  reopen: ajv.compile(object({ revision })),
  schedule: ajv.compile(object({ revision, plan: planSchema })),
  generate: ajv.compile(
    object({
      revision,
      days: {
        ...planSchema.properties.days,
        maxItems: 14,
        items: object(
          Object.fromEntries(
            Object.entries(planSchema.properties.days.items.properties).filter(
              ([name]) => name !== 'stops',
            ),
          ),
        ),
      },
    }),
  ),
  save: ajv.compile(object({ revision })),
};

/** @param {keyof typeof validators} operation @param {unknown} input */
export function parseBody(operation, input) {
  const validate = validators[operation];
  if (!validate(input))
    throw new Problem(
      400,
      'validation',
      'Invalid request',
      'The request body is invalid.',
      (validate.errors || []).map(({ dataPath, keyword }) => ({
        pointer: dataPath || '/',
        detail: keyword,
      })),
    );
}

/** @param {string} id */
export function parseDraftId(id) {
  if (
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)
  )
    throw new Problem(
      400,
      'validation',
      'Invalid request',
      'The draft ID must be a UUID.',
      [{ parameter: 'id', detail: 'must be a UUID' }],
    );
}
