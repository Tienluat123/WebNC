import { randomUUID } from 'node:crypto';
import { parseSession } from '../contracts/validate.js';
import { Problem } from '../places.js';
import { readGroup, readPlace } from '../validator/existence.js';
import { usableHours } from '../validator/opening-hours.js';
import { parseBody, parseDraftId } from './schemas.js';
import {
  checkPlacesExist,
  checkSelection,
  costFingerprint,
  reviewPlan,
} from './review.js';
import { toPlanView } from './views.js';
import { runAgent } from '../agent/index.js';
import { createTools } from '../tools/index.js';
import { keepDayFrame, sameDayFrame } from '../tools/day-frame.js';
import { parseProposal } from '../contracts/proposal.js';
import { proposeCandidates } from './proposal.js';

const STOP_REASONS = {
  timeout: 'AI đã dừng vì quá 90 giây.',
  'tool-limit':
    'AI đã dùng hết 12 lượt tra cứu dữ liệu (giới hạn an toàn) trước khi xếp xong lịch.',
  'repair-limit': 'AI đã sửa lịch 2 lần nhưng vẫn chưa đạt kiểm tra.',
  'unusable-plan': 'AI không trả về được lịch dùng được.',
};

/** @param {{ stopReason?: string, plan?: unknown }} result */
function stopWarning({ stopReason, plan }) {
  const reason =
    STOP_REASONS[stopReason] ?? 'AI đã dừng trước khi xếp xong lịch.';
  const next = plan
    ? 'Hãy kiểm tra bản nháp trước khi lưu.'
    : 'Bạn có thể thử lại hoặc xếp lịch thủ công.';
  return `${reason} ${next}`;
}

const notFound = () =>
  new Problem(404, 'not-found', 'Not found', 'The plan is unavailable.');
const conflict = (detail) => new Problem(409, 'conflict', 'Conflict', detail);

/** 409 for an edit made from an old revision; carries the latest saved view.
 * @param {import('./types.ts').DraftRecord} latest */
function staleEdit(latest) {
  const problem = conflict(
    'Someone else changed this schedule. Review their change before editing again.',
  );
  problem.body.current = toPlanView(latest);
  return problem;
}

/** Compose the reader, cost function and store for the planner API operations.
 * @param {{
 * dataReader: import('../contracts/types.ts').DataReader,
 * computeCost: import('../validator/budget.js').ComputeCost,
 * model?: { generate: Function },
 * store: import('./types.ts').PlansStore,
 * events?: import('../observability/types.ts').RunEvents,
 * now?: () => number, generateId?: () => string
 * }} options */
