import { useState, type FormEvent } from 'react';
import type { Plan, PlannerPlace, PrivateDraft } from '../../api/plans';
import type { PlacePreview } from '../../api/places';
import StopEditor from './StopEditor';
import SpendingReview from './SpendingReview';
import TimeField from './TimeField';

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
  const [plan, setPlan] = useState<Plan>(() =>
    structuredClone(draft.plan ?? initialPlan ?? { days: [] }),
  );
  const [dirty, setDirty] = useState(draft.plan === null);
  const selectedPlaces = places.filter((place) =>
    draft.selectedPlaceIds.includes(place.id),
  );
  function change(next: Plan) {
    setPlan(next);
    setDirty(true);
  }
  function updateDay(index: number, patch: Partial<Plan['days'][number]>) {
    change({
      days: plan.days.map((day, current) =>
        current === index ? { ...day, ...patch } : day,
      ),
    });
  }
  function submit(event: FormEvent) {
    event.preventDefault();
    onReview(plan);
  }

  return (
    <section aria-labelledby="schedule-review-heading" aria-busy={busy}>
      <h2 id="schedule-review-heading">Sắp xếp hành trình của bạn</h2>
      <p>
        Bạn có thể sửa lịch, chọn món và số lượng. Chi phí sẽ được cập nhật khi
        bạn gửi bản review.
      </p>
      <p>
        Các nơi đã pin:{' '}
        {places
          .filter((place) => draft.pinnedPlaceIds.includes(place.id))
          .map((place) => place.name)
          .join(', ') || 'Chưa pin nơi nào'}
        .
      </p>
      {!ready && (
        <p role="status">
          Đang chờ thông tin địa điểm, thực đơn hoặc thành viên nhóm.
        </p>
      )}
      <form onSubmit={submit}>
        {plan.days.length === 0 && (
          <div className="empty-state">
            <h3>Hành trình bắt đầu từ một ngày</h3>
            <p>Bấm “Thêm ngày” để chọn ngày đi và các điểm dừng.</p>
          </div>
        )}
        <fieldset className="planner-editor" disabled={busy}>
          <legend className="sr-only">Chỉnh sửa lịch</legend>
          {plan.days.map((day, dayIndex) => (
            <fieldset className="planner-day" key={dayIndex}>
              <legend>Ngày {dayIndex + 1}</legend>
              <div className="planner-fields">
                <label>
                  Ngày đi
                  <input
                    required
                    type="date"
                    value={day.date}
                    onChange={(event) =>
                      updateDay(dayIndex, { date: event.target.value })
                    }
                  />
                </label>
                <label>
                  Điểm xuất phát
                  <select
                    required
                    value={day.startPlaceId}
                    onChange={(event) =>
                      updateDay(dayIndex, { startPlaceId: event.target.value })
                    }
                  >
                    <option value="">Chọn điểm xuất phát</option>
                    {day.startPlaceId &&
                      !places.some(
                        (place) => place.id === day.startPlaceId,
                      ) && (
                        <option value={day.startPlaceId}>
                          Điểm xuất phát đã chọn trong lịch
                        </option>
                      )}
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
                  onChange={(value) =>
                    updateDay(dayIndex, { startMinute: value })
                  }
                />
                <TimeField
                  label="Kết thúc ngày"
                  value={day.endMinute}
                  end
                  onChange={(value) =>
                    updateDay(dayIndex, { endMinute: value })
                  }
                />
              </div>
              {day.stops.map((stop, stopIndex) => (
                <StopEditor
                  key={stopIndex}
                  stop={stop}
                  index={stopIndex}
                  places={selectedPlaces}
                  details={details}
                  memberRefs={memberRefs}
                  onChange={(next) =>
                    updateDay(dayIndex, {
                      stops: day.stops.map((entry, current) =>
                        current === stopIndex ? next : entry,
                      ),
                    })
                  }
                  onRemove={() =>
                    updateDay(dayIndex, {
                      stops: day.stops.filter(
                        (_, current) => current !== stopIndex,
                      ),
                    })
                  }
                />
              ))}
              <div className="planner-actions">
                <button
                  type="button"
                  onClick={() =>
                    updateDay(dayIndex, {
                      stops: [
                        ...day.stops,
                        {
                          placeId: selectedPlaces[0]?.id ?? '',
                          startMinute: 540,
                          endMinute: 600,
                          items: [],
                        },
                      ],
                    })
                  }
                >
                  Thêm điểm dừng
                </button>
                <button
                  type="button"
                  onClick={() =>
                    change({
                      days: plan.days.filter(
                        (_, current) => current !== dayIndex,
                      ),
                    })
                  }
                >
                  Xóa ngày
                </button>
              </div>
            </fieldset>
          ))}
          <div className="planner-actions">
            <button
              type="button"
              onClick={() =>
                change({
                  days: [
                    ...plan.days,
                    {
                      date: '',
                      startPlaceId: '',
                      startMinute: 540,
                      endMinute: 1080,
                      stops: [],
                    },
                  ],
                })
              }
            >
              Thêm ngày
            </button>
            <button
              type="submit"
              disabled={
                !ready ||
                !plan.days.length ||
                plan.days.some((day) => !day.stops.length)
              }
            >
              Xem lại lịch và chi phí
            </button>
          </div>
        </fieldset>
      </form>
      <SpendingReview
        cost={draft.cost}
        validation={draft.validation}
        memberRefs={memberRefs}
        dirty={dirty}
        busy={busy}
        reviewed={draft.status === 'review'}
        ready={ready}
        blocked={saveBlocked}
        onSave={onSave}
      />
    </section>
  );
}
