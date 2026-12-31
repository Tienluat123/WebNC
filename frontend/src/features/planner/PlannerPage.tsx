import { useEffect, useState } from 'react';
import {
  getPlannerPlace,
  PlanApiError,
  type Plan,
  type PlannerPlace,
  type PlannerSession,
  type PrivateDraft,
} from '../../api/plans';
import { listPlaces, type PlacePreview } from '../../api/places';
import CandidateReview from './candidates/CandidateReview';
import ProposalForm from './candidates/ProposalForm';
import { tripDays } from './candidates/eligibility';
import PlannerBoard from './map/PlannerBoard';
import ScheduleEditor from './schedule/ScheduleEditor';
import { useReportClient } from './review/StopReports';
import SavedSchedule from './review/SavedSchedule';
import { ruleLabels } from './ruleLabels';
import WaitStatus from './WaitStatus';
import { usePlanner, type PlannerAction } from './usePlanner';
import './styles/index.css';
import { BudgetContext } from './budget';
import CopyButton from '../../utils/CopyButton';
import { runCode } from '../../utils/labels';
import { planUrl } from '../../utils/links';

export interface PlannerPageProps {
  session: PlannerSession | null;
  proposedPlaces?: PlacePreview[];
  initialPlan?: Plan;
  requestSchedule?: (draft: PrivateDraft) => Promise<Plan>;
  initialDraftId?: string;
  onWorkingChange?: (working: boolean) => void;
  onSignIn?: () => void;
  signedIn?: boolean;
  /** Start an empty plan; the saved one stays in the group's list. */
  onNewPlan?: () => void;
  /** A plan is on screen and has an id to open it with. */
  onPlanOpen?: (groupId: string, planId: string) => void;
}

const BUSY_TEXT: Record<PlannerAction, string> = {
  propose: 'AI đang tìm địa điểm phù hợp. Việc này có thể mất hơn một phút…',
  confirm: 'Đang xác nhận địa điểm…',
  reopen: 'Đang quay lại bước chọn địa điểm…',
  review: 'Đang kiểm tra lịch và tính chi phí…',
  generate: 'AI đang xếp lịch. Việc này có thể mất hơn một phút…',
  save: 'Đang lưu và chia sẻ…',
  reload: 'Đang tải lại…',
};
const AI_FAILED = {
  propose: 'Chưa tạo được đề xuất. Bộ lọc và lựa chọn của bạn vẫn còn.',
  generate: 'Chưa xếp được lịch. Địa điểm đã xác nhận vẫn còn.',
};

