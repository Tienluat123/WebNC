import { useId, useState, type FormEvent } from 'react';
import { getTravelMinutes, type PlacePreview } from '../../../api/places';
import type {
  Plan,
  PlannerPlace,
  PrivateDraft,
  ScheduleDays,
} from '../../../api/plans';
import { dayLabel } from '../../../utils/labels';
import PlannerBoard from '../map/PlannerBoard';
import StopEditor from './StopEditor';
import SaveBar from '../review/SaveBar';
import SpendingReview from '../review/SpendingReview';
import TimeField, { formatTime } from './TimeField';
import { useTravelTimes } from './useTravelTimes';
import { openingOnDate, retimeDay } from './retime';
import UnscheduledPlaces from './UnscheduledPlaces';
import StartPlaceField from './StartPlaceField';
import DayWeather from './DayWeather';

interface Props {
  draft: PrivateDraft;
  initialPlan?: Plan;
  places: PlacePreview[];
  details: Record<string, PlannerPlace>;
  memberRefs: string[];
  busy: boolean;
  ready: boolean;
  saveBlocked: boolean;
  onReview: (plan: Plan) => void;
  onSave: () => void;
  onGenerate?: (days: ScheduleDays) => void;
  generating?: boolean;
  previewPlan?: Plan | null;
}

function nextDate(date?: string) {
  if (!date)
    return new Date().toLocaleDateString('en-CA', {
      timeZone: 'Asia/Ho_Chi_Minh',
    });
  const value = new Date(`${date}T00:00:00Z`);
  value.setUTCDate(value.getUTCDate() + 1);
  return value.toISOString().slice(0, 10);
}
function newDay(date: string, startPlaceId: string): Plan['days'][number] {
  return { date, startPlaceId, startMinute: 540, endMinute: 1080, stops: [] };
}

