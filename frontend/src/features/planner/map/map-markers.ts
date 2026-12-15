import * as L from 'leaflet';
import type { PlacePreview } from '../../../api/places';
import { typeLabel } from '../../../utils/labels';

// Static SVG paths: catalogue text is never inserted into marker HTML.
const ICONS = {
  cafe: {
    kind: 'cafe',
    path: '<path d="M4 8h12v6a5 5 0 0 1-10 0V8m10 1h2a3 3 0 0 1 0 6h-2M4 21h14M8 3v2m4-2v2"/>',
  },
  restaurant: {
    kind: 'food',
    path: '<path d="M4 3v6a3 3 0 0 0 6 0V3M7 3v18M19 3c-3 3-4 6-4 9h4m0-9v18"/>',
  },
  'street-food': {
    kind: 'food',
    path: '<path d="M3 12h18a9 9 0 0 1-18 0Zm3 9h12M9 3l4 9m2-9 3 9"/>',
  },
  museum: {
    kind: 'culture',
    path: '<path d="m3 8 9-5 9 5H3Zm0 13h18M5 11v7m5-7v7m4-7v7m5-7v7"/>',
  },
  'art-culture': {
    kind: 'culture',
    path: '<path d="M12 3a9 9 0 1 0 0 18h2a2 2 0 0 0 0-4h-1a2 2 0 0 1 0-4h4a4 4 0 0 0 4-4c0-4-4-6-9-6Z"/><circle cx="7" cy="10" r=".7"/><circle cx="10" cy="6" r=".7"/><circle cx="15" cy="7" r=".7"/>',
  },
  'park-nature': {
    kind: 'nature',
    path: '<path d="M20 3C9 2 3 7 5 15c8 5 16-1 15-12ZM4 21 15 10"/>',
  },
  'shopping-mall': {
    kind: 'shopping',
    path: '<path d="M5 8h14l1 13H4L5 8Zm3 0V6a4 4 0 0 1 8 0v2"/>',
  },
  market: {
    kind: 'shopping',
    path: '<path d="m4 10 2 11h12l2-11H4Zm3 0 5-7 5 7M9 13v5m6-5v5"/>',
  },
  nightlife: {
    kind: 'leisure',
    path: '<path d="m4 3 8 10 8-10H4Zm8 10v8m-4 0h8M7 7h10"/>',
  },
  entertainment: {
    kind: 'leisure',
    path: '<path d="m12 3 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1 3-6Z"/>',
  },
  'religious-site': {
    kind: 'landmark',
    path: '<path d="m3 10 9-5 9 5M5 10h14v10H5V10Zm4 10v-6h6v6M12 2v3M3 21h18"/>',
  },
  landmark: {
    kind: 'landmark',
    path: '<path d="M5 21V5h8v16M13 10h6v11M3 21h18M8 8h2m-2 4h2m-2 4h2m6-3h1m-1 4h1"/>',
  },
};

export const MAP_LEGEND = [
  { kind: 'cafe', label: 'Cà phê & trà' },
  { kind: 'food', label: 'Ăn uống' },
  { kind: 'culture', label: 'Bảo tàng & nghệ thuật' },
  { kind: 'nature', label: 'Thiên nhiên' },
  { kind: 'shopping', label: 'Mua sắm' },
  { kind: 'leisure', label: 'Vui chơi & về đêm' },
  { kind: 'landmark', label: 'Địa danh & công trình' },
];

function symbol(path: string) {
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${path}</svg>`;
}

export function placeMarkerIcon(
  place: PlacePreview,
  {
    index,
    selected,
    pinned,
    focused,
    muted,
    overlapCount,
  }: {
    index: number;
    selected: boolean;
    pinned: boolean;
    focused: boolean;
    muted: boolean;
    overlapCount: number;
  },
) {
  const type = Object.hasOwn(ICONS, place.type)
    ? ICONS[place.type as keyof typeof ICONS]
    : ICONS.landmark;
  return L.divIcon({
    className: `planner-marker marker-kind-${type.kind} ${selected ? 'is-selected' : ''} ${pinned ? 'is-pinned' : ''} ${focused ? 'is-focused' : ''} ${muted ? 'is-muted' : ''} ${place.location?.precision === 'street' ? 'is-approximate' : ''}`,
    html: `<span class="marker-face">${index >= 0 ? index + 1 : symbol(type.path)}</span>${index >= 0 ? `<span class="marker-category">${symbol(type.path)}</span>` : ''}${overlapCount > 1 ? `<span class="marker-overlap">${overlapCount}</span>` : ''}`,
    iconSize: [32, 38],
    iconAnchor: [16, 38],
  });
}

export function clusterMarkerIcon(count: number) {
  return L.divIcon({
    className: 'planner-cluster',
    html: `<span>${count}</span>`,
    iconSize: [44, 44],
    iconAnchor: [22, 22],
  });
}

export type LocatedPlace = PlacePreview & {
  location: NonNullable<PlacePreview['location']>;
};

/** Keep coincident places individually selectable without moving their coordinates. */
export function placeChooserContent(
  places: LocatedPlace[],
  onChoose: (id: string) => void,
) {
  const content = document.createElement('div');
  content.className = 'cluster-choices';
  const heading = document.createElement('strong');
  heading.textContent = `${places.length} địa điểm ở đây`;
  content.append(heading);
  for (const place of places) {
    const choice = document.createElement('button');
    choice.type = 'button';
    choice.textContent = `${place.name} · ${typeLabel(place.type)}`;
    choice.setAttribute('data-place-id', place.id);
    choice.addEventListener('click', () => onChoose(place.id));
    content.append(choice);
  }
  return content;
}

/** Group unselected catalogue points in 64px cells at the current zoom.
 * The count bubble is a group, never a new place or a schedule coordinate. */
export function groupMapPlaces(
  map: L.Map,
  places: PlacePreview[],
  priority: Set<string>,
) {
  const standalone: LocatedPlace[] = [];
  const cells = new Map<string, LocatedPlace[]>();
  for (const place of places) {
    if (!place.location) continue;
    const located = place as LocatedPlace;
    if (priority.has(place.id)) {
      standalone.push(located);
      continue;
    }
    const point = map.project(
      [place.location.latitude, place.location.longitude],
      map.getZoom(),
    );
    const key = `${Math.floor(point.x / 64)}:${Math.floor(point.y / 64)}`;
    const group = cells.get(key) ?? [];
    group.push(located);
    cells.set(key, group);
  }
  const clusters: LocatedPlace[][] = [];
  for (const group of cells.values()) {
    if (group.length === 1) standalone.push(group[0]);
    else clusters.push(group);
  }
  return { standalone, clusters };
}
