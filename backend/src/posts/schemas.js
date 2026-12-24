const object = (properties) => ({
  type: 'object',
  properties,
  additionalProperties: false,
  required: Object.keys(properties),
});
const body = (maxLength) => ({
  type: 'string',
  minLength: 1,
  maxLength,
  pattern: '^[^\\u0000]*$',
});
export const postInput = object({ text: body(2000) });
export const commentInput = object({ text: body(500) });
export const postId = {
  type: 'string',
  pattern: '^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$',
};
const date = { type: 'string', format: 'date-time' };
const boolean = { type: 'boolean' };
export const feedSchema = object({
  role: { enum: ['member', 'business', 'admin'] },
  posts: {
    type: 'array',
    items: object({
      id: postId,
      kind: { enum: ['moment', 'promotion'] },
      status: { enum: ['pending', 'published'] },
      mine: boolean,
      text: body(2000),
      createdAt: date,
      liked: boolean,
      likeCount: { type: 'integer', minimum: 0 },
      comments: {
        type: 'array',
        items: object({ text: body(500), createdAt: date }),
      },
    }),
  },
});
