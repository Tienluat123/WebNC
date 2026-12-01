/** @returns {import('../../contracts/types.ts').Dataset} */
export function createMockDataset() {
  // Entirely synthetic. This is not the published class data or an eval run.
  const places = Array.from({ length: 12 }, (_, index) => ({
    id: `mock-place-${index + 1}`,
    name: `Synthetic place ${index + 1}`,
    type: index % 3 === 0 ? 'cafe' : index % 3 === 1 ? 'museum' : 'park',
    district: index < 6 ? 'district-1' : 'district-3',
    city: /** @type {const} */ ('ho-chi-minh-city'),
    priceLevel: (index % 4) + 1,
    indoor: index % 3 !== 2,
    ticketPriceVnd: index % 3 === 1 ? 20000 : 0,
    checked: /** @type {const} */ (true),
    openingHours: Array.from({ length: 7 }, (_, day) => ({
      weekday: day + 1,
      // Sunday closure; the midday break is present on every open day.
      intervals:
        index === 1 && day === 6
          ? []
          : [
              { startMinute: 480, endMinute: 720 },
              { startMinute: 840, endMinute: 1200 },
            ],
    })),
    // These are optional refreshments. Admission is ticketPriceVnd separately.
    menu: [1, 2, 3].map((item) => ({
      id: `mock-place-${index + 1}-item-${item}`,
      name: `Synthetic menu item ${item}`,
      priceVnd: item * 10000,
      checked: /** @type {const} */ (true),
    })),
  }));
  const points = ['mock-start', ...places.map(({ id }) => id)];
  const dates = Array.from(
    { length: 7 },
    (_, i) => `2026-12-${String(i + 1).padStart(2, '0')}`,
  );
  return {
    version: 'synthetic-pa3-v1',
    synthetic: true,
    timezone: 'Asia/Ho_Chi_Minh',
    places,
    travelTimes: points.flatMap((fromPlaceId, from) =>
      points.map((toPlaceId, to) => ({
        fromPlaceId,
        toPlaceId,
        minutes: from === to ? 0 : 10 + ((from * 3 + to * 7) % 16),
      })),
    ),
    weather: {
      forecastIssuedAt: '2026-12-01T00:00:00+07:00',
      hourly: dates.flatMap((date) =>
        Array.from({ length: 24 }, (_, hour) => ({
          date,
          hour,
          rainProbabilityPercent:
            date === '2026-12-02' && hour === 15 ? 80 : 10,
        })),
      ),
      publicHolidays: [],
    },
    groups: [
      {
        id: 'synthetic-group-1',
        totalBudgetVnd: 300000,
        members: [50000, 70000, 90000, 100000].map((capVnd, i) => ({
          userId: `synthetic-user-${i + 1}`,
          memberRef: `member-${i + 1}`,
          capVnd,
          interests: i % 2 === 0 ? ['cafe', 'museum'] : ['park'],
          visitedPlaceIds: i === 3 ? ['mock-place-12'] : [],
        })),
      },
    ],
  };
}

// Backend test context only; not an authenticated session or login mechanism.
export const mockSession = Object.freeze({
  userId: 'synthetic-user-1',
  groupId: 'synthetic-group-1',
});

/** @returns {import('../../contracts/types.ts').Plan} */
export function createMockPlan() {
  return {
    days: [
      {
        date: '2026-12-01',
        startPlaceId: 'mock-start',
        startMinute: 480,
        endMinute: 1080,
        stops: [
          {
            placeId: 'mock-place-1',
            startMinute: 510,
            endMinute: 570,
            items: [1, 2, 3, 4].map((i) => ({
              itemId: 'mock-place-1-item-1',
              memberRef: `member-${i}`,
              quantity: 1,
            })),
          },
        ],
      },
    ],
  };
}