export function createPlansService({
  dataReader,
  computeCost,
  store,
  now = Date.now,
  generateId = randomUUID,
  model,
  events,
}) {
  if (
    !dataReader ||
    typeof computeCost !== 'function' ||
    !store ||
    ['create', 'get', 'listSaved', 'compareAndSwap', 'updateSaved'].some(
      (method) => typeof store[method] !== 'function',
    )
  )
    throw new TypeError(
      'Plans require a reader, backend cost function and atomic store.',
    );

  // API operations in user workflow order.

  async function openRun(body, context) {
    parseBody('openRun', body);
    const session = await authorize(context);
    if (!events)
      throw new Problem(
        503,
        'unavailable',
        'Unavailable',
        'Run logging is not configured.',
      );
    return { runId: await events.open(session, body.mode) };
  }

  async function prepareRun(runId, session, mode) {
    if (!events) {
      if (runId)
        throw new Problem(
          503,
          'unavailable',
          'Unavailable',
          'Run logging is not configured.',
        );
      return null;
    }
    return events.scope(runId ?? (await events.open(session, mode)), session);
  }

  /** Create a private draft from 8 to 12 proposed places.
   * @param {{ candidatePlaceIds: string[] }} body @param {import('../contracts/types.ts').SessionContext} context
   * @param {Pick<import('./types.ts').DraftRecord, 'proposal'|'agentState'|'runId'>} [metadata] */
  async function create(body, context, metadata = {}) {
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
    const run = await prepareRun(metadata.runId, session, 'manual');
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
        ...metadata,
        ...(run ? { runId: run.id } : {}),
      }),
    );
  }

  /** Score proposed places before the user confirms; no scheduling or sharing.
   * @param {import('./types.ts').ProposalRequest} body @param {import('../contracts/types.ts').SessionContext} context
   * @param {string} [runId] */
  async function propose(body, context, runId) {
    parseProposal('request', body);
    const request = structuredClone(body);
    const session = await authorize(context);
    const run = await prepareRun(runId, session, 'ai');
    if (!model)
      throw new Problem(
        503,
        'unavailable',
        'Unavailable',
        'The scheduling model is not configured.',
      );
    if (!(await readPlace(dataReader, request.startPlaceId)))
      throw new Problem(
        422,
        'plan-invalid',
        'Invalid request',
        'The starting place is unavailable.',
      );
    try {
      const result = await proposeCandidates({
        reader: dataReader,
        computeCost,
        model,
        session,
        request,
        observe: run?.emit,
      });
      if (!result.proposal) return { draft: null, warning: result.warning };
      const draft = await create(
        {
          candidatePlaceIds: result.proposal.candidates.map(
            (candidate) => candidate.placeId,
          ),
        },
        session,
        {
          proposal: result.proposal,
          agentState: result.state,
          ...(run ? { runId: run.id } : {}),
        },
      );
      return { draft, warning: null };
    } finally {
      await run?.flush();
    }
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

  /** Go back to candidate review. The schedule is dropped, so the user must
   * confirm the selection again before anything is scheduled or saved.
   * @param {string} id @param {{ revision: number }} body @param {import('../contracts/types.ts').SessionContext} context */
  async function reopen(id, body, context) {
    parseBody('reopen', body);
    const revision = body.revision;
    const { draft, session } = await loadAccessibleDraft(id, context);
    if (draft.creatorId !== session.userId) throw notFound();
    requireRevisionAndStatus(draft, revision, ['confirmed', 'review']);
    return updateDraft(draft, {
      status: 'candidates',
      plan: null,
      cost: null,
      validation: null,
    });
  }

  /** Check existence and selection before the validator; record a refusal.
   * @param {import('../contracts/types.ts').Plan} plan
   * @param {import('./types.ts').DraftRecord} draft
   * @param {import('../observability/types.ts').RunScope | null} run */
  async function checkBoundary(plan, draft, run) {
    const started = run ? Date.now() : 0;
    try {
      await checkPlacesExist(plan, draft, dataReader);
      checkSelection(plan, draft);
    } catch (error) {
      if (run && [409, 422].includes(error.body?.status))
        run.emit('validator_run', {
          phase: 'review',
          durationMs: Math.max(0, Date.now() - started),
          valid: false,
          violations: error.body.errors?.length ?? 1,
          rules: error.body.status === 422 ? ['existence'] : ['selection'],
        });
      throw error;
    }
  }

  /** Review a new or manually edited schedule with its cost and violations.
   * @param {string} id @param {{ revision: number, plan: import('../contracts/types.ts').Plan }} body
   * @param {import('../contracts/types.ts').SessionContext} context
   * @param {'manual'|'ai'} [source] */
  async function updateSchedule(id, body, context, source = 'manual') {
    parseBody('schedule', body);
    const { revision, plan } = structuredClone(body);
    const { draft, session } = await loadAccessibleDraft(id, context);
    requireRevisionAndStatus(draft, revision, ['confirmed', 'review']);
    const run =
      draft.runId && events ? await events.scope(draft.runId, session) : null;
    try {
      await checkBoundary(plan, draft, run);
      const review = await reviewPlan(plan, session, {
        dataReader,
        computeCost,
        now,
        observe: run?.emit,
      });
      const updated = await updateDraft(draft, { ...review, status: 'review' });
      run?.emit('schedule_edited', { revision: updated.revision, source });
      return updated;
    } finally {
      await run?.flush();
    }
  }

  /** Let any group member edit a schedule that is already shared. A stale
   * revision is refused with the latest version, never overwritten.
   * @param {string} id @param {{ revision: number, plan: import('../contracts/types.ts').Plan }} body
   * @param {import('../contracts/types.ts').SessionContext} context */
  async function updateShared(id, body, context) {
    parseBody('schedule', body);
    const { revision, plan } = structuredClone(body);
    const { draft, session } = await loadAccessibleDraft(id, context);
    if (draft.status !== 'saved')
      throw conflict(
        'Only a saved schedule can be edited together. Finish this draft with Save.',
      );
    if (draft.revision !== revision) throw staleEdit(draft);
    const run =
      draft.runId && events
        ? await events.scope(draft.runId, session, { sharedPlan: true })
        : null;
    try {
      await checkBoundary(plan, draft, run);
      const reviewed = await reviewPlan(plan, session, {
        dataReader,
        computeCost,
        now,
        observe: run?.emit,
      });
      if (!reviewed.validation.valid)
        throw new Problem(
          422,
          'plan-invalid',
          'Invalid plan',
          'The plan violates backend rules.',
          reviewed.validation.violations,
        );
      const updated = await store.updateSaved(
        { ...draft, ...reviewed, revision: revision + 1 },
        revision,
      );
      // Someone else committed first: show their version instead of replacing it.
      if (!updated) throw staleEdit((await store.get(id)) ?? draft);
      run?.emit('schedule_edited', {
        revision: updated.revision,
        source: 'manual',
      });
      return toPlanView(updated);
    } finally {
      await run?.flush();
    }
  }

  /** Generate only after the creator confirms candidates. Never share here.
   * @param {string} id @param {{revision: number, days: Omit<import('../contracts/types.ts').Plan['days'][number], 'stops'>[]}} body
   * @param {import('../contracts/types.ts').SessionContext} context */
  async function generate(id, body, context) {
    parseBody('generate', body);
    const input = structuredClone(body);
    const { draft, session } = await loadAccessibleDraft(id, context);
    requireRevisionAndStatus(draft, input.revision, ['confirmed', 'review']);
    const run =
      draft.runId && events ? await events.scope(draft.runId, session) : null;
    if (!model)
      throw new Problem(
        503,
        'unavailable',
        'Unavailable',
        'The scheduling model is not configured.',
      );
    for (const day of input.days) {
      // A starting node can be a checked matrix origin rather than a visit.
      let startKnown = false;
      try {
        const minutes = await dataReader.getTravelTime(
          day.startPlaceId,
          day.startPlaceId,
        );
        startKnown = Number.isSafeInteger(minutes) && minutes >= 0;
      } catch (error) {
        if (error?.code !== 'TRAVEL_TIME_NOT_FOUND') throw error;
      }
      if (!startKnown || day.startMinute >= day.endMinute)
        throw new Problem(
          422,
          'plan-invalid',
          'Invalid plan',
          'Day windows and start locations must be valid.',
        );
    }
    const candidates = await Promise.all(
      draft.selectedPlaceIds.map((placeId) => readPlace(dataReader, placeId)),
    );
    if (candidates.some((place) => !place))
      throw conflict('A selected candidate is unavailable.');
    const selected = new Set(draft.selectedPlaceIds);
    const tools = createTools({
      reader: {
        ...dataReader,
        listPlaces: async () =>
          (await dataReader.listPlaces()).filter((place) =>
            selected.has(place.id),
          ),
      },
      session,
      computeCost,
    });
    keepDayFrame(tools, input.days, draft.pinnedPlaceIds);
    let result;
    try {
      result = await runAgent({
        tools,
        model,
        request: { days: input.days, pinnedPlaceIds: draft.pinnedPlaceIds },
        candidateConfirmation: true,
        confirmedCandidateIds: draft.selectedPlaceIds,
        confirmedCandidates: candidates.map((place) => {
          const summary = structuredClone(place);
          delete summary.menu;
          return summary;
        }),
        initialState: draft.agentState,
        retimeFrame: true,
        getTravelTime: (from, to) => dataReader.getTravelTime(from, to),
        observe: run?.emit,
      });
    } catch {
      throw new Problem(
        503,
        'unavailable',
        'Unavailable',
        'The scheduling model or its data is temporarily unavailable.',
      );
    } finally {
      await run?.flush();
    }
    const warning = result.status === 'limited' ? stopWarning(result) : null;
    if (!result.plan) {
      if (warning) return { draft: toPlanView(draft), warning, preview: null };
      throw new Problem(
        502,
        'agent-result',
        'Invalid agent result',
        'The model did not return a usable schedule.',
      );
    }
    try {
      checkSelection(result.plan, draft);
      if (!sameDayFrame(result.plan, input.days))
        throw new Error('Changed day windows');
    } catch {
      if (warning)
        return { draft: toPlanView(draft), warning, preview: result.plan };
      throw new Problem(
        502,
        'agent-result',
        'Invalid agent result',
        'The model changed the confirmed selection or requested day windows.',
      );
    }
    const reviewed = await updateSchedule(
      id,
      { revision: input.revision, plan: result.plan },
      session,
      'ai',
    );
    return { draft: reviewed, warning, preview: null };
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
    const run =
      draft.runId && events ? await events.scope(draft.runId, session) : null;
    try {
      checkSelection(draft.plan, draft);
      const reviewed = await reviewPlan(draft.plan, session, {
        dataReader,
        computeCost,
        now,
        observe: run?.emit,
        phase: 'save',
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
      if (saved) {
        run?.emit('plan_saved', {
          revision: saved.revision,
          elapsedMs: run.elapsedMs(),
        });
        return toPlanView(saved);
      }
      // Another Save may have committed while this request was validating.
      const latest = await store.get(id);
      if (
        latest &&
        latest.groupId === session.groupId &&
        isSaveRetry(latest, revision, session.userId)
      )
        return toPlanView(latest);
      throw conflict('The plan changed. Reload it before continuing.');
    } finally {
      await run?.flush();
    }
  }

  /** Read the creator's private draft or the group's saved plan.
   * @param {string} id @param {import('../contracts/types.ts').SessionContext} context */
  async function get(id, context) {
    return toPlanView((await loadAccessibleDraft(id, context)).draft);
  }

  /** Summaries of the schedules already shared with the group.
   * @param {import('../contracts/types.ts').SessionContext} context */
  async function list(context) {
    const session = await authorize(context);
    const records = await store.listSaved(session.groupId);
    return {
      plans: records.map(({ id, savedAt, plan, cost }) => ({
        id,
        savedAt,
        dates: plan.days.map((day) => day.date),
        stopCount: plan.days.reduce((sum, day) => sum + day.stops.length, 0),
        totalVnd: cost.totalVnd,
      })),
    };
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

  return {
    openRun,
    create,
    propose,
    updateCandidates,
    confirm,
    reopen,
    updateSchedule,
    updateShared,
    generate,
    save,
    get,
    list,
  };
}
