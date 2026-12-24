import { useEffect, useRef, useState } from 'react';
import {
  createPlannerClient,
  PlanApiError,
  type Plan,
  type PlannerSession,
  type PlanView,
  type PrivateDraft,
  type ScheduleDays,
  type ProposalRequest,
} from '../../api/plans';
import { tripDays } from './candidates/eligibility';

export type PlannerAction =
  'propose' | 'confirm' | 'reopen' | 'review' | 'generate' | 'save' | 'reload';
type Retry =
  | { action: 'propose'; body: ProposalRequest }
  | { action: 'generate'; days: ScheduleDays };

// Workflow requests stay here; components render the server's current phase.
export function usePlanner(
  session: PlannerSession | null,
  candidateIds: string[],
  initialDraftId?: string,
  requestSchedule?: (draft: PrivateDraft) => Promise<Plan>,
  mode: 'ai' | 'manual' | null = null,
) {
  const [draft, setDraft] = useState<PlanView | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [pinned, setPinned] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  // What is running, and what an AI failure can safely repeat.
  const [action, setAction] = useState<PlannerAction | null>(null);
  const [retryable, setRetryable] = useState<Retry | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const [agentWarning, setAgentWarning] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);
  const [preview, setPreview] = useState<Plan | null>(null);
  const [restoreVersion, setRestoreVersion] = useState(0);
  const [runId, setRunId] = useState<string | null>(null);
  const [runError, setRunError] = useState(false);
  const [runAttempt, setRunAttempt] = useState(0);
  const runRequest = useRef<Promise<string> | null>(null);
  const active = useRef(true);
  const pending = useRef(false);
  const proposalKey = candidateIds.join('|');
  const previousProposal = useRef<string[]>([]);

  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
    };
  }, []);
  useEffect(() => {
    if (!session || !mode || initialDraftId) return;
    let cancelled = false;
    setRunError(false);
    // Reuse the pending request across StrictMode's effect replay.
    runRequest.current ??= createPlannerClient(session).openRun(mode);
    runRequest.current.then(
      (id) => {
        if (!cancelled) setRunId(id);
      },
      () => {
        if (!cancelled) setRunError(true);
      },
    );
    return () => {
      cancelled = true;
    };
  }, [session?.groupId, session?.userId, initialDraftId, mode, runAttempt]);
  useEffect(() => {
    if (!draft) {
      const ids = proposalKey ? proposalKey.split('|') : [];
      const previous = previousProposal.current;
      setSelected((current) => [
        ...current.filter((id) => ids.includes(id)),
        ...ids.filter((id) => !previous.includes(id)),
      ]);
      setPinned((current) => current.filter((id) => ids.includes(id)));
      previousProposal.current = ids;
    }
  }, [proposalKey, draft]);

  async function run(
    name: PlannerAction,
    task: (client: ReturnType<typeof createPlannerClient>) => Promise<void>,
  ) {
    if (!session || pending.current) return;
    pending.current = true;
    setBusy(true);
    setAction(name);
    setError(null);
    setRetryable(null);
    try {
      let currentRunId = runId;
      if (!draft && !initialDraftId) {
        if (!runRequest.current)
          throw new Error('Chọn cách lập lịch trước khi tiếp tục.');
        currentRunId = await runRequest.current;
        if (active.current) setRunId(currentRunId);
      }
      await task(createPlannerClient(session, currentRunId ?? undefined));
    } catch (cause) {
      if (active.current)
        setError(
          cause instanceof Error
            ? cause
            : new Error('Không xử lý được yêu cầu.'),
        );
    } finally {
      pending.current = false;
      if (active.current) {
        setBusy(false);
        setAction(null);
      }
    }
  }

  function accept(view: PlanView, syncSelection = false) {
    if (!active.current) return;
    setDraft(view);
    setRunId(view.runId ?? null);
    if (syncSelection) {
      setRestoreVersion((current) => current + 1);
      if (view.status !== 'saved') {
        setSelected(view.selectedPlaceIds);
        setPinned(view.pinnedPlaceIds);
      }
    }
  }

  async function reload() {
    const id = draft?.id ?? initialDraftId;
    if (id)
      await run('reload', async (client) => {
        accept(await client.get(id), true);
        setPreview(null);
        setAgentWarning(null);
      });
  }

  useEffect(() => {
    if (!session || !initialDraftId) return;
    let cancelled = false;
    setBusy(true);
    createPlannerClient(session)
      .get(initialDraftId)
      .then(
        (view) => {
          if (!cancelled) {
            accept(view, true);
            setBusy(false);
          }
        },
        (cause) => {
          if (!cancelled) {
            setError(
              cause instanceof Error
                ? cause
                : new Error('Không tải được lịch.'),
            );
            setBusy(false);
          }
        },
      );
    return () => {
      cancelled = true;
    };
  }, [session?.groupId, session?.userId, initialDraftId]);

  function toggleSelected(id: string) {
    setSelected((current) =>
      current.includes(id)
        ? current.filter((value) => value !== id)
        : [...current, id],
    );
    setPinned((current) => current.filter((value) => value !== id));
  }
  function togglePinned(id: string) {
    if (!selected.includes(id)) setSelected((current) => [...current, id]);
    setPinned((current) =>
      current.includes(id)
        ? current.filter((value) => value !== id)
        : [...current, id],
    );
  }

  async function confirm() {
    const selection = [...selected];
    const pins = [...pinned];
    await run('confirm', async (client) => {
      let current = draft ?? (await client.create(candidateIds));
      accept(current);
      if (!active.current || current.status !== 'candidates') return;
      current = await client.updateCandidates(
        current.id,
        current.revision,
        selection,
        pins,
      );
      accept(current);
      if (!active.current) return;
      const confirmed = await client.confirm(current.id, current.revision);
      accept(confirmed);
      // A supplied backend scheduler runs only after the first confirmation.
      if (
        active.current &&
        confirmed.status === 'confirmed' &&
        requestSchedule
      ) {
        const plan = await requestSchedule(confirmed);
        if (active.current)
          accept(await client.review(confirmed.id, confirmed.revision, plan));
      } else if (
        active.current &&
        confirmed.status === 'confirmed' &&
        confirmed.proposal
      ) {
        await generateWithClient(
          client,
          confirmed,
          tripDays(confirmed.proposal.request),
        );
      }
    });
  }
  async function propose(body: ProposalRequest) {
    await run('propose', async (client) => {
      setAgentWarning(null);
      let result;
      try {
        result = await client.propose(body);
      } catch (cause) {
        if (active.current) setRetryable({ action: 'propose', body });
        throw cause;
      }
      if (!active.current) return;
      // A limit returns no draft; offer the same request again.
      if (!result.draft) setRetryable({ action: 'propose', body });
      setAgentWarning(result.warning);
      if (result.draft) {
        setPreview(null);
        accept(result.draft, true);
      }
    });
  }
  async function review(plan: Plan) {
    if (draft)
      await run('review', async (client) => {
        accept(await client.review(draft.id, draft.revision, plan));
        setAgentWarning(null);
        setPreview(null);
      });
  }
  async function generateWithClient(
    client: ReturnType<typeof createPlannerClient>,
    current: PrivateDraft,
    days: ScheduleDays,
  ) {
    setGenerating(true);
    setAction('generate');
    setAgentWarning(null);
    try {
      let result;
      try {
        result = await client.generate(current.id, current.revision, days);
      } catch (cause) {
        if (active.current) setRetryable({ action: 'generate', days });
        throw cause;
      }
      if (!active.current) return;
      setAgentWarning(result.warning);
      setPreview(result.preview);
      if (result.preview || result.draft.revision !== current.revision)
        accept(result.draft, true);
    } finally {
      if (active.current) setGenerating(false);
    }
  }
  async function generate(days: ScheduleDays) {
    if (!draft || draft.status === 'saved') return;
    await run('generate', (client) => generateWithClient(client, draft, days));
  }
  async function retry() {
    if (retryable?.action === 'propose') await propose(retryable.body);
    else if (retryable?.action === 'generate') await generate(retryable.days);
  }
  // Keep every selection and edit; just close the AI error.
  function continueManually() {
    setRetryable(null);
    setError(null);
    setAgentWarning(null);
  }
  // Return to candidate review; the schedule is dropped until a new confirmation.
  async function reopen() {
    if (draft?.status === 'confirmed' || draft?.status === 'review')
      await run('reopen', async (client) => {
        accept(await client.reopen(draft.id, draft.revision), true);
        setAgentWarning(null);
        setPreview(null);
      });
  }
  async function save() {
    if (draft?.status === 'review')
      await run('save', async (client) =>
        accept(await client.save(draft.id, draft.revision)),
      );
  }

  return {
    runId,
    runError,
    retryRun: () => {
      runRequest.current = null;
      setRunError(false);
      setRunAttempt((value) => value + 1);
    },
    draft,
    selected,
    pinned,
    busy,
    action,
    failedAction: retryable?.action ?? null,
    retry,
    continueManually,
    error,
    agentWarning,
    generating,
    preview,
    restoreVersion,
    toggleSelected,
    togglePinned,
    confirm,
    reopen,
    propose,
    review,
    generate,
    save,
    reload,
    /** Show a view the server returned outside the workflow (shared edits). */
    adopt: (view: PlanView) => accept(view),
    conflict: error instanceof PlanApiError && error.status === 409,
  };
}
