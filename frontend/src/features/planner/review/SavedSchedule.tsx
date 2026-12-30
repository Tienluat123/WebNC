import {
  ReportButton,
  ReportListPanel,
  type useReportClient,
} from './StopReports';
import { useState } from 'react';
import {
  createPlannerClient,
  PlanApiError,
  type Plan,
  type PlannerPlace,
  type PlannerSession,
  type SavedPlan,
} from '../../../api/plans';
import type { PlacePreview } from '../../../api/places';
import { CostSummary } from './SpendingReview';
import TimeField, { formatTime } from '../schedule/TimeField';
import { groupItems } from './group-items';
import { memberLabel, useBudget } from '../budget';
import { describeChanges, rebaseEdit } from './shared-edit';
import PlannerBoard from '../map/PlannerBoard';
import CopyButton from '../../../utils/CopyButton';
import PlacePhoto from '../../../utils/PlacePhoto';
import { dayLabel } from '../../../utils/labels';
import DayWeather from '../schedule/DayWeather';

export default function SavedSchedule({
  reports,
  draft,
  places,
  details,
  memberRefs,
  shareUrl,
  session,
  onUpdated,
}: {
  reports: ReturnType<typeof useReportClient>;
  draft: SavedPlan;
  places: PlacePreview[];
  details: Record<string, PlannerPlace>;
  memberRefs: string[];
  shareUrl?: string;
  session?: PlannerSession | null;
  onUpdated?: (view: SavedPlan) => void;
}) {
  // Working copy while a member edits the shared schedule; null when reading.
  const [editing, setEditing] = useState<Plan | null>(null);
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<PlanApiError | Error | null>(null);
  // The version someone else saved first, kept until the editor has read it.
  const [theirs, setTheirs] = useState<SavedPlan | null>(null);
  const [activeDay, setActiveDay] = useState(0);
  const [focusedId, setFocusedId] = useState<string | null>(null);
  const routeIds =
    draft.plan.days[activeDay]?.stops.map((stop) => stop.placeId) ?? [];
  const ids = new Set(
    draft.plan.days.flatMap((day) => day.stops.map((stop) => stop.placeId)),
  );
  function placeName(id: string) {
    return (
      places.find((place) => place.id === id)?.name ??
      'Chưa tải được thông tin địa điểm'
    );
  }
  function photoOf(id: string) {
    const place = places.find((entry) => entry.id === id);
    return place && <PlacePhoto place={place} />;
  }
  const selfMemberRef = useBudget()?.selfMemberRef;
  const who = (memberRef: string) =>
    memberLabel(memberRef, memberRefs, selfMemberRef);
  function itemName(placeId: string, itemId: string) {
    return (
      details[placeId]?.menu.find((entry) => entry.id === itemId)?.name ??
      'Chưa tải được tên món'
    );
  }
  const shown = editing ?? draft.plan;
  const canEdit = !!session && !!onUpdated;
  function setStopTime(
    day: number,
    stop: number,
    field: 'startMinute' | 'endMinute',
    value: number,
  ) {
    setEditing((plan) => {
      if (!plan) return plan;
      const next = structuredClone(plan);
      next.days[day].stops[stop][field] = value;
      return next;
    });
  }
  const invalidTime =
    !!editing &&
    editing.days.some((day) =>
      day.stops.some(
        (stop) =>
          !Number.isFinite(stop.startMinute) ||
          !Number.isFinite(stop.endMinute) ||
          stop.startMinute >= stop.endMinute,
      ),
    );
  async function saveEdit() {
    if (!session || !onUpdated || !editing || saving) return;
    setSaving(true);
    setProblem(null);
    try {
      const updated = await createPlannerClient(session).updateShared(
        draft.id,
        draft.revision,
        editing,
      );
      onUpdated(updated);
      setEditing(null);
      setTheirs(null);
    } catch (cause) {
      if (
        cause instanceof PlanApiError &&
        cause.status === 409 &&
        cause.current
      )
        setTheirs(cause.current);
      else
        setProblem(
          cause instanceof Error
            ? cause
            : new Error('Không lưu được thay đổi.'),
        );
    } finally {
      setSaving(false);
    }
  }
  return (
    <PlannerBoard
      places={places.filter((place) => ids.has(place.id))}
      selectedIds={[...ids]}
      routeIds={routeIds}
      focusedId={focusedId}
      onFocus={setFocusedId}
      details={details}
    >
      <section aria-labelledby="saved-heading">
        <h2 id="saved-heading">Lịch của nhóm</h2>
        <div className="planner-actions">
          {canEdit &&
            (editing ? (
              <>
                <button
                  type="button"
                  className="button-primary"
                  disabled={saving || invalidTime || !!theirs}
                  onClick={saveEdit}
                >
                  {saving ? 'Đang lưu…' : 'Lưu thay đổi cho cả nhóm'}
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => {
                    setEditing(null);
                    setTheirs(null);
                    setProblem(null);
                  }}
                >
                  Hủy chỉnh sửa
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => setEditing(structuredClone(draft.plan))}
              >
                Chỉnh lịch cùng nhóm
              </button>
            ))}
          {shareUrl && !editing && (
            <CopyButton text={shareUrl} label="Sao chép link lịch" />
          )}
        </div>
        {theirs && (
          <div className="planner-panel error" role="alert">
            <p>
              <strong>Người khác vừa sửa lịch này.</strong> Thay đổi của bạn
              chưa được lưu. Xem thay đổi của họ trước khi sửa tiếp:
            </p>
            <ul>
              {describeChanges(draft.plan, theirs.plan, placeName).map(
                (change) => (
                  <li key={change}>{change}</li>
                ),
              )}
            </ul>
            <div className="planner-actions">
              <button
                type="button"
                className="button-primary"
                onClick={() => {
                  // Keep my changes on top of their version, now that I have read it.
                  setEditing((mine) =>
                    mine ? rebaseEdit(draft.plan, mine, theirs.plan) : mine,
                  );
                  onUpdated?.(theirs);
                  setTheirs(null);
                }}
              >
                Đã xem, giữ chỉnh sửa của tôi
              </button>
              <button
                type="button"
                onClick={() => {
                  onUpdated?.(theirs);
                  setEditing(null);
                  setTheirs(null);
                }}
              >
                Bỏ chỉnh sửa, dùng bản mới
              </button>
            </div>
          </div>
        )}
        {problem && (
          <div className="planner-panel error" role="alert">
            <p>{problem.message}</p>
            {problem instanceof PlanApiError && problem.issues.length > 0 && (
              <ul>
                {[...new Set(problem.issues.map((issue) => issue.detail))].map(
                  (detail) => (
                    <li key={detail}>{detail}</li>
                  ),
                )}
              </ul>
            )}
          </div>
        )}
        <div className="day-tabs" aria-label="Chọn ngày đã lưu">
          {draft.plan.days.map((day, index) => (
            <button
              type="button"
              className="day-tab"
              key={index}
              aria-pressed={activeDay === index}
              onClick={() => setActiveDay(index)}
            >
              Ngày {index + 1}
              <small>{dayLabel(day.date)}</small>
            </button>
          ))}
        </div>
        {shown.days
          .filter((_, index) => index === activeDay)
          .map((day, dayIndex) => (
            <section className="saved-day" key={dayIndex}>
              <DayWeather date={day.date} />
              <h3>
                Từ {formatTime(day.startMinute)} đến {formatTime(day.endMinute)}
              </h3>
              <ol className="saved-stops">
                {day.stops.map((stop, stopIndex) => (
                  <li key={activeDay + '-' + stopIndex}>
                    <span className="stop-number" aria-hidden="true">
                      {stopIndex + 1}
                    </span>
                    {photoOf(stop.placeId)}
                    <div className="saved-stop-body">
                      {editing ? (
                        <span className="planner-actions">
                          <TimeField
                            label="Bắt đầu"
                            value={stop.startMinute}
                            onChange={(value) =>
                              setStopTime(
                                activeDay,
                                stopIndex,
                                'startMinute',
                                value,
                              )
                            }
                          />
                          <TimeField
                            label="Kết thúc"
                            end
                            value={stop.endMinute}
                            onChange={(value) =>
                              setStopTime(
                                activeDay,
                                stopIndex,
                                'endMinute',
                                value,
                              )
                            }
                          />
                        </span>
                      ) : (
                        <span className="stop-time">
                          {formatTime(stop.startMinute)}–
                          {formatTime(stop.endMinute)}
                        </span>
                      )}
                      <strong>{placeName(stop.placeId)}</strong>
                      <div className="saved-stop-actions">
                        <button
                          type="button"
                          className="map-link"
                          onClick={() => setFocusedId(stop.placeId)}
                        >
                          Xem trên bản đồ ↗
                        </button>
                        {reports.client && draft.runId && (
                          <ReportButton
                            client={reports.client}
                            stop={{
                              dayIndex: activeDay,
                              stopIndex,
                              placeId: stop.placeId,
                            }}
                            onSent={reports.onSent}
                          />
                        )}
                      </div>
                      {stop.items.length > 0 && (
                        <ul>
                          {groupItems(stop.items).map((group) => {
                            const line = `${itemName(stop.placeId, group.itemId)} × ${group.quantity}`;
                            return (
                              <li key={group.itemId}>
                                {group.members.length === 1 ? (
                                  `${line} · ${who(group.members[0].memberRef)}`
                                ) : (
                                  <details className="saved-item">
                                    <summary>{line}</summary>
                                    <ul>
                                      {group.members.map((member) => (
                                        <li key={member.memberRef}>
                                          {who(member.memberRef)} ×{' '}
                                          {member.quantity}
                                        </li>
                                      ))}
                                    </ul>
                                  </details>
                                )}
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </div>
                  </li>
                ))}
              </ol>
            </section>
          ))}
        {reports.client && draft.runId && (
          <ReportListPanel
            key={reports.version}
            client={reports.client}
            placeName={placeName}
            runId={draft.runId}
          />
        )}
        {reports.client && !draft.runId && (
          <p>Lịch cũ chưa có mã lần lập lịch để gửi báo lỗi.</p>
        )}
        <CostSummary cost={draft.cost} memberRefs={memberRefs} />
      </section>
    </PlannerBoard>
  );
}
