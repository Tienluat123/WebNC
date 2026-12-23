import {
  ReportButton,
  ReportListPanel,
  type useReportClient,
} from './StopReports';
import { useState } from 'react';
import type { PlannerPlace, SavedPlan } from '../../../api/plans';
import type { PlacePreview } from '../../../api/places';
import { CostSummary } from './SpendingReview';
import { formatTime } from '../schedule/TimeField';
import PlannerBoard from '../map/PlannerBoard';
import CopyButton from '../../../utils/CopyButton';

export default function SavedSchedule({
  reports,
  draft,
  places,
  details,
  memberRefs,
  shareUrl,
}: {
  reports: ReturnType<typeof useReportClient>;
  draft: SavedPlan;
  places: PlacePreview[];
  details: Record<string, PlannerPlace>;
  memberRefs: string[];
  shareUrl?: string;
}) {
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
        <h2 id="saved-heading">Lịch đã lưu và chia sẻ với nhóm</h2>
        {shareUrl && (
          <div className="planner-actions">
            <CopyButton text={shareUrl} label="Sao chép link lịch" />
            <small>Thành viên trong nhóm đăng nhập là mở được.</small>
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
              <small>{day.date}</small>
            </button>
          ))}
        </div>
        {draft.plan.days
          .filter((_, index) => index === activeDay)
          .map((day, dayIndex) => (
            <section className="planner-panel" key={dayIndex}>
              <h3>
                {day.date} · {formatTime(day.startMinute)}–
                {formatTime(day.endMinute)}
              </h3>
              <ol>
                {day.stops.map((stop, stopIndex) => (
                  <li key={activeDay + '-' + stopIndex}>
                    <strong>{placeName(stop.placeId)}</strong> ·{' '}
                    {formatTime(stop.startMinute)}–{formatTime(stop.endMinute)}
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
                    {stop.items.length > 0 && (
                      <ul>
                        {stop.items.map((item, itemIndex) => (
                          <li key={itemIndex}>
                            {details[stop.placeId]?.menu.find(
                              (entry) => entry.id === item.itemId,
                            )?.name ?? 'Chưa tải được tên món'}{' '}
                            × {item.quantity}
                          </li>
                        ))}
                      </ul>
                    )}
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
