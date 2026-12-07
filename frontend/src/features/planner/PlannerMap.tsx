import { useEffect, useRef, useState } from 'react';
import * as L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { PlacePreview } from '../../api/places';

// Regional viewport around the class HCMC catalogue, including Cu Chi/Can Gio.
// This is a map navigation limit, not an administrative-boundary polygon.
const CITY_BOUNDS = L.latLngBounds([10.32, 106.35], [11.16, 107.06]);
const CITY_CENTER: L.LatLngTuple = [10.777, 106.697];
const CITY_ZOOM = 13;

interface Props {
  places: PlacePreview[];
  selectedIds?: string[];
  pinnedIds?: string[];
  routeIds?: string[];
  focusedId: string | null;
  onFocus: (id: string) => void;
}

export default function PlannerMap({
  places,
  selectedIds = [],
  pinnedIds = [],
  routeIds = [],
  focusedId,
  onFocus,
}: Props) {
  const container = useRef<HTMLDivElement>(null);
  const tiles = useRef<L.TileLayer | null>(null);
  const liveMap = useRef<L.Map | null>(null);
  const [map, setMap] = useState<L.Map | null>(null);
  const [tileError, setTileError] = useState(false);

  // App tabs stay mounted. Initialize only when visible and resize on tab changes.
  useEffect(() => {
    const element = container.current;
    let instance: L.Map | null = null;
    let disposed = false;
    const observer = new ResizeObserver(() => {
      if (disposed || !element.clientWidth || !element.clientHeight) return;
      if (!instance) {
        instance = L.map(element, {
          scrollWheelZoom: true,
          zoomControl: false,
          zoomAnimation: false,
          fadeAnimation: false,
          markerZoomAnimation: false,
          minZoom: 9,
          maxZoom: 19,
          maxBounds: CITY_BOUNDS,
          maxBoundsViscosity: 1,
        }).setView(CITY_CENTER, CITY_ZOOM);
        liveMap.current = instance;
        instance.attributionControl.setPrefix(false);
        L.control
          .zoom({ zoomInTitle: 'Phóng to', zoomOutTitle: 'Thu nhỏ' })
          .addTo(instance);
        tiles.current = L.tileLayer(
          'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
          {
            maxZoom: 19,
            noWrap: true,
            attribution:
              '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
          },
        ).addTo(instance);
        tiles.current.on('tileerror', () => setTileError(true));
        setMap(instance);
      }
      instance.invalidateSize({ pan: false, animate: false });
    });
    observer.observe(element);
    return () => {
      observer.disconnect();
      disposed = true;
      liveMap.current = null;
      instance?.stop();
      instance?.remove();
      tiles.current = null;
      setMap(null);
    };
  }, []);

  useEffect(() => {
    if (!map || liveMap.current !== map) return;
    const layer = L.layerGroup().addTo(map);
    for (const place of places) {
      if (!place.location) continue;
      const index = routeIds.length
        ? routeIds.indexOf(place.id)
        : selectedIds.indexOf(place.id);
      const icon = L.divIcon({
        className: `planner-marker ${index >= 0 ? 'is-selected' : ''} ${pinnedIds.includes(place.id) ? 'is-pinned' : ''} ${focusedId === place.id ? 'is-focused' : ''} ${place.location.precision === 'street' ? 'is-approximate' : ''}`,
        html: `<span>${index >= 0 ? index + 1 : '•'}</span>`,
        iconSize: [32, 38],
        iconAnchor: [16, 38],
      });
      const tooltip = document.createElement('span');
      tooltip.textContent = place.name;
      const marker = L.marker(
        [place.location.latitude, place.location.longitude],
        { icon, title: place.name, keyboard: true },
      )
        .bindTooltip(tooltip, { direction: 'top' })
        .on('click', () => onFocus(place.id))
        .addTo(layer);
      marker
        .getElement()
        ?.setAttribute('aria-label', `Xem ${place.name} trên bản đồ`);
      marker.getElement()?.setAttribute('data-place-id', place.id);
    }
    // Connect only adjacent known locations. These are stop-order lines, not road routes.
    for (let i = 1; i < routeIds.length; i++) {
      const from = places.find(
        (place) => place.id === routeIds[i - 1],
      )?.location;
      const to = places.find((place) => place.id === routeIds[i])?.location;
      if (from && to)
        L.polyline(
          [
            [from.latitude, from.longitude],
            [to.latitude, to.longitude],
          ],
          { color: '#28634c', weight: 3, dashArray: '7 7', opacity: 0.75 },
        ).addTo(layer);
    }
    return () => {
      map.removeLayer(layer);
    };
  }, [map, places, selectedIds, pinnedIds, routeIds, focusedId, onFocus]);

  const focused = places.find((place) => place.id === focusedId)?.location;
  const locationKey = places
    .map(
      (place) =>
        `${place.id}:${place.location?.latitude}:${place.location?.longitude}`,
    )
    .join('|');
  useEffect(() => {
    if (!map || liveMap.current !== map || !places.length || places.length > 12)
      return;
    const points = places.flatMap((place) =>
      place.location
        ? [L.latLng(place.location.latitude, place.location.longitude)]
        : [],
    );
    if (points.length)
      map.fitBounds(L.latLngBounds(points), {
        padding: [40, 40],
        maxZoom: 16,
        animate: false,
      });
  }, [map, locationKey]);
  useEffect(() => {
    if (map && liveMap.current === map && focused)
      map.setView(
        [focused.latitude, focused.longitude],
        Math.max(map.getZoom(), 15),
        { animate: false },
      );
  }, [map, focused?.latitude, focused?.longitude]);

  function fitPlaces() {
    if (!map || liveMap.current !== map) return;
    const ids = routeIds.length ? routeIds : selectedIds;
    const points = places.flatMap((place) =>
      place.location && ids.includes(place.id)
        ? [L.latLng(place.location.latitude, place.location.longitude)]
        : [],
    );
    if (points.length)
      map.fitBounds(L.latLngBounds(points), {
        padding: [40, 40],
        maxZoom: 16,
        animate: false,
      });
    else map.setView(CITY_CENTER, CITY_ZOOM, { animate: false });
  }

  return (
    <div className="planner-map-shell">
      <div
        ref={container}
        className="planner-map"
        aria-label="Bản đồ các địa điểm tại Thành phố Hồ Chí Minh"
      />
      <button
        className="map-fit"
        type="button"
        onClick={fitPlaces}
        disabled={!map}
      >
        {routeIds.length
          ? 'Xem lịch ngày này'
          : selectedIds.length
            ? 'Xem điểm đã chọn'
            : 'Về TP.HCM'}
      </button>
      {tileError && (
        <div className="map-offline" role="status">
          Chưa tải được nền bản đồ. Các điểm vẫn có thể chọn.{' '}
          <button
            type="button"
            onClick={() => {
              setTileError(false);
              tiles.current?.redraw();
            }}
          >
            Thử tải lại
          </button>
        </div>
      )}
    </div>
  );
}
