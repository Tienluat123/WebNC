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
import CandidateReview from './CandidateReview';
import ScheduleEditor from './ScheduleEditor';
import SavedSchedule from './SavedSchedule';
import { ruleLabels } from './SpendingReview';
import { usePlanner } from './usePlanner';
import './planner.css';

export interface PlannerPageProps {
  session: PlannerSession | null;
  proposedPlaces?: PlacePreview[];
  initialPlan?: Plan;
  requestSchedule?: (draft: PrivateDraft) => Promise<Plan>;
  initialDraftId?: string;
}

function PlannerWorkspace({
  session,
  proposedPlaces,
  initialPlan,
  requestSchedule,
  initialDraftId,
}: PlannerPageProps) {
  const [catalogue, setCatalogue] = useState<PlacePreview[]>(
    proposedPlaces ?? [],
  );
  const [loading, setLoading] = useState(!proposedPlaces);
  const [loadError, setLoadError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [details, setDetails] = useState<Record<string, PlannerPlace>>({});
  const [detailsBusy, setDetailsBusy] = useState(false);
  const [detailsError, setDetailsError] = useState('');
  const workflow = usePlanner(
    session,
    catalogue.map((place) => place.id),
    initialDraftId,
    requestSchedule,
  );
  const { draft, busy, error } = workflow;

  useEffect(() => {
    if (proposedPlaces) {
      setCatalogue(proposedPlaces);
      setLoading(false);
      return;
    }
    const controller = new AbortController();
    setLoading(true);
    setLoadError('');
    listPlaces({}, controller.signal).then(
      (places) => {
        if (!controller.signal.aborted) {
          setCatalogue(places.slice(0, 12));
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
    : [];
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
      : catalogue;
  const sessionReady = !!session?.accessToken && !!session.memberRefs.length;
  const metadataReady =
    !detailsBusy &&
    !detailsError &&
    detailIds.length > 0 &&
    detailIds.every((id) => !!details[id]);
  const saveBlocked =
    error instanceof PlanApiError &&
    [401, 404, 409, 422].includes(error.status);

  return (
    <main className="planner-page">
      <header className="page-header">
        <p className="eyebrow">Từ ý tưởng đến hành trình</p>
        <h1>Lập lịch cùng nhóm</h1>
        <p className="intro">
          Xác nhận địa điểm trước, sau đó xem lịch và chi phí trước khi Save.
        </p>
        <ol className="planner-steps" aria-label="Các bước lập lịch">
          <li
            aria-current={
              !draft || draft.status === 'candidates' ? 'step' : undefined
            }
          >
            <span className="step-number">01</span> Địa điểm
          </li>
          <li
            aria-current={
              draft?.status === 'confirmed' || draft?.status === 'review'
                ? 'step'
                : undefined
            }
          >
            <span className="step-number">02</span> Lịch và chi phí
          </li>
          <li aria-current={draft?.status === 'saved' ? 'step' : undefined}>
            <span className="step-number">03</span> Đã lưu
          </li>
        </ol>
      </header>
      {busy && <p role="status">Đang xử lý yêu cầu…</p>}
      {error && (
        <div className="planner-panel error" role="alert">
          <p>
            {workflow.conflict
              ? 'Lịch hoặc chi phí đã thay đổi. Cập nhật bản review hoặc tải lại bản đã lưu trước khi tiếp tục.'
              : error instanceof PlanApiError && error.status === 503
                ? 'Chức năng này đang tạm thời chưa sẵn sàng. Bạn có thể thử lại sau.'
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
      {draft && (
        <div className="planner-actions">
          <button type="button" disabled={busy} onClick={workflow.reload}>
            Tải lại bản đã lưu
          </button>
          <small>Thao tác này bỏ các chỉnh sửa chưa review.</small>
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
      {loading ? (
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
        </div>
      ) : draft?.status === 'saved' ? (
        <SavedSchedule
          draft={draft}
          places={allPlaces}
          details={details}
          memberRefs={session?.memberRefs ?? []}
        />
      ) : draft?.status === 'confirmed' || draft?.status === 'review' ? (
        <ScheduleEditor
          key={`${draft.id}:${draft.revision}:${workflow.restoreVersion}`}
          draft={draft}
          initialPlan={initialPlan}
          places={allPlaces}
          details={details}
          memberRefs={session?.memberRefs ?? []}
          busy={busy}
          ready={sessionReady && metadataReady}
          saveBlocked={saveBlocked}
          onReview={workflow.review}
          onSave={workflow.save}
        />
      ) : candidatePlaces.length ? (
        <CandidateReview
          places={candidatePlaces}
          selected={workflow.selected}
          pinned={workflow.pinned}
          busy={busy}
          ready={sessionReady}
          onSelect={workflow.toggleSelected}
          onPin={workflow.togglePinned}
          onConfirm={workflow.confirm}
        />
      ) : (
        <p>Chưa có địa điểm để lập lịch.</p>
      )}
    </main>
  );
}

// Changing the signed-in user or selected group discards private UI state.
export default function PlannerPage(props: PlannerPageProps) {
  const identity = props.session
    ? `${props.session.userId}:${props.session.groupId}`
    : 'anonymous';
  return <PlannerWorkspace key={identity} {...props} />;
}
