import Ajv from 'ajv';
import { parseToolArgs, parseToolResult } from '../contracts/validate.js';
import { DataReaderError } from './reader.js';
import { holidaysForDate } from './holidays.js';

const endpoint =
  'https://api.open-meteo.com/v1/forecast?latitude=10.7769&longitude=106.7009&hourly=precipitation_probability&forecast_days=7&timezone=Asia%2FHo_Chi_Minh';
const validate = new Ajv().compile({
  type: 'object',
  required: ['hourly'],
  properties: {
    hourly: {
      type: 'object',
      required: ['time', 'precipitation_probability'],
      properties: {
        time: {
          type: 'array',
          minItems: 24,
          items: {
            type: 'string',
            pattern: '^\\d{4}-\\d{2}-\\d{2}T\\d{2}:00$',
          },
        },
        precipitation_probability: {
          type: 'array',
          items: { type: 'integer', minimum: 0, maximum: 100 },
        },
      },
    },
  },
});

/** Fetch a city-wide forecast. The timestamp records retrieval, not a claimed
 * provider model-run time. Missing/invalid data never becomes dry weather.
 * @param {{fetchImpl?: typeof fetch, now?:()=>number}} [options]
 * @returns {Promise<import('../contracts/types.ts').Weather>} */
export async function fetchWeatherSnapshot({
  fetchImpl = fetch,
  now = Date.now,
} = {}) {
  let value;
  try {
    const response = await fetchImpl(endpoint, {
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) throw Error('Forecast unavailable');
    value = await response.json();
  } catch {
    throw new DataReaderError('WEATHER_NOT_FOUND');
  }
  if (
    !validate(value) ||
    value.hourly.time.length !== value.hourly.precipitation_probability.length
  )
    throw new DataReaderError('WEATHER_NOT_FOUND');
  const snapshot = {
    forecastIssuedAt: new Date(now()).toISOString(),
    hourly: value.hourly.time.map((time, index) => ({
      date: time.slice(0, 10),
      hour: Number(time.slice(11, 13)),
      rainProbabilityPercent: value.hourly.precipitation_probability[index],
    })),
    publicHolidays: [],
  };
  if (
    new Set(snapshot.hourly.map((hour) => `${hour.date}:${hour.hour}`)).size !==
    snapshot.hourly.length
  )
    throw new DataReaderError('WEATHER_NOT_FOUND');
  // get_weather's schema also validates the downloaded snapshot.
  return parseToolResult('get_weather', snapshot);
}

/** Lazy shared cache; injected readers and CLI weather files stay offline.
 * @param {import('../contracts/types.ts').DataReader} reader
 * @param {{fetchImpl?:typeof fetch,now?:()=>number}} [options]
 * @returns {import('../contracts/types.ts').DataReader} */
export function withLiveWeather(
  reader,
  { fetchImpl = fetch, now = Date.now } = {},
) {
  let cached;
  let pending;
  return {
    ...reader,
    async getWeather(date) {
      parseToolArgs('get_weather', { date });
      const today = new Date(now()).toLocaleDateString('en-CA', {
        timeZone: 'Asia/Ho_Chi_Minh',
      });
      const days =
        (Date.parse(`${date}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) /
        86400000;
      if (days < 0 || days >= 7) throw new DataReaderError('WEATHER_NOT_FOUND');
      if (!cached || now() - Date.parse(cached.forecastIssuedAt) >= 600000) {
        if (!pending)
          pending = fetchWeatherSnapshot({ fetchImpl, now })
            .then((value) => {
              cached = value;
              return value;
            })
            .finally(() => {
              pending = null;
            });
        await pending;
      }
      const hourly = cached.hourly.filter((hour) => hour.date === date);
      if (hourly.length !== 24) throw new DataReaderError('WEATHER_NOT_FOUND');
      return structuredClone({
        ...cached,
        hourly,
        publicHolidays: holidaysForDate(date, cached.publicHolidays),
      });
    },
  };
}

/** Capture forecasts before the validator takes its reference clock. This
 * preserves its existing no-future-forecast rule when a live fetch is needed.
 * @param {import('../contracts/types.ts').DataReader} reader
 * @param {import('../contracts/types.ts').Plan} plan
 * @returns {Promise<import('../contracts/types.ts').DataReader>} */
export async function withForecastSnapshot(reader, plan) {
  const forecasts = new Map();
  for (const day of plan.days) {
    if (forecasts.has(day.date)) continue;
    for (const stop of day.stops) {
      let place;
      try {
        place = await reader.getPlace(stop.placeId);
      } catch {
        continue;
      }
      if (place.indoor) continue;
      try {
        forecasts.set(day.date, { value: await reader.getWeather(day.date) });
      } catch (error) {
        forecasts.set(day.date, { error });
      }
      break;
    }
  }
  return {
    ...reader,
    async getWeather(date) {
      const snapshot = forecasts.get(date);
      if (!snapshot) return reader.getWeather(date);
      if (snapshot.error) throw snapshot.error;
      return structuredClone(snapshot.value);
    },
  };
}
