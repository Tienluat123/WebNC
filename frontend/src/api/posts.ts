import Ajv from 'ajv';
import { feedSchema, postId } from '../../../backend/src/posts/schemas.js';
import type { Feed } from '../../../backend/src/posts/types';
export type { Feed, PostView } from '../../../backend/src/posts/types';

const ajv = new Ajv({ format: 'full' });
const validFeed = ajv.compile(feedSchema);
const validCreated = ajv.compile({
  type: 'object',
  properties: { id: postId },
  required: ['id'],
  additionalProperties: false,
});

export function postsClient(token: string) {
  async function request(path: string, method: string, text?: string) {
    const res = await fetch('/posts' + path, {
      method,
      headers: {
        Authorization: 'Bearer ' + token,
        ...(text === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      body: text === undefined ? undefined : JSON.stringify({ text }),
    });
    if (!res.ok) throw new Error('Posts request failed: ' + res.status);
    if (res.status === 204) return;
    const data: unknown = await res.json();
    if (res.status === 201 && !validCreated(data))
      throw new Error('Invalid post confirmation');
    return data;
  }
  return {
    async list(): Promise<Feed> {
      const data = await request('', 'GET');
      if (!validFeed(data)) throw new Error('Invalid feed');
      return data as Feed;
    },
    publish: (promotion: boolean, text: string) =>
      request(promotion ? '/promotions' : '/moments', 'POST', text),
    approve: (id: string) => request('/' + id + '/approval', 'PUT'),
    like: (id: string, liked: boolean) =>
      request('/' + id + '/like', liked ? 'PUT' : 'DELETE'),
    comment: (id: string, text: string) =>
      request('/' + id + '/comments', 'POST', text),
  };
}
