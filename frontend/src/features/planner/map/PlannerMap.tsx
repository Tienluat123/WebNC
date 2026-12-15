import { useEffect, useRef, useState, type ReactNode } from 'react';
import * as L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { PlacePreview } from '../../../api/places';
import { typeLabel } from '../../../utils/labels';
import {
  clusterMarkerIcon,
  groupMapPlaces,
  MAP_LEGEND,
  placeMarkerIcon,
  placeChooserContent,
  type LocatedPlace,
} from './map-markers';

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
  children?: ReactNode;
}

export default function PlannerMap({
  places,
  selectedIds = [],
  pinnedIds = [],
  routeIds = [],
  focusedId,
  onFocus,
  children,
}: Props) {
  const container = useRef<HTMLDivElement>(null);
  const tiles = useRef<L.TileLayer | null>(null);
  const liveMap = useRef<L.Map | null>(null);
  const [map, setMap] = useState<L.Map | null>(null);
  const [tileError, setTileError] = useState(false);
  const [zoom, setZoom] = useState(CITY_ZOOM);
  // Drawer requests can rerender the parent without changing any map marker.
  const markerKey = JSON.stringify(
    places.map((place) => [place.id, place.name, place.type, place.location]),
  );
  const selectedKey = selectedIds.join('|');
  const pinnedKey = pinnedIds.join('|');
  const routeKey = routeIds.join('|');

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
        instance.on('zoomend', () => {
          if (!disposed) setZoom(instance.getZoom());
        });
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
      instance.invalidateSize({ pan: true, animate: false });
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
    const priority = new Set([
      ...selectedIds,
      ...pinnedIds,
      ...routeIds,
      ...(focusedId ? [focusedId] : []),
    ]);
    const { standalone, clusters } = groupMapPlaces(map, places, priority);
    const coordinateKey = (place: LocatedPlace) =>
      `${place.location.latitude}:${place.location.longitude}`;
    const coincident = new Map<string, LocatedPlace[]>();
    for (const place of [...standalone, ...clusters.flat()]) {
      const key = coordinateKey(place);
      const matches = coincident.get(key) ?? [];
      matches.push(place);
      coincident.set(key, matches);
    }
    function showChoices(group: LocatedPlace[], at: L.LatLngExpression) {
      const content = placeChooserContent(group, (id) => {
        map.closePopup();
        onFocus(id);
      });
      L.popup({ maxWidth: 280, autoPanPadding: [24, 24] })
        .setLatLng(at)
        .setContent(content)
        .openOn(map);
      content.querySelector('button')?.focus({ preventScroll: true });
    }
    for (const place of standalone) {
      const index = routeIds.length
        ? routeIds.indexOf(place.id)
        : selectedIds.indexOf(place.id);
      const selected =
        selectedIds.includes(place.id) || routeIds.includes(place.id);
      const pinned = pinnedIds.includes(place.id);
      const focused = focusedId === place.id;
      const overlapping = coincident.get(coordinateKey(place));
      const icon = placeMarkerIcon(place, {
        index,
        selected,
        pinned,
        focused,
        muted: routeIds.length > 0 && index < 0 && !pinned && !focused,
        overlapCount: overlapping.length,
      });
      const tooltip = document.createElement('span');
      tooltip.textContent = `${place.name} · ${typeLabel(place.type)}`;
      const marker = L.marker(
        [place.location.latitude, place.location.longitude],
        {
          icon,
          title: place.name,
          keyboard: true,
          zIndexOffset: focused ? 2000 : priority.has(place.id) ? 1000 : 0,
        },
      )
        .bindTooltip(tooltip, { direction: 'top' })
        .on('click', () => {
          if (overlapping.length > 1)
            showChoices(overlapping, marker.getLatLng());
          else onFocus(place.id);
        })
        .addTo(layer);
      marker
        .getElement()
        ?.setAttribute(
          'aria-label',
          `Xem ${place.name} trên bản đồ · ${typeLabel(place.type)}${overlapping.length > 1 ? ` · ${overlapping.length} địa điểm cùng vị trí` : ''}`,
        );
      marker.getElement()?.setAttribute('data-place-id', place.id);
      marker.getElement()?.setAttribute('data-place-type', place.type);
    }
    for (const group of clusters) {
      const bounds = L.latLngBounds(
        group.map((place) => [
          place.location.latitude,
          place.location.longitude,
        ]),
      );
      const label = `${group.length} địa điểm gần nhau. Nhấn để mở rộng.`;
      const marker = L.marker(bounds.getCenter(), {
        icon: clusterMarkerIcon(group.length),
        title: label,
        keyboard: true,
      }).addTo(layer);
      marker.getElement()?.setAttribute('aria-label', label);
      marker
        .getElement()
        ?.setAttribute('data-cluster-count', String(group.length));
      marker.on('click', () => {
        if (map.getZoom() < 19) {
          map.fitBounds(bounds, {
            padding: [40, 40],
            maxZoom: Math.min(19, map.getZoom() + 2),
            animate: false,
          });
          return;
        }
        // Identical source coordinates cannot split on zoom. Offer actual places
        // in a chooser instead of inventing offset locations.
        showChoices(group, bounds.getCenter());
      });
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
      if (liveMap.current === map) map.closePopup();
      map.removeLayer(layer);
    };
  }, [
    map,
    zoom,
    markerKey,
    selectedKey,
    pinnedKey,
    routeKey,
    focusedId,
    onFocus,
  ]);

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
      <details className="map-legend">
        <summary>Chú thích</summary>
        <ul>
          {MAP_LEGEND.map((type) => (
            <li key={type.kind}>
              <span
                className={`legend-dot marker-kind-${type.kind}`}
                aria-hidden="true"
              />
              {type.label}
            </li>
          ))}
          <li>
            <span className="legend-selected" aria-hidden="true">
              1
            </span>
            Điểm đã chọn
          </li>
          <li>
            <span className="legend-pin" aria-hidden="true">
              ★
            </span>
            Điểm ghim bắt buộc
          </li>
        </ul>
      </details>
      {children}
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
