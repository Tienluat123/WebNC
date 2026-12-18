/**
 * Development/test store for private place activity. User ids are keys only;
 * they are never returned in a place or review view.
 */
export function createInMemoryPlacesStore({ now = Date.now } = {}) {
  const wantToGo = new Map();
  const checkIns = new Map();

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
    async getStatus(userId, placeId) {
      return {
        wantToGo: wantToGo.get(userId)?.has(placeId) ?? false,
        checkedInAt: checkIns.get(userId)?.get(placeId) ?? null,
        review: null,
      };
    },
    async listMine(userId) {
      return {
        wantToGo: [...(wantToGo.get(userId) ?? [])],
        checkIns: [...(checkIns.get(userId) ?? [])].map(
          ([placeId, checkedInAt]) => ({ placeId, checkedInAt }),
        ),
        reviews: [],
      };
    },
  };
}
