import { randomUUID } from 'node:crypto';
import { parsePlan } from '../contracts/validate.js';
import { calculatePlanCost } from '../cost/index.js';
import { validatePlan } from '../validator/index.js';
import { bearerToken } from '../auth/index.js';

export class PlanError extends Error {
  /** @param {number} status @param {string} code @param {string} detail @param {object} [extra] */
  constructor(status, code, detail, extra = {}) {
    super(detail);
    this.name = 'PlanError';
    this.body = {
      type: `/problems/${code.toLowerCase().replaceAll('_', '-')}`,
      title:
        code === 'VALIDATION_FAILED' ? 'Invalid plan' : 'Plan request failed',
      status,
      detail,
      ...extra,
    };
  }
}

/** @param {object} auth @param {import('express').Request} req */
async function authenticatedUser(auth, req) {
  if (!auth) {
    throw new PlanError(
      503,
      'AUTH_NOT_CONFIGURED',
      'Supabase Auth is not configured.',
    );
  }
  return auth.getUser(bearerToken(req));
}

/** @param {unknown} value */
function id(value, name) {
  if (typeof value !== 'string' || !/^[A-Za-z0-9_-]{1,64}$/.test(value)) {
    throw new PlanError(
      400,
      'INVALID_REQUEST',
      `${name} must be a valid identifier.`,
    );
  }
  return value;
}

/** @param {unknown} value @param {string} name */
function idList(value, name) {
  if (!Array.isArray(value) || value.some((item) => typeof item !== 'string')) {
    throw new PlanError(
      400,
      'INVALID_REQUEST',
      `${name} must be an array of identifiers.`,
    );
  }
  return [...new Set(value.map((item) => id(item, name)))];
}

/** @param {object} value */
function clone(value) {
  return structuredClone(value);
}

/** @param {object} a @param {object} b */
function sameJson(a, b) {
  return JSON.stringify(a) === JSON.stringify(b);
}

/** @param {unknown} value */
function clientPlan(value) {
  try {
    return parsePlan(value);
  } catch {
    throw new PlanError(
      400,
      'INVALID_PLAN',
      'The request does not contain a valid plan.',
    );
  }
}

/**
 * Create the confirmation/save API service. State is intentionally in memory
 * until the Supabase plans table is added; ownership checks remain explicit.
 * @param {{ reader?: import('../contracts/types.ts').DataReader, auth?: object }} options
 */
