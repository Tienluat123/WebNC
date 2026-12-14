import { ValidatorDependencyError } from './errors.js';
import { DAY_MS, dateNumber, localDateNumber } from './time.js';

/** @param {{
 * dataReader: import('../contracts/types.ts').DataReader,
 * forecasts: Map<string, import('../contracts/types.ts').Weather | null>,
 * stop: import('../contracts/types.ts').Plan['days'][number]['stops'][number],
 * place: import('../contracts/types.ts').Place | null,
 * date: string, time: number, label: string
 * }} options
 * @returns {Promise<import('../contracts/types.ts').ValidationResult['violations']>} */
export async function checkRain({
  dataReader,
  forecasts,
  stop,
  place,
  date,
  time,
  label,
}) {
  if (!place || place.indoor || stop.startMinute >= stop.endMinute) return [];
  const dayTime = dateNumber(date);
  const today = localDateNumber(time);
  // Conservative implementation choice: require verifiable forecast coverage.
  // The brief specifies >60% rain within seven days, not behavior beyond them.
  if (dayTime < today)
    return [
      {
        rule: 'rain',
        detail: `${label}: the date has already passed for this outdoor stop.`,
      },
    ];
  if (dayTime >= today + 7 * DAY_MS)
    return [
      {
        rule: 'rain',
        detail: `${label}: outdoor stops require a date within the next seven calendar days.`,
      },
    ];
  if (!forecasts.has(date)) {
    try {
      forecasts.set(date, structuredClone(await dataReader.getWeather(date)));
    } catch (error) {
      if (error?.code !== 'WEATHER_NOT_FOUND')
        throw new ValidatorDependencyError('weather');
      forecasts.set(date, null);
    }
  }
  const forecast = forecasts.get(date);
  const issuedAt = Date.parse(forecast?.forecastIssuedAt);
  const issuedDate = Number.isFinite(issuedAt)
    ? localDateNumber(issuedAt)
    : NaN;
  if (
    !forecast ||
    !Number.isFinite(issuedAt) ||
    issuedAt > time ||
    dayTime < issuedDate ||
    dayTime >= issuedDate + 7 * DAY_MS ||
    !Array.isArray(forecast.hourly)
  )
    return [
      {
        rule: 'rain',
        detail: `${label}: a usable forecast is required for an outdoor stop.`,
      },
    ];
  const firstHour = Math.floor(stop.startMinute / 60);
  const lastHour = Math.ceil(stop.endMinute / 60) - 1;
  for (let hour = firstHour; hour <= lastHour; hour++) {
    const matches = forecast.hourly.filter(
      (entry) => entry.date === date && entry.hour === hour,
    );
    const probability = matches[0]?.rainProbabilityPercent;
    if (
      matches.length !== 1 ||
      !Number.isInteger(probability) ||
      probability < 0 ||
      probability > 100
    )
      return [
        {
          rule: 'rain',
          detail: `${label}: forecast coverage is missing or invalid during the stop.`,
        },
      ];
    if (probability > 60)
      return [
        {
          rule: 'rain',
          detail: `${label}: outdoor rain probability exceeds 60 percent during the stop.`,
        },
      ];
  }
  return [];
}