export default function ScheduleEditor({
  draft,
  initialPlan,
  places,
  details,
  memberRefs,
  busy,
  ready,
  saveBlocked,
  onReview,
  onSave,
  onGenerate,
  generating = false,
  previewPlan,
}: Props) {
  const selectedPlaces = places.filter((place) =>
    draft.selectedPlaceIds.includes(place.id),
  );
  const [plan, setPlan] = useState<Plan>(() =>
    structuredClone(
      previewPlan ??
        draft.plan ??
        initialPlan ?? {
          days: [newDay(nextDate(), selectedPlaces[0]?.id ?? '')],
        },
    ),
  );
  const [dirty, setDirty] = useState(!!previewPlan || draft.plan === null);
  const [activeDay, setActiveDay] = useState(0);
  const [focusedId, setFocusedId] = useState<string | null>(null);
  const [addingId, setAddingId] = useState<string | null>(null);
  const [expandedStop, setExpandedStop] = useState<number | null>(null);
  const [editError, setEditError] = useState('');
  const formId = useId();
  const day = plan.days[activeDay];
  const travel = useTravelTimes(day);
  const locked = busy || addingId !== null;
  const review = {
    dirty,
    reviewed: draft.status === 'review',
    blocked: saveBlocked,
    ready,
    busy: locked,
    cost: draft.cost,
    validation: draft.validation,
  };
  const scheduledIds = new Set(
    plan.days.flatMap((value) => value.stops.map((stop) => stop.placeId)),
  );
  const unscheduledPlaces = selectedPlaces.filter(
    (place) => !scheduledIds.has(place.id),
  );
  const routeIds = day?.stops.map((stop) => stop.placeId) ?? [];
  const mapPlaces = places.filter(
    (place) =>
      draft.selectedPlaceIds.includes(place.id) ||
      place.id === day?.startPlaceId,
  );
  const nameOf = (id: string) =>
    places.find((place) => place.id === id)?.name ?? 'Chưa tải được địa điểm';

  // One-step undo for the automatic re-timing.
  const [undo, setUndo] = useState<Plan | null>(null);

  function change(next: Plan) {
    setUndo(null);
    setPlan(next);
    setDirty(true);
    setEditError('');
  }
  function updateDay(patch: Partial<Plan['days'][number]>) {
    change({
      days: plan.days.map((value, index) =>
        index === activeDay ? { ...value, ...patch } : value,
      ),
    });
  }
  function moveStop(from: number, to: number) {
    if (
      !day ||
      locked ||
      !Number.isInteger(from) ||
      !Number.isInteger(to) ||
      from < 0 ||
      to < 0 ||
      from >= day.stops.length ||
      to >= day.stops.length
    )
      return;
    const stops = [...day.stops];
    stops.splice(to, 0, stops.splice(from, 1)[0]);
    setExpandedStop((current) => {
      if (current === null) return null;
      if (current === from) return to;
      if (from < current && current <= to) return current - 1;
      if (to <= current && current < from) return current + 1;
      return current;
    });
    updateDay({ stops });
  }
  function addDay() {
    change({
      days: [
        ...plan.days,
        newDay(nextDate(plan.days.at(-1)?.date), selectedPlaces[0]?.id ?? ''),
      ],
    });
    setActiveDay(plan.days.length);
    setExpandedStop(null);
  }
  async function addStop(place: PlacePreview, showOnMap = true) {
    if (!day || locked || !ready || !draft.selectedPlaceIds.includes(place.id))
      return;
    setAddingId(place.id);
    setEditError('');
    try {
      const previous = day.stops.at(-1);
      const minutes = await getTravelMinutes(
        previous?.placeId ?? day.startPlaceId,
        place.id,
      );
      const startMinute = (previous?.endMinute ?? day.startMinute) + minutes;
      const endMinute = startMinute + (place.typicalDurationMinutes ?? 60);
      if (endMinute > day.endMinute || endMinute > 1440)
        throw new Error(
          'Chưa đủ thời gian cho điểm này. Hãy đổi giờ kết thúc ngày hoặc thêm một ngày mới.',
        );
      updateDay({
        stops: [
          ...day.stops,
          { placeId: place.id, startMinute, endMinute, items: [] },
        ],
      });
      // Quick additions from the list keep the mobile timeline visible.
      if (showOnMap) setFocusedId(place.id);
    } catch (error) {
      setEditError(
        error instanceof Error ? error.message : 'Chưa thêm được điểm dừng.',
      );
    } finally {
      setAddingId(null);
    }
  }
  function retime() {
    if (!day) return;
    const result = retimeDay(day, travel, details);
    if (!result.stops) {
      setEditError(result.error ?? '');
      return;
    }
    const previous = plan;
    updateDay({ stops: result.stops });
    setUndo(previous);
  }
  function locate(dayIndex: number, stopIndex?: number) {
    if (!plan.days[dayIndex]) return;
    setActiveDay(dayIndex);
    setExpandedStop(stopIndex ?? null);
    document
      .getElementById('schedule-review-heading')
      ?.scrollIntoView({ behavior: 'smooth' });
  }
  function submit(event: FormEvent) {
    event.preventDefault();
    onReview(plan);
  }

  return (
    <PlannerBoard
      places={mapPlaces}
      selectedIds={draft.selectedPlaceIds}
      pinnedIds={draft.pinnedPlaceIds}
      routeIds={routeIds}
      focusedId={focusedId}
      onFocus={setFocusedId}
      details={details}
      actionError={editError}
      footer={(showList) => (
        <SaveBar
          review={review}
          checkForm={formId}
          canCheck={
            !locked &&
            ready &&
            plan.days.length > 0 &&
            plan.days.every((value) => value.stops.length)
          }
          onShowProblems={() => {
            showList();
            // Wait for the list, which a phone hides behind the map.
            requestAnimationFrame(() =>
              document
                .getElementById('spending-heading')
                ?.scrollIntoView({ behavior: 'smooth' }),
            );
          }}
          onSave={onSave}
        />
      )}
      action={(place) => (
        <button
          type="button"
          className="button-primary"
          disabled={
            locked ||
            !ready ||
            !day ||
            !draft.selectedPlaceIds.includes(place.id)
          }
          onClick={() => {
            void addStop(place);
          }}
        >
          {addingId === place.id
            ? 'Đang thêm…'
            : `Thêm vào ngày ${activeDay + 1}`}
        </button>
      )}
    >
      <section aria-labelledby="schedule-review-heading" aria-busy={locked}>
        <div className="section-heading">
          <h2 id="schedule-review-heading">Hành trình của bạn</h2>
          <span className="result-count">{plan.days.length} ngày</span>
        </div>
        <div className="day-tabs" aria-label="Chọn ngày trong lịch">
          {plan.days.map((value, index) => (
            <button
              type="button"
              className="day-tab"
              key={index}
              aria-pressed={index === activeDay}
              disabled={locked}
              onClick={() => {
                setActiveDay(index);
                setExpandedStop(null);
                setEditError('');
              }}
            >
              Ngày {index + 1}
              <small>{value.date ? dayLabel(value.date) : 'Chọn ngày'}</small>
            </button>
          ))}
          <button
            type="button"
            className="add-day"
            disabled={locked}
            onClick={addDay}
          >
            + Thêm ngày
          </button>
        </div>
        <DayWeather date={day?.date} />
        {onGenerate && (
          <div className="generate-schedule">
            <button
              type="button"
              disabled={locked || !ready || !plan.days.length}
              onClick={() =>
                onGenerate(
                  plan.days.map(
                    ({ date, startPlaceId, startMinute, endMinute }) => ({
                      date,
                      startPlaceId,
                      startMinute,
                      endMinute,
                    }),
                  ),
                )
              }
            >
              {generating
                ? 'Đang tạo lịch…'
                : plan.days.some((value) => value.stops.length)
                  ? 'Tạo lại lịch bằng AI'
                  : 'Tạo lịch bằng AI'}
            </button>
            <p>
              AI xếp lịch theo ngày, giờ và các điểm đã xác nhận. Lịch mới sẽ
              thay lịch đang sửa; bạn xem lại chi phí trước khi lưu.
            </p>
          </div>
        )}
        {draft.pinnedPlaceIds.length > 0 && (
          <p className="pinned-note">
            Ghim bắt buộc: {draft.pinnedPlaceIds.map(nameOf).join(', ')}
          </p>
        )}
        {!ready && (
          <p className="planner-note" role="status">
            Đang chờ thông tin địa điểm, thực đơn hoặc thành viên nhóm.
          </p>
        )}
        {editError && (
          <p className="planner-note error" role="alert">
            {editError}
          </p>
        )}
        <form id={formId} onSubmit={submit}>
          <fieldset className="planner-editor" disabled={locked}>
            <legend className="sr-only">Chỉnh sửa lịch</legend>
            {day ? (
              <>
                <details className="day-settings">
                  <summary>
                    Từ {formatTime(day.startMinute)} đến{' '}
                    {formatTime(day.endMinute)} <span>Đổi ngày / giờ</span>
                  </summary>
                  <div className="planner-fields">
                    <label>
                      Ngày đi
                      <input
                        required
                        type="date"
                        value={day.date}
                        onChange={(event) =>
                          updateDay({ date: event.target.value })
                        }
                      />
                    </label>
                    <StartPlaceField
                      places={places}
                      value={day.startPlaceId}
                      onChange={(startPlaceId) => updateDay({ startPlaceId })}
                      mapPlace={places.find((place) => place.id === focusedId)}
                    />
                    <TimeField
                      label="Bắt đầu ngày"
                      value={day.startMinute}
                      onChange={(value) => updateDay({ startMinute: value })}
                    />
                    <TimeField
                      label="Kết thúc ngày"
                      value={day.endMinute}
                      end
                      onChange={(value) => updateDay({ endMinute: value })}
                    />
                  </div>
                </details>
                {!day.stops.length && (
                  <div className="empty-state">
                    <h3>Ngày này sẽ đi đâu?</h3>
                    <p>
                      Thêm từ danh sách “Chưa xếp vào lịch” bên dưới hoặc chọn
                      điểm trên bản đồ để thêm vào ngày {activeDay + 1}.
                    </p>
                  </div>
                )}
                <ol className="stop-timeline">
                  {day.stops.map((stop, index) => (
                    <li
                      key={index}
                      className="timeline-stop"
                      data-focused={focusedId === stop.placeId}
                      onDragOver={(event) => {
                        if (!locked) event.preventDefault();
                      }}
                      onDrop={(event) => {
                        event.preventDefault();
                        const value = event.dataTransfer.getData(
                          'application/x-webnc-stop',
                        );
                        if (value) moveStop(Number(value), index);
                      }}
                    >
                      <p className="travel-leg">
                        {travel[index] === undefined
                          ? 'Đang lấy thời gian di chuyển…'
                          : travel[index] === null
                            ? 'Chưa có thời gian di chuyển'
                            : `${travel[index]} phút di chuyển`}
                        {index === 0 && ' từ điểm xuất phát'}
                      </p>
                      <details
                        className="timeline-card"
                        open={expandedStop === index}
                      >
                        <summary
                          className="timeline-card-heading"
                          onClick={(event) => {
                            event.preventDefault();
                            setExpandedStop(
                              expandedStop === index ? null : index,
                            );
                          }}
                        >
                          <span className="stop-number">{index + 1}</span>
                          <div>
                            <span className="stop-time">
                              {formatTime(stop.startMinute)} –{' '}
                              {formatTime(stop.endMinute)}
                            </span>
                            <h3>{nameOf(stop.placeId)}</h3>
                            <StopHours
                              place={places.find(
                                (entry) => entry.id === stop.placeId,
                              )}
                              date={day.date}
                              startMinute={stop.startMinute}
                              endMinute={stop.endMinute}
                            />
                          </div>
                          <span className="stop-expand-label">
                            {expandedStop === index ? 'Thu gọn' : 'Chỉnh sửa'}
                          </span>
                        </summary>
                        <div className="timeline-tools">
                          <button
                            type="button"
                            className="map-link"
                            onClick={() => setFocusedId(stop.placeId)}
                          >
                            Xem trên bản đồ ↗
                          </button>
                          <span className="stop-order-tools">
                            <button
                              type="button"
                              draggable={!locked}
                              onDragStart={(event) =>
                                event.dataTransfer.setData(
                                  'application/x-webnc-stop',
                                  String(index),
                                )
                              }
                              aria-label={`Kéo điểm dừng ${index + 1} để đổi thứ tự`}
                            >
                              ⠿
                            </button>
                            <button
                              type="button"
                              disabled={index === 0}
                              aria-label={`Đưa điểm dừng ${index + 1} lên`}
                              onClick={() => moveStop(index, index - 1)}
                            >
                              ↑
                            </button>
                            <button
                              type="button"
                              disabled={index === day.stops.length - 1}
                              aria-label={`Đưa điểm dừng ${index + 1} xuống`}
                              onClick={() => moveStop(index, index + 1)}
                            >
                              ↓
                            </button>
                          </span>
                        </div>
                        <div className="stop-settings">
                          <StopEditor
                            stop={stop}
                            index={index}
                            places={selectedPlaces}
                            details={details}
                            memberRefs={memberRefs}
                            onChange={(next) =>
                              updateDay({
                                stops: day.stops.map((value, current) =>
                                  current === index ? next : value,
                                ),
                              })
                            }
                            onRemove={() => {
                              setExpandedStop(null);
                              updateDay({
                                stops: day.stops.filter(
                                  (_, current) => current !== index,
                                ),
                              });
                            }}
                          />
                        </div>
                      </details>
                    </li>
                  ))}
                </ol>
                {day.stops.length > 0 && (
                  <div className="retime-bar">
                    <button
                      type="button"
                      disabled={travel.some((value) => value === undefined)}
                      onClick={retime}
                    >
                      Xếp lại giờ theo thứ tự này
                    </button>
                    {undo && (
                      <button
                        type="button"
                        onClick={() => {
                          change(undo);
                        }}
                      >
                        Hoàn tác
                      </button>
                    )}
                    <p className="timeline-hint">
                      {undo
                        ? 'Đã tính lại giờ theo thời gian ở mỗi điểm, di chuyển và giờ mở cửa.'
                        : 'Đổi thứ tự bằng ↑ ↓ hoặc kéo, rồi xếp lại giờ.'}
                    </p>
                  </div>
                )}
                <UnscheduledPlaces
                  places={unscheduledPlaces}
                  pinnedIds={draft.pinnedPlaceIds}
                  dayNumber={activeDay + 1}
                  disabled={locked || !ready}
                  addingId={addingId}
                  onFocus={setFocusedId}
                  onAdd={(place) => {
                    void addStop(place, false);
                  }}
                />
                <button
                  type="button"
                  className="button-text remove-day"
                  onClick={() => {
                    change({
                      days: plan.days.filter((_, index) => index !== activeDay),
                    });
                    setActiveDay(Math.max(0, activeDay - 1));
                    setExpandedStop(null);
                  }}
                >
                  Xóa ngày này
                </button>
              </>
            ) : (
              <div className="empty-state">
                <h3>Hành trình bắt đầu từ một ngày</h3>
                <p>Bấm “Thêm ngày” để bắt đầu.</p>
              </div>
            )}
          </fieldset>
        </form>
        <SpendingReview
          review={review}
          memberRefs={memberRefs}
          onLocate={locate}
        />
      </section>
    </PlannerBoard>
  );
}

/** The stop's opening hours on the trip date, flagged when the visit is outside. */
function StopHours({
  place,
  date,
  startMinute,
  endMinute,
}: {
  place?: PlacePreview;
  date: string;
  startMinute: number;
  endMinute: number;
}) {
  if (!place || !date) return null;
  const { text, fits } = openingOnDate(
    place.openingHours,
    date,
    startMinute,
    endMinute,
  );
  return (
    <span className={fits ? 'stop-hours' : 'stop-hours outside'}>
      {text}
      {!fits && <strong>Ngoài giờ mở cửa</strong>}
    </span>
  );
}
