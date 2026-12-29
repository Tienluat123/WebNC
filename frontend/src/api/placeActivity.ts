import { problemMessage } from '../utils/problemMessage.ts';
import type { PlacePreview } from './places';

export interface PlaceReview {
  rating: number;
  text: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface PlaceActivity {
  wantToGo: boolean;
  checkedInAt: string | null;
  review: PlaceReview | null;
}

export interface MyPlaces {
  wantToGo: PlacePreview[];
  checkIns: Array<{ place: PlacePreview; checkedInAt: string }>;
  reviews: Array<PlaceReview & { placeId: string }>;
}

function bearer(token: string) {
  return { Authorization: `Bearer ${token}` };
}

const placeIdPattern = /^[A-Za-z0-9_-]{1,64}$/;

function placePath(placeId: string, suffix: string) {
  if (!placeIdPattern.test(placeId)) throw new Error('Invalid place id.');
  return `/places/${placeId}/${suffix}`;
}

async function response<T>(res: Response): Promise<T> {
  const body: unknown = await res.json();
  if (!res.ok) {
    const detail =
      body &&
      typeof body === 'object' &&
      'detail' in body &&
      typeof body.detail === 'string'
        ? body.detail
        : 'Không thể cập nhật địa điểm của bạn.';
    throw new Error(problemMessage(res.status, detail));
  }
  return body as T;
}

export function getPlaceActivity(
  token: string,
  placeId: string,
): Promise<PlaceActivity> {
  return fetch(placePath(placeId, 'activity'), {
    headers: bearer(token),
  }).then((res) => response<PlaceActivity>(res));
}

export function setWantToGo(
  token: string,
  placeId: string,
  wanted: boolean,
): Promise<{ wantToGo: boolean }> {
  return fetch(placePath(placeId, 'want-to-go'), {
    method: wanted ? 'POST' : 'DELETE',
    headers: bearer(token),
  }).then((res) => response<{ wantToGo: boolean }>(res));
}

export function checkIn(
  token: string,
  placeId: string,
): Promise<{ checkedIn: boolean; checkedInAt: string }> {
  return fetch(placePath(placeId, 'check-in'), {
    method: 'POST',
    headers: bearer(token),
  }).then((res) => response<{ checkedIn: boolean; checkedInAt: string }>(res));
}

export function saveReview(
  token: string,
  placeId: string,
  review: { rating: number; text: string },
  update: boolean,
): Promise<PlaceReview> {
  return fetch(placePath(placeId, 'reviews'), {
    method: update ? 'PATCH' : 'POST',
    headers: { ...bearer(token), 'Content-Type': 'application/json' },
    body: JSON.stringify(review),
  }).then((res) => response<PlaceReview>(res));
}

export function getMyPlaces(token: string): Promise<MyPlaces> {
  return fetch('/places/mine', { headers: bearer(token) }).then((res) =>
    response<MyPlaces>(res),
  );
}
