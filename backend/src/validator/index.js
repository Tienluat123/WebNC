/** @param {string} date */
function isoWeekday(date) {
  const value = new Date(`${date}T00:00:00Z`).getUTCDay();
  return value === 0 ? 7 : value;
}

/** @param {import('../contracts/types.ts').Place} place @param {string} date @param {number} start @param {number} end */
function isOpenForStop(place, date, start, end) {
  const day = place.openingHours.find(
    ({ weekday }) => weekday === isoWeekday(date),
  );
  return Boolean(
    day?.intervals.some(
      ({ startMinute, endMinute }) => startMinute <= start && end <= endMinute,
    ),
  );
}

/**
 * Validate all five PA3 business rules against checked backend data.
 * @param {import('../contracts/types.ts').DataReader} reader
 * @param {import('../contracts/types.ts').SessionContext} session
 * @param {import('../contracts/types.ts').Plan} plan
 * @returns {Promise<import('../contracts/types.ts').ValidationResult>}
 */
export async function validatePlan(reader, session, plan) {
  /** @type {import('../contracts/types.ts').ValidationResult['violations']} */
  const violations = [];
  const places = new Map(
    (await reader.listPlaces()).map((place) => [place.id, place]),
  );
  const group = await reader.getGroup(session);
  const members = new Map(
    group.members.map((member) => [member.memberRef, member]),
  );
  const amounts = new Map(group.members.map((member) => [member.memberRef, 0]));
  const checkedStops = [];

  for (const day of plan.days) {
    let previousPlaceId = day.startPlaceId;
    let previousEnd = day.startMinute;
    for (const stop of day.stops) {
      const place = places.get(stop.placeId);
      if (!place) {
        violations.push({
          rule: 'existence',
          detail: 'A selected place does not exist in the checked data.',
        });
        continue;
      }

      checkedStops.push({ day, stop, place });
      if (stop.startMinute >= stop.endMinute) {
        violations.push({
          rule: 'opening-hours',
          detail: 'A stop must have a positive duration within opening hours.',
        });
      } else if (
        !isOpenForStop(place, day.date, stop.startMinute, stop.endMinute)
      ) {
        violations.push({
          rule: 'opening-hours',
          detail: 'A stop is scheduled outside the place opening hours.',
        });
      }

      try {
        const travelMinutes = await reader.getTravelTime(
          previousPlaceId,
          stop.placeId,
        );
        if (previousEnd + travelMinutes > stop.startMinute) {
          violations.push({
            rule: 'travel-gap',
            detail:
              'There is not enough travel time between consecutive stops.',
          });
        }
      } catch (error) {
        if (error?.code === 'TRAVEL_TIME_NOT_FOUND') {
          violations.push({
            rule: 'travel-gap',
            detail: 'Travel time is unavailable for consecutive stops.',
          });
        } else throw error;
      }

      for (const allocation of stop.items) {
        const member = members.get(allocation.memberRef);
        const item = place.menu.find(({ id }) => id === allocation.itemId);
        if (!member || !item) {
          violations.push({
            rule: 'existence',
            detail: 'A plan item or member allocation is not available.',
          });
          continue;
        }
        amounts.set(
          member.memberRef,
          amounts.get(member.memberRef) + item.priceVnd * allocation.quantity,
        );
      }

      for (const memberRef of new Set(
        stop.items
          .filter(({ memberRef }) => members.has(memberRef))
          .map(({ memberRef }) => memberRef),
      )) {
        amounts.set(memberRef, amounts.get(memberRef) + place.ticketPriceVnd);
      }

      previousPlaceId = stop.placeId;
      previousEnd = stop.endMinute;
    }
  }

  for (const { day, stop, place } of checkedStops) {
    let weather;
    try {
      weather = await reader.getWeather(day.date);
    } catch (error) {
      if (error?.code === 'WEATHER_NOT_FOUND') {
        if (!place.indoor) {
          violations.push({
            rule: 'rain',
            detail: 'Forecast data is unavailable for an outdoor stop.',
          });
        }
        continue;
      }
      throw error;
    }
    if (
      !place.indoor &&
      weather.hourly.some(
        ({ hour, rainProbabilityPercent }) =>
          hour >= Math.floor(stop.startMinute / 60) &&
          hour <= Math.floor((stop.endMinute - 1) / 60) &&
          rainProbabilityPercent > 60,
      )
    ) {
      violations.push({
        rule: 'rain',
        detail: 'Outdoor stop exceeds the rain threshold.',
      });
    }
  }

  const total = [...amounts.values()].reduce((sum, amount) => sum + amount, 0);
  const lowestCap = Math.min(...group.members.map(({ capVnd }) => capVnd));
  for (const member of group.members) {
    if (amounts.get(member.memberRef) > lowestCap) {
      violations.push({
        rule: 'budget',
        detail: 'A member exceeds the lowest applicable group spending cap.',
      });
    }
  }
  if (total > group.totalBudgetVnd) {
    violations.push({
      rule: 'budget',
      detail: 'The plan exceeds the group spending total.',
    });
  }

  return { valid: violations.length === 0, violations };
}
