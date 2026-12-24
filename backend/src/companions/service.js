import Ajv from 'ajv';
import { Problem } from '../errors.js';
import {
  CANDIDATE_LIMIT,
  candidateSchema,
  preferenceSchema,
} from './schemas.js';
import { scoreCompanions } from './score.js';

const ajv = new Ajv({ allErrors: true, format: 'full' });
const validPreference = ajv.compile(preferenceSchema),
  validCandidate = ajv.compile(candidateSchema);
const unavailable = () =>
  new Problem(
    503,
    'unavailable',
    'Unavailable',
    'Companion data or scoring is temporarily unavailable. Try again later.',
  );
const consentRequired = () =>
  new Problem(
    409,
    'consent-required',
    'Consent required',
    'Enable companion discovery before continuing.',
  );
function preference(value) {
  const projected =
    value == null
      ? { enabled: false, interests: [] }
      : { enabled: value.enabled, interests: structuredClone(value.interests) };
  if (!validPreference(projected)) throw unavailable();
  return /** @type {import('./types.ts').CompanionPreference} */ (projected);
}
function candidate(value) {
  if (!value || typeof value !== 'object') throw unavailable();
  const projected = {
    id: value.id,
    interests: structuredClone(value.interests),
  };
  if (!validCandidate(projected)) throw unavailable();
  return /** @type {import('./types.ts').CompanionCandidate} */ (projected);
}

/** @param {{store:import('./types.ts').CompanionsStore, model?:import('./types.ts').CompanionModel|null}} options */
export function createCompanionsService({ store, model }) {
  const active = new Set();
  const self = async (userId) => preference(await store.getSelf(userId));
  async function requireConsent(userId) {
    const value = await self(userId);
    if (!value.enabled) throw consentRequired();
    return value;
  }
  async function visible(userId) {
    const rows = await store.listVisible(userId, CANDIDATE_LIMIT);
    if (!Array.isArray(rows) || rows.length > CANDIDATE_LIMIT)
      throw unavailable();
    return rows.map(candidate);
  }
  return {
    async list(userId) {
      const own = await self(userId);
      return {
        self: own,
        candidates: own.enabled ? await visible(userId) : [],
        limit: CANDIDATE_LIMIT,
      };
    },
    async save(userId, input) {
      return preference(await store.saveSelf(userId, input));
    },
    async restrict(userId, publicId, kind, reason) {
      await requireConsent(userId);
      if (!(await store.restrict(userId, publicId, kind, reason)))
        throw new Problem(
          404,
          'not-found',
          'Not found',
          'The companion is unavailable.',
        );
    },
    async scores(userId) {
      const own = await requireConsent(userId);
      if (active.has(userId))
        throw new Problem(
          429,
          'busy',
          'Scoring in progress',
          'Wait for the current scoring request to finish.',
        );
      active.add(userId);
      try {
        const people = await visible(userId);
        if (!people.length) return { basis: 'interests-only', scores: [] };
        if (!model) throw unavailable();
        let matches;
        try {
          matches = await scoreCompanions(model, own, people);
        } catch {
          throw unavailable();
        }
        await requireConsent(userId);
        const eligible = new Set((await visible(userId)).map((row) => row.id));
        return {
          basis: 'interests-only',
          scores: people.flatMap((person, index) =>
            eligible.has(person.id)
              ? [{ id: person.id, score: matches.get(`match-${index + 1}`) }]
              : [],
          ),
        };
      } finally {
        active.delete(userId);
      }
    },
  };
}