function PlannerWorkspace({
  session,
  proposedPlaces,
  initialPlan,
  requestSchedule,
  initialDraftId,
  onWorkingChange,
  onSignIn,
  signedIn = false,
  onNewPlan,
  onPlanOpen,
}: PlannerPageProps) {
  const [catalogue, setCatalogue] = useState<PlacePreview[]>(
    proposedPlaces ?? [],
  );
  const [loading, setLoading] = useState(!proposedPlaces);
  const [proposalIds, setProposalIds] = useState<string[]>(
    proposedPlaces?.map((place) => place.id) ?? [],
  );
  const [focusedId, setFocusedId] = useState<string | null>(null);
  const [loadError, setLoadError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [details, setDetails] = useState<Record<string, PlannerPlace>>({});
  const [detailsBusy, setDetailsBusy] = useState(false);
  const [detailsError, setDetailsError] = useState('');
  const [mode, setMode] = useState<'ai' | 'manual' | null>(null);
  const workflow = usePlanner(
    session,
    proposalIds,
    initialDraftId,
    requestSchedule,
    mode,
  );
  const { draft, busy, error, failedAction } = workflow;
  const reports = useReportClient(
    session,
    draft?.status === 'saved' ? draft.id : undefined,
  );
  const working = !!draft && draft.status !== 'saved';
  useEffect(() => onWorkingChange?.(working), [working, onWorkingChange]);
  const groupId = session?.groupId;
  const draftId = draft?.id;
  useEffect(() => {
    if (groupId && draftId) onPlanOpen?.(groupId, draftId);
  }, [groupId, draftId, onPlanOpen]);

  useEffect(() => {
    if (proposedPlaces) {
      setCatalogue(proposedPlaces);
      setProposalIds(proposedPlaces.map((place) => place.id));
      setLoading(false);
      return;
    }
    const controller = new AbortController();
    setLoading(true);
    setLoadError('');
    listPlaces({}, controller.signal).then(
      (places) => {
        if (!controller.signal.aborted) {
          setCatalogue(places);
          setLoading(false);
        }
      },
      () => {
        if (!controller.signal.aborted) {
          setLoadError('Không tải được danh sách địa điểm.');
          setLoading(false);
        }
      },
    );
    return () => controller.abort();
  }, [proposedPlaces, attempt]);

  const detailIds = draft
    ? draft.status === 'saved'
      ? [
          ...new Set(
            draft.plan.days.flatMap((day) =>
              day.stops.map((stop) => stop.placeId),
            ),
          ),
        ]
      : draft.status === 'candidates'
        ? draft.candidatePlaceIds
        : draft.selectedPlaceIds
    : proposalIds;
  const detailKey = detailIds.join('|');
  useEffect(() => {
    if (!detailKey) return;
    const controller = new AbortController();
    const ids = detailKey.split('|');
    setDetailsBusy(true);
    setDetailsError('');
    Promise.allSettled(
      ids.map((id) => getPlannerPlace(id, controller.signal)),
    ).then((results) => {
      if (controller.signal.aborted) return;
      const loaded = results.flatMap((result) =>
        result.status === 'fulfilled' ? [result.value] : [],
      );
      setDetails((current) => ({
        ...current,
        ...Object.fromEntries(loaded.map((place) => [place.id, place])),
      }));
      if (loaded.length !== ids.length)
        setDetailsError('Chưa tải đủ thông tin địa điểm và thực đơn.');
      setDetailsBusy(false);
    });
    return () => controller.abort();
  }, [detailKey, draft?.revision, attempt]);

  const allPlaces = [
    ...new Map(
      [...catalogue, ...Object.values(details)].map((place) => [
        place.id,
        place,
      ]),
    ).values(),
  ];
  const candidatePlaces =
    draft && draft.status !== 'saved'
      ? draft.candidatePlaceIds.flatMap((id) => {
          const place = allPlaces.find((entry) => entry.id === id);
          return place ? [place] : [];
        })
      : proposalIds.flatMap(
          (id) => catalogue.find((place) => place.id === id) ?? [],
        );
  const sessionReady = !!session?.accessToken && !!session.memberRefs.length;
  const runReady = !!workflow.runId || !!initialDraftId;
  const metadataReady =
    !detailsBusy &&
    !detailsError &&
    detailIds.length > 0 &&
    detailIds.every((id) => !!details[id]);
  const saveBlocked =
    error instanceof PlanApiError &&
    [401, 404, 409, 422].includes(error.status);
  const proposal =
    draft && draft.status !== 'saved' ? draft.proposal : undefined;
  const proposalDays = proposal
    ? tripDays(proposal.request).map((day) => ({ ...day, stops: [] }))
    : null;

  return (
    <main className="planner-page map-planner-page">
      <div className="planner-frame">
        <header className="planner-bar">
          <h1>Lập lịch cùng nhóm</h1>
          {workflow.runId && (
            <div className="planner-run">
              Mã lần lập lịch
              <code title={workflow.runId}>{runCode(workflow.runId)}</code>
              <CopyButton text={workflow.runId} label="Sao chép mã" />
            </div>
          )}
          <ol className="planner-steps" aria-label="Các bước lập lịch">
            <li
              aria-current={
                !draft || draft.status === 'candidates' ? 'step' : undefined
              }
            >
              <span className="step-number">1</span> Địa điểm
            </li>
            <li
              aria-current={
                draft?.status === 'confirmed' || draft?.status === 'review'
                  ? 'step'
                  : undefined
              }
            >
              <span className="step-number">2</span> Lịch và chi phí
            </li>
            <li aria-current={draft?.status === 'saved' ? 'step' : undefined}>
              <span className="step-number">3</span> Đã lưu
            </li>
          </ol>
        </header>
        {mode && !draft && !initialDraftId && !workflow.runId && (
          <div
            className="planner-panel"
            role={workflow.runError ? 'alert' : 'status'}
          >
            {workflow.runError ? (
              <>
                <p>Chưa mở được lần lập lịch. Hãy thử lại để tiếp tục.</p>
                <button type="button" onClick={workflow.retryRun}>
                  Thử lại
                </button>
              </>
            ) : (
              <p>Đang mở lần lập lịch…</p>
            )}
          </div>
        )}
        {!session && onSignIn && (
          <div className="planner-panel sign-in-prompt">
            <p>
              {signedIn
                ? 'Chọn nhóm để nhận gợi ý, xác nhận và mở lịch.'
                : 'Đăng nhập để nhận gợi ý, xác nhận và mở lịch.'}
            </p>
            <button type="button" className="button-primary" onClick={onSignIn}>
              {signedIn ? 'Chọn nhóm để tiếp tục' : 'Đăng nhập để tiếp tục'}
            </button>
          </div>
        )}
        {busy && (
          <WaitStatus
            key={workflow.action ?? 'load'}
            text={workflow.action ? BUSY_TEXT[workflow.action] : 'Đang tải…'}
            timed={
              workflow.action === 'propose' || workflow.action === 'generate'
            }
          />
        )}
        {workflow.agentWarning && (!draft || draft.status === 'saved') && (
          <p className="agent-warning" role="alert">
            {workflow.agentWarning}
          </p>
        )}
        {error && (
          <div className="planner-panel error" role="alert">
            {failedAction && <p>{AI_FAILED[failedAction]}</p>}
            <p>
              {workflow.conflict
                ? 'Lịch hoặc chi phí đã thay đổi. Tải lại bản nháp hoặc kiểm tra lịch lại trước khi tiếp tục.'
                : error instanceof PlanApiError && error.status === 503
                  ? 'Chức năng này đang tạm thời chưa sẵn sàng. Bạn có thể thử lại sau.'
                  : failedAction && error instanceof PlanApiError
                    ? error.status === 422
                      ? 'Không đủ địa điểm hoặc khung giờ chưa hợp lệ. Hãy nới bộ lọc hay đổi giờ.'
                      : 'AI trả về kết quả chưa dùng được.'
                    : error.message}
            </p>
            {error instanceof PlanApiError && error.issues.length > 0 && (
              <ul>
                {error.issues.map((issue, index) => (
                  <li key={index}>
                    {issue.rule
                      ? `${ruleLabels[issue.rule] ?? issue.rule}: `
                      : ''}
                    {issue.detail}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
        {failedAction && !busy && (
          <div className="planner-actions">
            <button
              type="button"
              className="button-primary"
              onClick={workflow.retry}
            >
              Thử lại
            </button>
            <button type="button" onClick={workflow.continueManually}>
              Tiếp tục thủ công
            </button>
            <small>
              {failedAction === 'propose'
                ? 'Thủ công: chọn 8–12 địa điểm trên bản đồ.'
                : 'Thủ công: tự thêm điểm dừng vào từng ngày.'}
            </small>
          </div>
        )}
        {draft && draft.status !== 'saved' && (
          <div className="planner-actions draft-bar">
            <span className="plan-state">Bản nháp chỉ bạn thấy</span>
            {workflow.agentWarning && (
              <p className="agent-warning" role="alert">
                {workflow.agentWarning}
              </p>
            )}
            {(draft.status === 'confirmed' || draft.status === 'review') && (
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  if (
                    window.confirm(
                      'Quay lại bước chọn địa điểm? Lịch và chi phí hiện tại sẽ bị xoá; bạn sẽ xác nhận lại địa điểm trước khi xếp lịch.',
                    )
                  )
                    void workflow.reopen();
                }}
              >
                Chọn lại địa điểm
              </button>
            )}
            <button
              type="button"
              disabled={busy}
              title="Bỏ các chỉnh sửa chưa kiểm tra"
              onClick={workflow.reload}
            >
              Tải lại bản nháp
            </button>
            {onNewPlan && (
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  if (
                    window.confirm(
                      'Đóng bản nháp này để lập lịch mới? Bản nháp chưa chia sẻ sẽ không còn hiện lại.',
                    )
                  )
                    onNewPlan();
                }}
              >
                Lập lịch mới
              </button>
            )}
          </div>
        )}
        {draft?.status === 'saved' && (
          <div className="planner-actions">
            <span className="plan-state shared">Đã chia sẻ với nhóm</span>
            {onNewPlan && (
              <button
                type="button"
                className="button-primary"
                onClick={onNewPlan}
              >
                Lập lịch mới
              </button>
            )}
          </div>
        )}
        {(loadError || detailsError) && (
          <div className="planner-panel error" role="alert">
            <p>{loadError || detailsError}</p>
            <button
              type="button"
              disabled={busy || loading || detailsBusy}
              onClick={() => setAttempt((current) => current + 1)}
            >
              Thử tải lại thông tin
            </button>
          </div>
        )}
        {!draft && !initialDraftId && !mode ? (
          <section className="planner-start" aria-labelledby="start-heading">
            <h2 id="start-heading">Bạn muốn bắt đầu thế nào?</h2>
            <div className="start-choices">
              <button
                type="button"
                className="start-choice start-ai"
                disabled={!sessionReady}
                onClick={() => setMode('ai')}
              >
                <strong>Gợi ý bằng AI</strong>
                <span>
                  Cho biết ngày, giờ và điểm xuất phát. AI chọn 8–12 nơi theo sở
                  thích của nhóm, bạn duyệt lại trước khi xếp lịch.
                </span>
              </button>
              <button
                type="button"
                className="start-choice"
                disabled={!sessionReady}
                onClick={() => setMode('manual')}
              >
                <strong>Tự xếp lịch</strong>
                <span>
                  Tự chọn 8–12 nơi trên bản đồ rồi sắp thứ tự, giờ ghé và món
                  cho từng người.
                </span>
              </button>
            </div>
          </section>
        ) : mode && !draft && !initialDraftId && !runReady ? null : loading ? (
          <p role="status">Đang tải địa điểm…</p>
        ) : !draft && initialDraftId ? (
          <div>
            <p role="status">
              {!session
                ? 'Đăng nhập và chọn nhóm để mở lịch.'
                : busy
                  ? 'Đang mở lịch…'
                  : 'Chưa mở được lịch.'}
            </p>
            <button
              type="button"
              disabled={busy || !session}
              onClick={workflow.reload}
            >
              Thử mở lại
            </button>
            {onNewPlan && error && (
              <button type="button" disabled={busy} onClick={onNewPlan}>
                Lập lịch mới
              </button>
            )}
          </div>
        ) : draft?.status === 'saved' ? (
          <SavedSchedule
            key={JSON.stringify([session?.userId, draft.id])}
            reports={reports}
            draft={draft}
            places={allPlaces}
            details={details}
            memberRefs={session?.memberRefs ?? []}
            session={session}
            onUpdated={workflow.adopt}
            shareUrl={session ? planUrl(session.groupId, draft.id) : undefined}
          />
        ) : draft?.status === 'confirmed' || draft?.status === 'review' ? (
          <ScheduleEditor
            key={`${draft.id}:${draft.revision}:${workflow.restoreVersion}`}
            draft={draft}
            initialPlan={
              initialPlan ?? (proposalDays ? { days: proposalDays } : undefined)
            }
            places={allPlaces}
            details={details}
            memberRefs={session?.memberRefs ?? []}
            busy={busy}
            ready={sessionReady && metadataReady}
            saveBlocked={saveBlocked}
            onReview={workflow.review}
            onGenerate={mode === 'manual' ? undefined : workflow.generate}
            generating={workflow.generating}
            previewPlan={workflow.preview}
            onSave={workflow.save}
          />
        ) : catalogue.length ? (
          <PlannerBoard
            places={allPlaces}
            details={details}
            selectedIds={workflow.selected}
            pinnedIds={workflow.pinned}
            focusedId={focusedId}
            onFocus={setFocusedId}
            initialView={mode === 'manual' ? 'map' : 'list'}
            listLabel="Đề xuất"
            hint="Chọn 8–12 địa điểm trên bản đồ để tạo đề xuất của bạn."
            action={(place) => (
              <button
                type="button"
                className="button-primary"
                disabled={
                  busy ||
                  !!draft ||
                  (!proposalIds.includes(place.id) && proposalIds.length >= 12)
                }
                onClick={() =>
                  setProposalIds((current) =>
                    current.includes(place.id)
                      ? current.filter((id) => id !== place.id)
                      : [...current, place.id],
                  )
                }
              >
                {proposalIds.includes(place.id)
                  ? 'Bỏ khỏi đề xuất'
                  : proposalIds.length >= 12
                    ? 'Đề xuất đã đủ 12 địa điểm'
                    : 'Thêm vào đề xuất'}
              </button>
            )}
          >
            {mode !== 'manual' && (
              <ProposalForm
                key={draft?.id ?? 'new-proposal'}
                places={allPlaces}
                busy={busy}
                proposing={workflow.action === 'propose'}
                ready={sessionReady && runReady}
                existing={proposal?.request}
                mapPlace={allPlaces.find((place) => place.id === focusedId)}
                onPropose={workflow.propose}
              />
            )}
            <CandidateReview
              places={candidatePlaces}
              selected={workflow.selected}
              pinned={workflow.pinned}
              busy={busy}
              ready={sessionReady && runReady}
              onSelect={workflow.toggleSelected}
              onPin={workflow.togglePinned}
              onConfirm={workflow.confirm}
              focusedId={focusedId}
              onFocus={setFocusedId}
              proposal={proposal}
              memberRefs={session?.memberRefs ?? []}
              onRemoveProposal={
                !draft
                  ? (id) =>
                      setProposalIds((current) =>
                        current.filter((placeId) => placeId !== id),
                      )
                  : undefined
              }
            />
          </PlannerBoard>
        ) : (
          <p>Chưa có địa điểm để lập lịch.</p>
        )}
      </div>
    </main>
  );
}

// Keep a public proposal on first sign-in; leaving an authenticated identity
// discards private state before another user/group can see it.
export default function PlannerPage(props: PlannerPageProps) {
  const identity = props.session
    ? `${props.session.userId}:${props.session.groupId}`
    : null;
  const [workspace, setWorkspace] = useState({ identity, version: 0 });
  if (workspace.identity !== identity) {
    setWorkspace({
      identity,
      version: workspace.version + (workspace.identity === null ? 0 : 1),
    });
  }
  return (
    <BudgetContext.Provider value={props.session?.budget}>
      <PlannerWorkspace key={workspace.version} {...props} />
    </BudgetContext.Provider>
  );
}
