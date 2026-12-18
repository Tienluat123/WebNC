import { Problem } from '../errors.js';

const idPattern = /^[A-Za-z0-9_-]{1,64}$/;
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
  const { menu: _menu, ...preview } = place;
  return preview;
}

export function createPlacesActivityService({ store, getPlace }) {
  if (!store || typeof getPlace !== 'function')
    throw new Error('A place activity store and place loader are required');

  async function requirePlace(placeId) {
    validatePlaceId(placeId);
    return getPlace(placeId);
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
    listMine,
  };
}
