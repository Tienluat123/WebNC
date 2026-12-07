import { randomUUID } from 'node:crypto';
import { parseSession } from '../contracts/validate.js';
import { Problem } from '../places.js';
import { readGroup, readPlace } from '../validator/existence.js';
import { usableHours } from '../validator/opening-hours.js';
import { parseBody, parseDraftId } from './schemas.js';
import { checkSelection, costFingerprint, reviewPlan } from './review.js';
import { toPlanView } from './views.js';

const notFound = () =>
  new Problem(404, 'not-found', 'Not found', 'The plan is unavailable.');
const conflict = (detail) => new Problem(409, 'conflict', 'Conflict', detail);

/** Compose the reader, cost function and store for the planner API operations.
 * @param {{
 * dataReader: import('../contracts/types.ts').DataReader,
 * computeCost: import('../validator/budget.js').ComputeCost,
 * store: import('./types.ts').PlansStore,
 * now?: () => number, generateId?: () => string
 * }} options */
export function createPlansService({
  dataReader,
  computeCost,
  store,
  now = Date.now,
  generateId = randomUUID,
}) {
  if (
    !dataReader ||
    typeof computeCost !== 'function' ||
    !store ||
    ['create', 'get', 'compareAndSwap'].some(
      (method) => typeof store[method] !== 'function',
    )
  )
    throw new TypeError(
      'Plans require a reader, backend cost function and atomic store.',
    );

  // API operations in user workflow order.

  /** Create a private draft from 8 to 12 proposed places.
   * @param {{ candidatePlaceIds: string[] }} body @param {import('../contracts/types.ts').SessionContext} context */
  async function create(body, context) {
    parseBody('create', body);
    const { candidatePlaceIds } = structuredClone(body);
    const session = await authorize(context);
    for (const id of candidatePlaceIds) {
      const place = await readPlace(dataReader, id);
      if (!place || !usableHours(place.openingHours))
        throw new Problem(
          422,
          'plan-invalid',
          'Invalid plan',
          'A candidate is incomplete or unchecked.',
          [
            {
              rule: 'existence',
              detail: 'Every candidate must be a complete checked place.',
            },
          ],
        );
    }
    const id = generateId();
    parseDraftId(id);
    return toPlanView(
      await store.create({
        id,
        creatorId: session.userId,
        groupId: session.groupId,
        revision: 1,
        status: 'candidates',
        candidatePlaceIds,
        selectedPlaceIds: [...candidatePlaceIds],
        pinnedPlaceIds: [],
        plan: null,
        cost: null,
        validation: null,
        createdAt: new Date(now()).toISOString(),
        savedAt: null,
        savedFromRevision: null,
      }),
    );
  }

  /** Update the selected and pinned places.
   * @param {string} id @param {import('./types.ts').CandidateUpdate} body @param {import('../contracts/types.ts').SessionContext} context */
  async function updateCandidates(id, body, context) {
    parseBody('candidates', body);
    const { revision, selectedPlaceIds, pinnedPlaceIds } =
      structuredClone(body);
    const { draft } = await loadAccessibleDraft(id, context);
    requireRevisionAndStatus(draft, revision, ['candidates']);
    if (
      selectedPlaceIds.some(
        (placeId) => !draft.candidatePlaceIds.includes(placeId),
      ) ||
      pinnedPlaceIds.some((placeId) => !selectedPlaceIds.includes(placeId))
    )
      throw conflict(
        'Selections must come from the proposal and pins must remain selected.',
      );
    return updateDraft(draft, { selectedPlaceIds, pinnedPlaceIds });
  }

  /** Confirm the candidate selection before scheduling.
   * @param {string} id @param {{ revision: number }} body @param {import('../contracts/types.ts').SessionContext} context */
  async function confirm(id, body, context) {
    parseBody('confirm', body);
    const revision = body.revision;
    const { draft } = await loadAccessibleDraft(id, context);
    requireRevisionAndStatus(draft, revision, ['candidates']);
    if (!draft.selectedPlaceIds.length)
      throw conflict('Select at least one candidate before confirming.');
    return updateDraft(draft, { status: 'confirmed' });
  }

  /** Review a new or manually edited schedule with its cost and violations.
   * @param {string} id @param {{ revision: number, plan: import('../contracts/types.ts').Plan }} body
   * @param {import('../contracts/types.ts').SessionContext} context */
  async function updateSchedule(id, body, context) {
    parseBody('schedule', body);
    const { revision, plan } = structuredClone(body);
    const { draft, session } = await loadAccessibleDraft(id, context);
    requireRevisionAndStatus(draft, revision, ['confirmed', 'review']);
    checkSelection(plan, draft);
    const review = await reviewPlan(plan, session, {
      dataReader,
      computeCost,
      now,
    });
    return updateDraft(draft, { ...review, status: 'review' });
  }

  /** Revalidate the reviewed schedule before sharing and handle repeated Saves.
   * @param {string} id @param {{ revision: number }} body @param {import('../contracts/types.ts').SessionContext} context */
  async function save(id, body, context) {
    parseBody('save', body);
    const revision = body.revision;
    const { draft, session } = await loadAccessibleDraft(id, context);
    if (draft.creatorId !== session.userId) throw notFound();
    if (isSaveRetry(draft, revision, session.userId)) return toPlanView(draft);
    requireRevisionAndStatus(draft, revision, ['review']);
    checkSelection(draft.plan, draft);
    const reviewed = await reviewPlan(draft.plan, session, {
      dataReader,
      computeCost,
      now,
    });
    if (!reviewed.validation.valid)
      throw new Problem(
        422,
        'plan-invalid',
        'Invalid plan',
        'The plan violates backend rules.',
        reviewed.validation.violations,
      );
    if (costFingerprint(reviewed.cost) !== costFingerprint(draft.cost))
      throw conflict(
        'Spending changed. Update and review the schedule again before Save.',
      );
    const saved = await store.compareAndSwap(
      {
        ...draft,
        ...reviewed,
        status: 'saved',
        revision: revision + 1,
        savedFromRevision: revision,
        savedAt: new Date(now()).toISOString(),
      },
      revision,
    );
    if (saved) return toPlanView(saved);
    // Another Save may have committed while this request was validating.
    const latest = await store.get(id);
    if (
      latest &&
      latest.groupId === session.groupId &&
      isSaveRetry(latest, revision, session.userId)
    )
      return toPlanView(latest);
    throw conflict('The plan changed. Reload it before continuing.');
  }

  /** Read the creator's private draft or the group's saved plan.
   * @param {string} id @param {import('../contracts/types.ts').SessionContext} context */
  async function get(id, context) {
    return toPlanView((await loadAccessibleDraft(id, context)).draft);
  }

  // Shared helpers for access, revisions and draft updates.

  /** Verify that the user belongs to the selected group.
   * @param {import('../contracts/types.ts').SessionContext} context */
  async function authorize(context) {
    const session = structuredClone(parseSession(context));
    try {
      await readGroup(dataReader, session);
    } catch (error) {
      if (error?.code === 'GROUP_ACCESS_DENIED') throw notFound();
      throw error;
    }
    return session;
  }

  /** Load a draft or saved plan that the user is allowed to access.
   * @param {string} id @param {import('../contracts/types.ts').SessionContext} context */
  async function loadAccessibleDraft(id, context) {
    parseDraftId(id);
    const session = await authorize(context);
    const draft = await store.get(id);
    if (
      !draft ||
      draft.groupId !== session.groupId ||
      (draft.status !== 'saved' && draft.creatorId !== session.userId)
    )
      throw notFound();
    return { draft, session };
  }

  /** Reject operations with a stale revision or an invalid workflow status.
   * @param {import('./types.ts').DraftRecord} draft @param {number} revision @param {string[]} phases */
  function requireRevisionAndStatus(draft, revision, phases) {
    if (
      draft.revision !== revision ||
      !phases.includes(draft.status) ||
      revision >= Number.MAX_SAFE_INTEGER
    )
      throw conflict(
        'The plan changed or is in another phase. Reload it before continuing.',
      );
  }

  /** Update the draft and increment its revision if it has not changed.
   * @param {import('./types.ts').DraftRecord} draft @param {Partial<import('./types.ts').DraftRecord>} patch */
  async function updateDraft(draft, patch) {
    const updated = await store.compareAndSwap(
      { ...draft, ...patch, revision: draft.revision + 1 },
      draft.revision,
    );
    if (!updated)
      throw conflict('The plan changed. Reload it before continuing.');
    return toPlanView(updated);
  }

  /** Identify a repeated Save request from the same creator.
   * @param {import('./types.ts').DraftRecord} draft @param {number} revision @param {string} userId */
  function isSaveRetry(draft, revision, userId) {
    return (
      draft.status === 'saved' &&
      draft.creatorId === userId &&
      (revision === draft.savedFromRevision || revision === draft.revision)
    );
  }

  return { create, updateCandidates, confirm, updateSchedule, save, get };
}
