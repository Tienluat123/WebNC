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
}
export interface PlaceDetail extends PlacePreview {
  menu: MenuItem[];
}
export interface PlaceFilters {
  type?: string;
  district?: string;
  priceLevel?: 1 | 2 | 3 | 4;
  openNow?: boolean;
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
  return Array.isArray(d.menu) && (d.menu as unknown[]).every(isMenuItem);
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
