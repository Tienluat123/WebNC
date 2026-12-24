export const reportLabels = {
  kind: { enum: ['closed', 'wrong_price', 'too_far', 'poor_fit'] },
  placeId: { type: 'string', pattern: '^[A-Za-z0-9_-]{1,64}$' },
};
const index = { type: 'integer', minimum: 0, maximum: 2147483647 };
const fields = {
  ...reportLabels,
  dayIndex: index,
  stopIndex: index,
  note: { type: 'string', maxLength: 500, pattern: '^[^\\u0000]*$' },
};
export const reportInput = {
  type: 'object',
  properties: fields,
  required: ['placeId', 'kind', 'dayIndex', 'stopIndex'],
  additionalProperties: false,
};
const uuid = {
  type: 'string',
  pattern: '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$',
};
const properties = {
  ...fields,
  id: uuid,
  runId: uuid,
  createdAt: { type: 'string', format: 'date-time' },
};
export const reportSchema = {
  type: 'object',
  properties,
  required: Object.keys(properties),
  additionalProperties: false,
};
