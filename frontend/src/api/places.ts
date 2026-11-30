export interface PlacePreview {
  id: string;
  name: string;
  type: string;
  district: string;
  priceLevel: number;
}

function isPlacePreview(value: unknown): value is PlacePreview {
  return (
    value !== null &&
    typeof value === 'object' &&
    'id' in value &&
    typeof value.id === 'string' &&
    'name' in value &&
    typeof value.name === 'string' &&
    'type' in value &&
    typeof value.type === 'string' &&
    'district' in value &&
    typeof value.district === 'string' &&
    'priceLevel' in value &&
    typeof value.priceLevel === 'number' &&
    Number.isInteger(value.priceLevel) &&
    value.priceLevel >= 1 &&
    value.priceLevel <= 4
  );
}

export async function listPlaces(signal: AbortSignal): Promise<PlacePreview[]> {
  const response = await fetch('/places?limit=12', { signal });
  if (!response.ok) throw new Error('Không tải được danh sách địa điểm.');

  const body: unknown = await response.json();
  if (
    body === null ||
    typeof body !== 'object' ||
    !('items' in body) ||
    !Array.isArray(body.items) ||
    !body.items.every(isPlacePreview)
  ) {
    throw new Error('Dữ liệu địa điểm chưa đúng định dạng.');
  }
  return body.items;
}
