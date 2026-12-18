import { Problem } from '../errors.js';

export const MAX_INTERESTS = 10;
export const MAX_INTEREST_LENGTH = 200;

export function parseInterests(value) {
  const list = Array.isArray(value)
    ? value.map((item) => (typeof item === 'string' ? item.trim() : ''))
    : [];
  if (
    !Array.isArray(value) ||
    list.length > MAX_INTERESTS ||
    !list.every(
      (item) =>
        item.length > 0 &&
        item.length <= MAX_INTEREST_LENGTH &&
        !/\p{Cc}/u.test(item) &&
        !/[^\s@]@[^\s@]+\.[^\s@]/.test(item),
    )
  )
    throw new Problem(
      400,
      'validation',
      'Invalid request',
      '1 field is invalid.',
      [
        {
          field: 'interests',
          detail: `must be at most ${MAX_INTERESTS} strings of 1 to ${MAX_INTEREST_LENGTH} characters, on one line and without an email address`,
        },
      ],
    );
  return list;
}

export function createInMemoryProfilesStore() {
  const profiles = new Map();
  return {
    async getInterests(userId) {
      return [...(profiles.get(userId) ?? [])];
    },
    async updateInterests(userId, interests) {
      profiles.set(userId, [...interests]);
      return [...interests];
    },
  };
}

export function createProfilesService({ store }) {
  return {
    async getProfile({ userId }) {
      return { interests: await store.getInterests(userId) };
    },
    async updateProfile({ userId, interests }) {
      return {
        interests: await store.updateInterests(
          userId,
          parseInterests(interests),
        ),
      };
    },
  };
}
