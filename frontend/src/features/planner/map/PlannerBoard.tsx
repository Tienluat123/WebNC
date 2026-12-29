import { useEffect, useState, type ReactNode } from 'react';
import { getPlannerPlace, type PlannerPlace } from '../../../api/plans';
import type { PlacePreview } from '../../../api/places';
import { districtLabel, typeLabel } from '../../../utils/labels';
import PlannerMap from './PlannerMap';
import MapPlaceCard from './MapPlaceCard';
import { useMapExpansion } from './useMapExpansion';

interface Props {
  places: PlacePreview[];
  selectedIds: string[];
  pinnedIds?: string[];
  routeIds?: string[];
  focusedId: string | null;
  onFocus: (id: string | null) => void;
  details?: Record<string, PlannerPlace>;
  children: ReactNode;
  action?: (place: PlacePreview) => ReactNode;
  actionError?: string;
  hint?: string;
  /** Which half a phone shows first. */
  initialView?: 'map' | 'list';
  listLabel?: string;
  /** Stays in view under the board; the argument opens the list on a phone. */
  footer?: (showList: () => void) => ReactNode;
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
  actionError,
  hint,
  initialView = 'list',
  listLabel = 'Lịch trình',
  footer,
}: Props) {
  const { panel, expanded, setExpanded } = useMapExpansion();
  const [view, setView] = useState<'map' | 'list'>(initialView);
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
          {listLabel}
        </button>
      </div>
      <div className="planner-board" data-view={view}>
        <section
          ref={panel}
          className={`planner-map-panel ${expanded ? 'is-expanded' : ''}`}
          role={expanded ? 'dialog' : undefined}
          aria-modal={expanded || undefined}
          aria-label="Khám phá trên bản đồ"
        >
          <div className="map-toolbar">
            <span role="status">Đã chọn {selectedIds.length} điểm</span>
            <button
              type="button"
              className="map-expand"
              aria-expanded={expanded}
              onClick={() => setExpanded(!expanded)}
            >
              <span aria-hidden="true">{expanded ? '↙' : '⛶'}</span>{' '}
              {expanded ? 'Thu gọn' : 'Mở rộng bản đồ'}
            </button>
          </div>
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
          >
            {focused && (
              <MapPlaceCard
                key={focused.id}
                place={focused}
                metadata={metadata}
                error={detailError}
                action={action?.(focused)}
                actionError={actionError}
                onClose={() => {
                  onFocus(null);
                  panel.current
                    ?.querySelector<HTMLElement>('.planner-map')
                    ?.focus({ preventScroll: true });
                }}
              />
            )}
          </PlannerMap>
          <div className="tags map-caption">
            <span>
              {visiblePlaces.filter((place) => place.location).length} điểm trên
              bản đồ
            </span>
            {routeIds?.length
              ? 'Đường nối là thứ tự ghé, không phải chỉ đường.'
              : (!focused && hint) || 'Chọn một điểm để khám phá.'}
          </div>
          {expanded && selectedIds.length > 0 && (
            <details className="map-selection">
              <summary>Điểm đã chọn ({selectedIds.length})</summary>
              <div>
                {selectedIds.map((id, index) => {
                  const place = places.find((entry) => entry.id === id);
                  return (
                    place && (
                      <button
                        type="button"
                        key={id}
                        aria-pressed={focusedId === id}
                        onClick={() => onFocus(id)}
                      >
                        {index + 1}. {place.name}
                        {pinnedIds?.includes(id) ? ' ★' : ''}
                      </button>
                    )
                  );
                })}
              </div>
            </details>
          )}
        </section>
        <section
          className="planner-side-panel"
          aria-label="Lịch trình chuyến đi"
        >
          {children}
        </section>
      </div>
      {footer?.(() => setView('list'))}
    </>
  );
}
