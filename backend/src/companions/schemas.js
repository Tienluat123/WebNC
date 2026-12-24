export const INTERESTS = Object.freeze({
  coffee: 'Cà phê',
  museum: 'Bảo tàng',
  'street-food': 'Món ăn đường phố',
  parks: 'Công viên',
  art: 'Nghệ thuật',
  shopping: 'Mua sắm',
  history: 'Lịch sử',
  nightlife: 'Đi chơi buổi tối',
});
export const CANDIDATE_LIMIT = 12;
export const uuidPattern = /^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i;
const object = (properties) => ({
  type: 'object',
  additionalProperties: false,
  properties,
  required: Object.keys(properties),
});
const interests = {
  type: 'array',
  maxItems: 8,
  uniqueItems: true,
  items: { enum: Object.keys(INTERESTS) },
};
const id = { type: 'string', format: 'uuid' };
const score = { type: 'integer', minimum: 0, maximum: 100 };
export const preferenceSchema = {
  ...object({ enabled: { type: 'boolean' }, interests }),
  allOf: [
    {
      if: { properties: { enabled: { const: true } } },
      then: { properties: { interests: { minItems: 1 } } },
    },
  ],
};
export const candidateSchema = object({
  id,
  interests: { ...interests, minItems: 1 },
});
export const companionListSchema = object({
  self: preferenceSchema,
  candidates: {
    type: 'array',
    maxItems: CANDIDATE_LIMIT,
    items: candidateSchema,
  },
  limit: { const: CANDIDATE_LIMIT },
});
export const companionScoresSchema = object({
  basis: { const: 'interests-only' },
  scores: {
    type: 'array',
    maxItems: CANDIDATE_LIMIT,
    items: object({ id, score }),
  },
});
export const reportSchema = object({
  reason: { enum: ['spam', 'inappropriate', 'other'] },
});
export const emptySchema = object({});
export const modelScoreSchema = object({
  matches: {
    type: 'array',
    maxItems: CANDIDATE_LIMIT,
    items: object({
      memberRef: { type: 'string', pattern: '^match-(?:[1-9]|1[0-2])$' },
      score,
    }),
  },
});
