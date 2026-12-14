import { parseToolArgs, parseToolResult } from '../contracts/validate.js';

/** True when the plan keeps the requested days, in order, unchanged.
 * @param {{days: any[]}} plan @param {any[]} days */
export function sameDayFrame(plan, days) {
  return (
    plan.days.length === days.length &&
    plan.days.every((day, index) =>
      ['date', 'startPlaceId', 'startMinute', 'endMinute'].every(
        (key) => day[key] === days[index][key],
      ),
    )
  );
}

/** The day frame (date, starting place, window) belongs to the request, not
 * to the model. Wrap validate_plan so a plan that changes the frame, or drops
 * a pinned place, is invalid however the stops look.
 * @param {Record<string, (args: any) => Promise<any>>} tools
 * @param {{date:string,startPlaceId:string,startMinute:number,endMinute:number}[]} days
 * @param {string[]} [pinnedPlaceIds] */
export function keepDayFrame(tools, days, pinnedPlaceIds = []) {
  const validate = tools.validate_plan;
  tools.validate_plan = async (args) => {
    const { plan } = parseToolArgs('validate_plan', args);
    const stops = new Set(
      plan.days.flatMap((day) => day.stops.map((stop) => stop.placeId)),
    );
    if (
      !sameDayFrame(plan, days) ||
      pinnedPlaceIds.some((placeId) => !stops.has(placeId))
    )
      return parseToolResult('validate_plan', {
        valid: false,
        violations: [
          {
            rule: 'existence',
            detail:
              'Keep the requested day windows and include every pinned place.',
          },
        ],
      });
    return validate(args);
  };
  return tools;
}
