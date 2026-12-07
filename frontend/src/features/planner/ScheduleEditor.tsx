import { useState, type FormEvent } from 'react';
import { getTravelMinutes, type PlacePreview } from '../../api/places';
import type { Plan, PlannerPlace, PrivateDraft } from '../../api/plans';
import PlannerBoard from './PlannerBoard';
import StopEditor from './StopEditor';
import SpendingReview from './SpendingReview';
import TimeField, { formatTime } from './TimeField';
import { useTravelTimes } from './useTravelTimes';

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
}: Props) {
  const selectedPlaces = places.filter((place) =>
    draft.selectedPlaceIds.includes(place.id),
  );
  const [plan, setPlan] = useState<Plan>(() =>
    structuredClone(
      draft.plan ??
        initialPlan ?? {
          days: [newDay(nextDate(), selectedPlaces[0]?.id ?? '')],
        },
    ),
  );
  const [dirty, setDirty] = useState(draft.plan === null);
  const [activeDay, setActiveDay] = useState(0);
  const [focusedId, setFocusedId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [editError, setEditError] = useState('');
  const day = plan.days[activeDay];
  const travel = useTravelTimes(day);
  const locked = busy || adding;
  const routeIds = day?.stops.map((stop) => stop.placeId) ?? [];
  const mapPlaces = places.filter(
    (place) =>
      draft.selectedPlaceIds.includes(place.id) ||
      place.id === day?.startPlaceId,
  );
  const nameOf = (id: string) =>
    places.find((place) => place.id === id)?.name ?? 'Chưa tải được địa điểm';

  function change(next: Plan) {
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
  }
  async function addStop(place: PlacePreview) {
    if (!day || locked || !ready || !draft.selectedPlaceIds.includes(place.id))
      return;
    setAdding(true);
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
      setFocusedId(place.id);
    } catch (error) {
      setEditError(
        error instanceof Error ? error.message : 'Chưa thêm được điểm dừng.',
      );
    } finally {
      setAdding(false);
    }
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
          {adding ? 'Đang thêm…' : `Thêm vào ngày ${activeDay + 1}`}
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
              onClick={() => setActiveDay(index)}
            >
              Ngày {index + 1}
              <small>{value.date || 'Chọn ngày'}</small>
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
        {draft.pinnedPlaceIds.length > 0 && (
          <p className="pinned-note">
            Đã pin: {draft.pinnedPlaceIds.map(nameOf).join(', ')}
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
        <form onSubmit={submit}>
          <fieldset className="planner-editor" disabled={locked}>
            <legend className="sr-only">Chỉnh sửa lịch</legend>
            {day ? (
              <>
                <details className="day-settings">
                  <summary>
                    Ngày {activeDay + 1} · {day.date || 'Chọn ngày'}{' '}
                    <span>Đổi ngày / giờ</span>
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
                    <label>
                      Điểm xuất phát
                      <select
                        required
                        value={day.startPlaceId}
                        onChange={(event) =>
                          updateDay({ startPlaceId: event.target.value })
                        }
                      >
                        <option value="">Chọn điểm xuất phát</option>
                        {places.map((place) => (
                          <option key={place.id} value={place.id}>
                            {place.name}
                          </option>
                        ))}
                      </select>
                    </label>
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
                      Chọn một điểm đã xác nhận trên bản đồ, rồi thêm vào ngày{' '}
                      {activeDay + 1}.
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
                      <article className="timeline-card">
                        <div className="timeline-card-heading">
                          <span className="stop-number">{index + 1}</span>
                          <div>
                            <span className="stop-time">
                              {formatTime(stop.startMinute)} –{' '}
                              {formatTime(stop.endMinute)}
                            </span>
                            <h3>{nameOf(stop.placeId)}</h3>
                          </div>
                        </div>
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
                        <details className="stop-settings">
                          <summary>Chỉnh giờ, món và thành viên</summary>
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
                            onRemove={() =>
                              updateDay({
                                stops: day.stops.filter(
                                  (_, current) => current !== index,
                                ),
                              })
                            }
                          />
                        </details>
                      </article>
                    </li>
                  ))}
                </ol>
                {day.stops.length > 1 && (
                  <p className="timeline-hint">
                    Kéo hoặc dùng ↑ ↓ để đổi thứ tự. Kiểm tra lại giờ dừng trước
                    khi lưu.
                  </p>
                )}
                <label className="add-stop-select">
                  Thêm điểm dừng đã xác nhận
                  <select
                    value=""
                    disabled={!ready}
                    onChange={(event) => {
                      const place = selectedPlaces.find(
                        (value) => value.id === event.target.value,
                      );
                      if (place) void addStop(place);
                    }}
                  >
                    <option value="">Chọn địa điểm…</option>
                    {selectedPlaces.map((place) => (
                      <option key={place.id} value={place.id}>
                        {place.name}
                      </option>
                    ))}
                  </select>
                </label>
                <button
                  type="button"
                  className="button-text remove-day"
                  onClick={() => {
                    change({
                      days: plan.days.filter((_, index) => index !== activeDay),
                    });
                    setActiveDay(Math.max(0, activeDay - 1));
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
            <button
              className="button-primary review-plan"
              type="submit"
              disabled={
                !ready ||
                !plan.days.length ||
                plan.days.some((value) => !value.stops.length)
              }
            >
              Xem lại lịch và chi phí
            </button>
          </fieldset>
        </form>
        <SpendingReview
          cost={draft.cost}
          validation={draft.validation}
          memberRefs={memberRefs}
          dirty={dirty}
          busy={locked}
          reviewed={draft.status === 'review'}
          ready={ready}
          blocked={saveBlocked}
          onSave={onSave}
        />
      </section>
    </PlannerBoard>
  );
}
