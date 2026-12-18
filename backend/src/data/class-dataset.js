import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createDataReader } from './reader.js';

export const CLASS_DATA_DIR = join(
  dirname(fileURLToPath(import.meta.url)),
  '../../data/class',
);

// Map Vietnamese district names to slug format required by the internal schema.
const DISTRICT_SLUG = {
  'Quận 1': 'quan-1',
  'Quận 3': 'quan-3',
  'Quận 4': 'quan-4',
  'Quận 5': 'quan-5',
  'Quận 6': 'quan-6',
  'Quận 7': 'quan-7',
  'Quận 8': 'quan-8',
  'Quận 10': 'quan-10',
  'Quận 11': 'quan-11',
  'Bình Thạnh': 'binh-thanh',
  'Bình Tân': 'binh-tan',
  'Cần Giờ': 'can-gio',
  'Củ Chi': 'cu-chi',
  'Gò Vấp': 'go-vap',
  'Phú Nhuận': 'phu-nhuan',
  'Thủ Đức': 'thu-duc',
  'Thủ Đức (Quận 2)': 'thu-duc-quan-2',
  'Thủ Đức (Quận 9)': 'thu-duc-quan-9',
  'Tân Bình': 'tan-binh',
  'Tân Phú': 'tan-phu',
};

const DAY_KEYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];

function timeToMinutes(hhmm) {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

function adaptOpeningHours(classHours) {
  return DAY_KEYS.map((day, i) => ({
    weekday: i + 1,
    intervals: (classHours[day] ?? []).map(([start, end]) => ({
      startMinute: timeToMinutes(start),
      // Keep after-midnight closing times on their opening weekday.
      endMinute: timeToMinutes(end),
    })),
  }));
}

/**
 * Load the three class-data JSON files from dataDir and return a DataReader
 * backed by the real 150-place dataset.
 *
 * Supplied weather/groups support CLI evaluation. Otherwise weather is synthetic
 * (30 days, 10% rain) and groups start empty; runtime groups use the Groups API.
 *
 * @param {string} dataDir  Absolute path to the folder containing
 *   places.json, menu_items.json and travel_time_matrix.json.
 * @param {{ groups?: import('../contracts/types.ts').Group[], weather?: import('../contracts/types.ts').Weather }} [options]
 * @returns {import('../contracts/types.ts').DataReader}
 */
export function createClassDataReader(dataDir, options = {}) {
  const rawPlaces = JSON.parse(
    readFileSync(join(dataDir, 'places.json'), 'utf8'),
  );
  const rawMenu = JSON.parse(
    readFileSync(join(dataDir, 'menu_items.json'), 'utf8'),
  );
  const travelMatrix = JSON.parse(
    readFileSync(join(dataDir, 'travel_time_matrix.json'), 'utf8'),
  );

  // Index menu items by place_id.
  /** @type {Map<string, import('../contracts/types.ts').MenuItem[]>} */
  const menuByPlace = new Map();
  for (const item of rawMenu) {
    if (!menuByPlace.has(item.place_id)) menuByPlace.set(item.place_id, []);
    menuByPlace.get(item.place_id).push({
      id: item.item_id,
      name: item.name,
      priceVnd: item.price_vnd,
      kind: item.kind,
      checked: /** @type {const} */ (true),
    });
  }

  // Map to internal Place format; drop places that have no menu items at all.
  const places = rawPlaces
    .filter((p) => (menuByPlace.get(p.id) ?? []).length >= 1)
    .map((p) => ({
      id: p.id,
      name: p.name,
      location: {
        latitude: p.lat,
        longitude: p.lon,
        precision: p.coord_precision,
      },
      address: p.address,
      typicalDurationMinutes: p.typical_duration_min,
      type: p.category.replace(/_/g, '-'),
      district:
        DISTRICT_SLUG[p.district] ??
        p.district.toLowerCase().replace(/\s+/g, '-'),
      city: /** @type {const} */ ('ho-chi-minh-city'),
      priceLevel: p.price_level,
      indoor: p.indoor_outdoor === 'indoor',
      ticketPriceVnd: p.ticket_price_vnd,
      checked: /** @type {const} */ (true),
      openingHours: adaptOpeningHours(p.opening_hours),
      menu: menuByPlace.get(p.id) ?? [],
    }));
  const descriptions = new Map(
    rawPlaces
      .filter(
        (place) =>
          typeof place.description === 'string' && place.description.length > 0,
      )
      .map((place) => [place.id, place.description]),
  );

  // Unroll the 150×150 travel-time matrix into flat pairs.
  const { place_ids, minutes } = travelMatrix;
  const travelTimes = [];
  for (let i = 0; i < place_ids.length; i++) {
    for (let j = 0; j < place_ids.length; j++) {
      travelTimes.push({
        fromPlaceId: place_ids[i],
        toPlaceId: place_ids[j],
        minutes: minutes[i][j],
      });
    }
  }

  // Synthetic weather: 30 days from today (Asia/Ho_Chi_Minh), 10 % rain.
  const todayVN = new Date().toLocaleDateString('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh',
  });
  const dates = Array.from({ length: 30 }, (_, i) => {
    const d = new Date(`${todayVN}T00:00:00+07:00`);
    d.setDate(d.getDate() + i);
    return d.toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' });
  });

  const dataset = {
    version: 'class-data-2026-11-24',
    synthetic: false,
    timezone: /** @type {const} */ ('Asia/Ho_Chi_Minh'),
    places,
    travelTimes,
    weather: options.weather ?? {
      forecastIssuedAt: new Date().toISOString(),
      hourly: dates.flatMap((date) =>
        Array.from({ length: 24 }, (_, hour) => ({
          date,
          hour,
          rainProbabilityPercent: 10,
        })),
      ),
      publicHolidays: [],
    },
    groups: options.groups ?? [],
  };

  const reader = createDataReader(dataset);
  reader.getPlaceDescription = async (placeId) =>
    descriptions.get(placeId) ?? null;
  return reader;
}
