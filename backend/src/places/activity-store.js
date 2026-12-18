/**
 * Development/test store for private place activity. User ids are keys only;
 * they are never returned in a place or review view.
 */
export function createInMemoryPlacesStore({ now = Date.now } = {}) {
  const wantToGo = new Map();
  const checkIns = new Map();
  const reviews = new Map();

  function userSet(map, userId) {
    const current = map.get(userId) ?? new Set();
    map.set(userId, current);
    return current;
  }

  function userMap(map, userId) {
    const current = map.get(userId) ?? new Map();
    map.set(userId, current);
    return current;
  }

  function reviewKey(userId, placeId) {
    return `${userId}\u0000${placeId}`;
  }

  return {
    async addWantToGo(userId, placeId) {
      userSet(wantToGo, userId).add(placeId);
    },
    async removeWantToGo(userId, placeId) {
      wantToGo.get(userId)?.delete(placeId);
    },
    async checkIn(userId, placeId) {
      const checkedInAt = new Date(now()).toISOString();
      userMap(checkIns, userId).set(placeId, checkedInAt);
      return checkedInAt;
    },
    async createReview(userId, placeId, review) {
      const key = reviewKey(userId, placeId);
      if (reviews.has(key)) return null;
      const created = {
        ...review,
        createdAt: new Date(now()).toISOString(),
        updatedAt: new Date(now()).toISOString(),
      };
      reviews.set(key, created);
      return created;
    },
    async updateReview(userId, placeId, review) {
      const key = reviewKey(userId, placeId);
      if (!reviews.has(key)) return null;
      const updated = {
        ...reviews.get(key),
        ...review,
        updatedAt: new Date(now()).toISOString(),
      };
      reviews.set(key, updated);
      return updated;
    },
    async getStatus(userId, placeId) {
      return {
        wantToGo: wantToGo.get(userId)?.has(placeId) ?? false,
        checkedInAt: checkIns.get(userId)?.get(placeId) ?? null,
        review: reviews.get(reviewKey(userId, placeId)) ?? null,
      };
    },
    async listMine(userId) {
      return {
        wantToGo: [...(wantToGo.get(userId) ?? [])],
        checkIns: [...(checkIns.get(userId) ?? [])].map(
          ([placeId, checkedInAt]) => ({ placeId, checkedInAt }),
        ),
        reviews: [...reviews.entries()]
          .filter(([key]) => key.startsWith(`${userId}\u0000`))
          .map(([key, review]) => ({
            placeId: key.slice(userId.length + 1),
            ...review,
          })),
      };
    },
  };
}
