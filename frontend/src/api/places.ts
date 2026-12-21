import Ajv from 'ajv';
import {
  placeLocationSchema,
  toolSchemas,
} from '../../../backend/src/contracts/schemas.js';

const ajv = new Ajv();
const validLocation = ajv.compile(placeLocationSchema);
const validTravelTime = ajv.compile(toolSchemas.get_travel_time.result);

export interface OpeningInterval {
  startMinute: number;
  endMinute: number;
}
export interface OpeningDay {
  weekday: number;
  intervals: OpeningInterval[];
}
export interface MenuItem {
  id: string;
  name: string;
  priceVnd: number;
}
export interface PlacePreview {
  id: string;
  name: string;
  type: string;
  district: string;
  priceLevel: number;
  indoor: boolean;
  ticketPriceVnd: number;
  openingHours: OpeningDay[];
  location?: {
    latitude: number;
    longitude: number;
    precision: 'poi' | 'street';
  };
  address?: string;
  typicalDurationMinutes?: number;
  image?: {
    url: string;
    author: string;
    license: string;
    licenseUrl: string;
    sourceUrl: string;
  };
}
export interface PlaceDetail extends PlacePreview {
  description: string;
  menu: MenuItem[];
}
export interface PlaceFilters {
  type?: string;
  district?: string;
  priceLevel?: 1 | 2 | 3 | 4;
  openNow?: boolean;
  openAt?: string;
}

function isPlacePreview(v: unknown): v is PlacePreview {
  if (v === null || typeof v !== 'object') return false;
  const p = v as Record<string, unknown>;
  return (
    typeof p.id === 'string' &&
    typeof p.name === 'string' &&
    typeof p.type === 'string' &&
    typeof p.district === 'string' &&
    typeof p.priceLevel === 'number' &&
    Number.isInteger(p.priceLevel) &&
    p.priceLevel >= 1 &&
    p.priceLevel <= 4 &&
    typeof p.indoor === 'boolean' &&
    typeof p.ticketPriceVnd === 'number' &&
    Number.isInteger(p.ticketPriceVnd) &&
    p.ticketPriceVnd >= 0 &&
    (p.location === undefined || validLocation(p.location)) &&
    (p.address === undefined || typeof p.address === 'string') &&
    (p.typicalDurationMinutes === undefined ||
      (Number.isInteger(p.typicalDurationMinutes) &&
        Number(p.typicalDurationMinutes) > 0 &&
        Number(p.typicalDurationMinutes) <= 1440)) &&
    Array.isArray(p.openingHours) &&
    p.openingHours.length === 7
  );
}

function isMenuItem(v: unknown): v is MenuItem {
  if (v === null || typeof v !== 'object') return false;
  const m = v as Record<string, unknown>;
  return (
    typeof m.id === 'string' &&
    typeof m.name === 'string' &&
    typeof m.priceVnd === 'number' &&
    Number.isInteger(m.priceVnd) &&
    m.priceVnd >= 0
  );
}

function isPlaceDetail(v: unknown): v is PlaceDetail {
  if (!isPlacePreview(v)) return false;
  const d = v as unknown as Record<string, unknown>;
  return (
    typeof d.description === 'string' &&
    d.description.length > 0 &&
    Array.isArray(d.menu) &&
    (d.menu as unknown[]).every(isMenuItem)
  );
}

export async function listPlaces(
  filters: PlaceFilters,
  signal: AbortSignal,
): Promise<PlacePreview[]> {
  const params = new URLSearchParams({ limit: '100' });
  if (filters.type) params.set('type', filters.type);
  if (filters.district) params.set('district', filters.district);
  if (filters.priceLevel != null)
    params.set('priceLevel', String(filters.priceLevel));
  if (filters.openNow) params.set('openNow', 'true');
  if (filters.openAt) params.set('openAt', filters.openAt);

  const places: PlacePreview[] = [];
  const cursors = new Set<string>();
  for (;;) {
    const response = await fetch(`/places?${params.toString()}`, { signal });
    if (!response.ok) throw new Error('Không tải được danh sách địa điểm.');
    const body: unknown = await response.json();
    if (
      body === null ||
      typeof body !== 'object' ||
      !('items' in body) ||
      !Array.isArray(body.items) ||
      !body.items.every(isPlacePreview) ||
      !('nextCursor' in body) ||
      (body.nextCursor !== null && typeof body.nextCursor !== 'string')
    )
      throw new Error('Dữ liệu địa điểm chưa đúng định dạng.');
    places.push(...body.items);
    const nextCursor = body.nextCursor;
    if (nextCursor === null) return places;
    if (
      typeof nextCursor !== 'string' ||
      !nextCursor ||
      cursors.has(nextCursor)
    )
      throw new Error('Phân trang địa điểm chưa đúng định dạng.');
    cursors.add(nextCursor);
    params.set('cursor', nextCursor);
  }
}

export async function getPlace(
  id: string,
  signal: AbortSignal,
): Promise<PlaceDetail> {
  const response = await fetch(`/places/${encodeURIComponent(id)}`, {
    signal,
  });
  if (response.status === 404) throw new Error('Không tìm thấy địa điểm.');
  if (!response.ok) throw new Error('Không tải được địa điểm.');

  const body: unknown = await response.json();
  if (!isPlaceDetail(body))
    throw new Error('Dữ liệu địa điểm chưa đúng định dạng.');
  return body;
}

export async function getTravelMinutes(
  from: string,
  to: string,
  signal?: AbortSignal,
): Promise<number> {
  const response = await fetch(
    `/places/${encodeURIComponent(from)}/travel-time/${encodeURIComponent(to)}`,
    { signal },
  );
  if (!response.ok)
    throw new Error('Chưa có thời gian di chuyển cho chặng này.');
  const body: unknown = await response.json();
  if (!validTravelTime(body))
    throw new Error('Thời gian di chuyển chưa đúng định dạng.');
  return (body as { minutes: number }).minutes;
}
