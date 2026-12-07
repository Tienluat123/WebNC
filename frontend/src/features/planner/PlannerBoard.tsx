import { useEffect, useState, type ReactNode } from 'react';
import { getPlannerPlace, type PlannerPlace } from '../../api/plans';
import type { PlacePreview } from '../../api/places';
import { districtLabel, typeLabel } from '../../utils/labels';
import PlannerMap from './PlannerMap';
import './map-planner.css';

interface Props {
  places: PlacePreview[];
  selectedIds: string[];
  pinnedIds?: string[];
  routeIds?: string[];
  focusedId: string | null;
  onFocus: (id: string) => void;
  details?: Record<string, PlannerPlace>;
  children: ReactNode;
  action?: (place: PlacePreview) => ReactNode;
  hint?: string;
}

export default function PlannerBoard({
  places,
  selectedIds,
  pinnedIds,
  routeIds,
  focusedId,
  onFocus,
  details = {},
  children,
  action,
  hint,
}: Props) {
  const [view, setView] = useState<'map' | 'list'>('map');
  const [query, setQuery] = useState('');
  const [type, setType] = useState('');
  const [detail, setDetail] = useState<PlannerPlace | null>(null);
  const [detailError, setDetailError] = useState('');
  const focused = places.find((place) => place.id === focusedId);
  const suppliedDetail = focusedId ? details[focusedId] : null;
  useEffect(() => {
    setDetail(null);
    setDetailError('');
    if (!focusedId || suppliedDetail) return;
    const controller = new AbortController();
    getPlannerPlace(focusedId, controller.signal).then(
      (place) => {
        if (!controller.signal.aborted) setDetail(place);
      },
      () => {
        if (!controller.signal.aborted)
          setDetailError(
            'Chưa tải được thực đơn. Chọn lại địa điểm để thử lại.',
          );
      },
    );
    return () => controller.abort();
  }, [focusedId, suppliedDetail]);
  useEffect(() => {
    if (focusedId) setView('map');
  }, [focusedId]);
  const metadata = suppliedDetail ?? (detail?.id === focusedId ? detail : null);
  const types = [...new Set(places.map((place) => place.type))].sort((a, b) =>
    typeLabel(a).localeCompare(typeLabel(b), 'vi'),
  );
  const visiblePlaces = places.filter(
    (place) =>
      (!type || place.type === type) &&
      (!query ||
        `${place.name} ${districtLabel(place.district)}`
          .toLocaleLowerCase('vi')
          .includes(query.toLocaleLowerCase('vi'))),
  );
  // Keep route/focus visible even when the catalogue filter changes.
  const mapPlaces = [
    ...new Map(
      [
        ...visiblePlaces,
        ...places.filter(
          (place) =>
            routeIds?.includes(place.id) ||
            selectedIds.includes(place.id) ||
            place.id === focusedId,
        ),
      ].map((place) => [place.id, place]),
    ).values(),
  ];

  return (
    <>
      <div
        className="planner-view-switch"
        aria-label="Chế độ xem trên điện thoại"
      >
        <button
          type="button"
          aria-pressed={view === 'map'}
          onClick={() => setView('map')}
        >
          Bản đồ
        </button>
        <button
          type="button"
          aria-pressed={view === 'list'}
          onClick={() => setView('list')}
        >
          Lịch trình
        </button>
      </div>
      <div className="planner-board" data-view={view}>
        <section
          className="planner-map-panel"
          aria-label="Khám phá trên bản đồ"
        >
          <div className="map-search">
            <label>
              <span className="sr-only">Tìm địa điểm trên bản đồ</span>
              <input
                type="search"
                placeholder="Tìm địa điểm, khu vực…"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
            </label>
            <label>
              <span className="sr-only">Loại địa điểm trên bản đồ</span>
              <select
                value={type}
                onChange={(event) => setType(event.target.value)}
              >
                <option value="">Tất cả loại</option>
                {types.map((value) => (
                  <option key={value} value={value}>
                    {typeLabel(value)}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <PlannerMap
            places={mapPlaces}
            selectedIds={selectedIds}
            pinnedIds={pinnedIds}
            routeIds={routeIds}
            focusedId={focusedId}
            onFocus={onFocus}
          />
          <div className="map-caption">
            {visiblePlaces.filter((place) => place.location).length} điểm trên
            bản đồ ·{' '}
            {routeIds?.length
              ? 'Đường nối thể hiện thứ tự ghé, không phải chỉ đường.'
              : 'Chọn một điểm để khám phá.'}
          </div>
          {focused ? (
            <section
              className="map-place-detail"
              aria-label={`Thông tin ${focused.name}`}
              aria-live="polite"
            >
              <div className="map-place-heading">
                <span className="place-type">{typeLabel(focused.type)}</span>
                <span>{districtLabel(focused.district)}</span>
              </div>
              <h2>{focused.name}</h2>
              {focused.address && (
                <p className="map-address">{focused.address}</p>
              )}
              {focused.location?.precision === 'street' && (
                <p className="map-address">Vị trí gần đúng trên tuyến đường.</p>
              )}
              <div className="map-place-facts">
                <span>
                  Vé: {focused.ticketPriceVnd.toLocaleString('vi-VN')} ₫
                </span>
                {focused.typicalDurationMinutes && (
                  <span>Gợi ý ghé: {focused.typicalDurationMinutes} phút</span>
                )}
              </div>
              {metadata ? (
                <details className="map-menu">
                  <summary>Thực đơn / dịch vụ ({metadata.menu.length})</summary>
                  <ul>
                    {metadata.menu.map((item) => (
                      <li key={item.id}>
                        <span>{item.name}</span>
                        <strong>
                          {item.priceVnd.toLocaleString('vi-VN')} ₫
                        </strong>
                      </li>
                    ))}
                  </ul>
                </details>
              ) : (
                <p className="map-address">
                  {detailError || 'Đang tải thực đơn…'}
                </p>
              )}
              {action && (
                <div className="map-place-action">{action(focused)}</div>
              )}
            </section>
          ) : (
            <div className="map-placeholder">
              <strong>Một chuyến đi bắt đầu từ một điểm đến.</strong>
              <p>
                {hint ??
                  'Chọn điểm trên bản đồ hoặc trong lịch để xem thông tin.'}
              </p>
            </div>
          )}
        </section>
        <section
          className="planner-side-panel"
          aria-label="Lịch trình chuyến đi"
        >
          {children}
        </section>
      </div>
    </>
  );
}
