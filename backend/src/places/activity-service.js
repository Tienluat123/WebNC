import { Problem } from '../errors.js';

const idPattern = /^[A-Za-z0-9_-]{1,64}$/;
const MAX_REVIEW_LENGTH = 2000;

function validateReview({ rating, text }) {
  if (
    !Number.isSafeInteger(rating) ||
    rating < 1 ||
    rating > 5 ||
    typeof text !== 'string' ||
    text.trim().length === 0 ||
    text.length > MAX_REVIEW_LENGTH ||
    /\p{Cc}/u.test(text)
  )
    throw new Problem(
      400,
      'validation',
      'Invalid request',
      'The review must contain a rating from 1 to 5 and one line of text up to 2000 characters.',
    );
  return { rating, text: text.trim() };
}
function validatePlaceId(placeId) {
  if (!idPattern.test(placeId))
    throw new Problem(
      400,
      'validation',
      'Invalid request',
      'The place id is invalid.',
    );
}

function publicPlace(place) {
  const preview = {
    id: place.id,
    name: place.name,
    type: place.type,
    district: place.district,
    priceLevel: place.priceLevel,
    indoor: place.indoor,
    ticketPriceVnd: place.ticketPriceVnd,
    openingHours: place.openingHours,
  };
  for (const field of [
    'location',
    'address',
    'typicalDurationMinutes',
    'image',
  ]) {
    if (place[field] !== undefined) preview[field] = place[field];
  }
  return preview;
}

export function createPlacesActivityService({ store, loadCatalogue }) {
  if (!store || typeof loadCatalogue !== 'function')
    throw new Error('A place activity store and catalogue loader are required');

  async function requirePlace(placeId) {
    validatePlaceId(placeId);
    const records = await loadCatalogue();
    const place = Array.isArray(records)
      ? records.find((record) => record?.id === placeId)
      : null;
    if (!place || place.checked !== true || place.city !== 'ho-chi-minh-city')
      throw new Problem(
        404,
        'not-found',
        'Not found',
        `No place with id '${placeId}' exists in the catalogue.`,
      );
    return place;
  }

  async function requireCheckIn(userId, placeId) {
    const status = await store.getStatus(userId, placeId);
    if (!status.checkedInAt)
      throw new Problem(
        409,
        'conflict',
        'Check-in required',
        'Check in at this place before writing a review.',
      );
  }

  async function listMine({ userId }) {
    const mine = await store.listMine(userId);
    const [wanted, visits] = await Promise.all([
      Promise.all(
        mine.wantToGo.map(async (placeId) =>
          publicPlace(await requirePlace(placeId)),
        ),
      ),
      Promise.all(
        mine.checkIns.map(async ({ placeId, checkedInAt }) => ({
          place: publicPlace(await requirePlace(placeId)),
          checkedInAt,
        })),
      ),
    ]);
    return { wantToGo: wanted, checkIns: visits, reviews: mine.reviews };
  }

  return {
    async addWantToGo({ userId, placeId }) {
      await requirePlace(placeId);
      await store.addWantToGo(userId, placeId);
      return { wantToGo: true };
    },
    async removeWantToGo({ userId, placeId }) {
      await requirePlace(placeId);
      await store.removeWantToGo(userId, placeId);
      return { wantToGo: false };
    },
    async checkIn({ userId, placeId }) {
      await requirePlace(placeId);
      const checkedInAt = await store.checkIn(userId, placeId);
      return { checkedIn: true, checkedInAt };
    },
    async getStatus({ userId, placeId }) {
      await requirePlace(placeId);
      return store.getStatus(userId, placeId);
    },
    async createReview({ userId, placeId, rating, text }) {
      await requirePlace(placeId);
      await requireCheckIn(userId, placeId);
      const review = await store.createReview(
        userId,
        placeId,
        validateReview({ rating, text }),
      );
      if (!review)
        throw new Problem(
          409,
          'conflict',
          'Conflict',
          'You already reviewed this place; edit your existing review instead.',
        );
      return { rating: review.rating, text: review.text };
    },
    async updateReview({ userId, placeId, rating, text }) {
      await requirePlace(placeId);
      await requireCheckIn(userId, placeId);
      const review = await store.updateReview(
        userId,
        placeId,
        validateReview({ rating, text }),
      );
      if (!review)
        throw new Problem(
          404,
          'not-found',
          'Not found',
          'You have not reviewed this place.',
        );
      return { rating: review.rating, text: review.text };
    },
    listMine,
  };
}
