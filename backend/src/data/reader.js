import {
  parseDataset,
  parseSession,
  parseToolArgs,
  parseToolResult,
} from '../contracts/validate.js';
import { holidaysForDate } from './holidays.js';

export class DataReaderError extends Error {
  /** @param {string} code */
  constructor(code) {
    super('The requested development data is unavailable.');
    this.code = code;
  }
}

/** @template T @param {T[]} values @param {(value: T) => string} key */
function uniqueIndex(values, key) {
  const index = new Map(values.map((value) => [key(value), value]));
  if (index.size !== values.length) throw new DataReaderError('DUPLICATE_DATA');
  return index;
}

/**
 * An adapter must first normalize class data into the internal Dataset format.
 * No database, model, authentication or business-rule validation is implemented here.
 * @param {unknown} input
 * @returns {import('../contracts/types.ts').DataReader}
 */
export function createDataReader(input) {
  const data = parseDataset(structuredClone(input));
  const places = uniqueIndex(data.places, (place) => place.id);
  const groups = uniqueIndex(data.groups, (group) => group.id);
  for (const place of data.places) uniqueIndex(place.menu, (item) => item.id);
  for (const group of data.groups) {
    uniqueIndex(group.members, (member) => member.userId);
    uniqueIndex(group.members, (member) => member.memberRef);
  }
  const travel = uniqueIndex(
    data.travelTimes,
    (pair) => `${pair.fromPlaceId}:${pair.toPlaceId}`,
  );
  uniqueIndex(data.weather.hourly, (hour) => `${hour.date}:${hour.hour}`);

  /** @param {import('../contracts/types.ts').SessionContext} context */
  function groupFor(context) {
    const session = parseSession(context);
    const group = groups.get(session.groupId);
    if (
      !group ||
      !group.members.some(({ userId }) => userId === session.userId)
    ) {
      throw new DataReaderError('GROUP_ACCESS_DENIED');
    }
    return group;
  }

  return {
    info: Object.freeze({
      version: data.version,
      synthetic: data.synthetic,
      timezone: data.timezone,
    }),
    async listPlaces() {
      return structuredClone(data.places);
    },
    async getPlace(placeId) {
      parseToolArgs('get_menu', { placeId });
      const place = places.get(placeId);
      if (!place) throw new DataReaderError('PLACE_NOT_FOUND');
      return structuredClone(place);
    },
    async getTravelTime(fromPlaceId, toPlaceId) {
      parseToolArgs('get_travel_time', { fromPlaceId, toPlaceId });
      const pair = travel.get(`${fromPlaceId}:${toPlaceId}`);
      if (!pair) throw new DataReaderError('TRAVEL_TIME_NOT_FOUND');
      return pair.minutes;
    },
    async getWeather(date) {
      parseToolArgs('get_weather', { date });
      const hourly = data.weather.hourly.filter((hour) => hour.date === date);
      if (!hourly.length) throw new DataReaderError('WEATHER_NOT_FOUND');
      return structuredClone({
        forecastIssuedAt: data.weather.forecastIssuedAt,
        hourly,
        publicHolidays: holidaysForDate(date, data.weather.publicHolidays),
      });
    },
    async getGroup(session) {
      return structuredClone(groupFor(session));
    },
    async getProfile(session) {
      const members = groupFor(session).members.map(
        ({ memberRef, interests, visitedPlaceIds }) => ({
          memberRef,
          interests: [...interests],
          visitedPlaceIds: [...visitedPlaceIds],
        }),
      );
      return parseToolResult('get_profile', { members });
    },
  };
}