export function createPlansService({ reader, auth }) {
  const drafts = new Map();

  async function groupFor(userId, groupId) {
    if (!reader) {
      throw new PlanError(
        503,
        'PLANS_NOT_CONFIGURED',
        'Plan storage is not configured.',
      );
    }
    try {
      return await reader.getGroup({ userId, groupId });
    } catch {
      throw new PlanError(
        403,
        'GROUP_ACCESS_DENIED',
        'The user is not a member of this group.',
      );
    }
  }

  async function candidateSet(candidates) {
    if (
      !Array.isArray(candidates) ||
      candidates.length < 8 ||
      candidates.length > 12
    ) {
      throw new PlanError(
        400,
        'INVALID_CANDIDATES',
        'Candidates must contain 8 to 12 places.',
      );
    }
    const places = new Map(
      (await reader.listPlaces()).map((place) => [place.id, place]),
    );
    const seen = new Set();
    return candidates.map((candidate) => {
      const placeId = id(candidate?.placeId, 'placeId');
      if (seen.has(placeId) || !places.has(placeId)) {
        throw new PlanError(
          400,
          'INVALID_CANDIDATES',
          'Candidates must be unique checked places.',
        );
      }
      seen.add(placeId);
      return {
        placeId,
        score: candidate?.score,
        reason: candidate?.reason,
      };
    });
  }

  function ownerDraft(userId, draftId) {
    const draft = drafts.get(draftId);
    if (!draft || draft.ownerId !== userId) {
      throw new PlanError(404, 'DRAFT_NOT_FOUND', 'The draft was not found.');
    }
    return draft;
  }

  function viewDraft(draft) {
    return clone({
      draftId: draft.draftId,
      status: draft.status,
      groupId: draft.groupId,
      candidates: draft.candidates,
      pinnedPlaceIds: draft.pinnedPlaceIds,
      removedPlaceIds: draft.removedPlaceIds,
      confirmedPlaceIds: draft.confirmedPlaceIds,
      plan: draft.plan,
      cost: draft.cost,
      validation: draft.validation,
      savedPlanId: draft.savedPlanId,
    });
  }

  return {
    async createDraft(req, body) {
      const user = await authenticatedUser(auth, req);
      const groupId = id(body?.groupId, 'groupId');
      await groupFor(user.id, groupId);
      const candidates = await candidateSet(body?.candidates);
      const draftId = `draft-${randomUUID()}`;
      const draft = {
        draftId,
        ownerId: user.id,
        groupId,
        status: 'candidate-review',
        candidates,
        pinnedPlaceIds: [],
        removedPlaceIds: [],
        confirmedPlaceIds: [],
        plan: null,
        cost: null,
        validation: null,
        savedPlanId: null,
      };
      drafts.set(draftId, draft);
      return viewDraft(draft);
    },

    async updateCandidates(req, draftId, body) {
      const user = await authenticatedUser(auth, req);
      const draft = ownerDraft(user.id, id(draftId, 'draftId'));
      if (draft.status !== 'candidate-review') {
        throw new PlanError(
          409,
          'DRAFT_STATE',
          'Candidates can only be changed during candidate review.',
        );
      }
      const candidateIds = new Set(
        draft.candidates.map(({ placeId }) => placeId),
      );
      const pinned = idList(body?.pinnedPlaceIds ?? [], 'pinnedPlaceIds');
      const removed = idList(body?.removedPlaceIds ?? [], 'removedPlaceIds');
      if (
        pinned.some((placeId) => !candidateIds.has(placeId)) ||
        removed.some((placeId) => !candidateIds.has(placeId))
      ) {
        throw new PlanError(
          400,
          'INVALID_CANDIDATES',
          'Pin/remove selections must belong to the candidate review.',
        );
      }
      if (pinned.some((placeId) => removed.includes(placeId))) {
        throw new PlanError(
          400,
          'INVALID_CANDIDATES',
          'A place cannot be pinned and removed.',
        );
      }
      draft.pinnedPlaceIds = pinned;
      draft.removedPlaceIds = removed;
      return viewDraft(draft);
    },

    async confirmCandidates(req, draftId, body) {
      const user = await authenticatedUser(auth, req);
      const draft = ownerDraft(user.id, id(draftId, 'draftId'));
      if (draft.status !== 'candidate-review') {
        throw new PlanError(
          409,
          'DRAFT_STATE',
          'Candidates have already been confirmed.',
        );
      }
      const candidateIds = new Set(
        draft.candidates.map(({ placeId }) => placeId),
      );
      const confirmed = idList(
        body?.confirmedPlaceIds ?? [],
        'confirmedPlaceIds',
      );
      if (
        !confirmed.length ||
        confirmed.some((placeId) => !candidateIds.has(placeId))
      ) {
        throw new PlanError(
          400,
          'INVALID_CANDIDATES',
          'Confirm at least one candidate from the review.',
        );
      }
      if (
        confirmed.some((placeId) => draft.removedPlaceIds.includes(placeId))
      ) {
        throw new PlanError(
          400,
          'INVALID_CANDIDATES',
          'Removed places cannot be confirmed.',
        );
      }
      draft.confirmedPlaceIds = confirmed;
      draft.status = 'schedule-review';
      return viewDraft(draft);
    },

    async updateSchedule(req, draftId, body) {
      const user = await authenticatedUser(auth, req);
      const draft = ownerDraft(user.id, id(draftId, 'draftId'));
      if (draft.status !== 'schedule-review') {
        throw new PlanError(
          409,
          'DRAFT_STATE',
          'The draft is not ready for schedule review.',
        );
      }
      const plan = clientPlan(body?.plan);
      if (
        plan.days.some((day) =>
          day.stops.some(
            (stop) => !draft.confirmedPlaceIds.includes(stop.placeId),
          ),
        )
      ) {
        throw new PlanError(
          400,
          'UNCONFIRMED_PLACE',
          'The schedule contains a place not confirmed by the user.',
        );
      }
      const session = { userId: user.id, groupId: draft.groupId };
      draft.plan = clone(plan);
      draft.validation = await validatePlan(reader, session, plan);
      draft.cost = await calculatePlanCost(reader, session, plan);
      return viewDraft(draft);
    },

    async save(req, draftId, body) {
      const user = await authenticatedUser(auth, req);
      const draft = ownerDraft(user.id, id(draftId, 'draftId'));
      const plan = clientPlan(body?.plan ?? draft.plan);
      if (draft.status !== 'schedule-review' && draft.status !== 'saved') {
        throw new PlanError(
          409,
          'DRAFT_STATE',
          'The candidate review must be confirmed before Save.',
        );
      }
      if (draft.savedPlanId) {
        if (!sameJson(draft.plan, plan)) {
          throw new PlanError(
            409,
            'DUPLICATE_SAVE',
            'This draft was already saved with a different schedule.',
          );
        }
        return { ...viewDraft(draft), duplicate: true };
      }
      const session = { userId: user.id, groupId: draft.groupId };
      const validation = await validatePlan(reader, session, plan);
      const cost = await calculatePlanCost(reader, session, plan);
      if (!validation.valid) {
        throw new PlanError(
          422,
          'VALIDATION_FAILED',
          'The schedule violates one or more planning rules.',
          {
            errors: validation.violations,
          },
        );
      }
      draft.plan = clone(plan);
      draft.validation = validation;
      draft.cost = cost;
      draft.status = 'saved';
      draft.savedPlanId = `plan-${randomUUID()}`;
      return { ...viewDraft(draft), duplicate: false };
    },

    async getDraft(req, draftId) {
      const user = await authenticatedUser(auth, req);
      return viewDraft(ownerDraft(user.id, id(draftId, 'draftId')));
    },

    async getSaved(req, planId) {
      const user = await authenticatedUser(auth, req);
      const draft = [...drafts.values()].find(
        (candidate) => candidate.savedPlanId === id(planId, 'planId'),
      );
      if (!draft) {
        throw new PlanError(
          404,
          'PLAN_NOT_FOUND',
          'The saved plan was not found.',
        );
      }
      await groupFor(user.id, draft.groupId);
      return viewDraft(draft);
    },
  };
}
