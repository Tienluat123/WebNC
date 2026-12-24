import { createPlanValidator } from '../validator/index.js';
import { Problem } from '../places.js';
import { withForecastSnapshot } from '../data/weather.js';
import { readPlace } from '../validator/existence.js';
import { validationMetrics } from '../observability/metrics.js';

/** An invented place can never be selected, so name the existence rule instead
 * of reporting only a selection conflict.
 * @param {import('../contracts/types.ts').Plan} plan
 * @param {import('./types.ts').DraftRecord} draft
 * @param {import('../contracts/types.ts').DataReader} dataReader */
export async function checkPlacesExist(plan, draft, dataReader) {
  const errors = [];
  for (const [dayIndex, day] of plan.days.entries())
    for (const [stopIndex, stop] of day.stops.entries())
      if (
        !draft.selectedPlaceIds.includes(stop.placeId) &&
        !(await readPlace(dataReader, stop.placeId))
      )
        errors.push({
          rule: 'existence',
          detail: `Day ${dayIndex + 1}, stop ${stopIndex + 1}: the place does not exist in the checked data.`,
        });
  if (errors.length)
    throw new Problem(
      422,
      'plan-invalid',
      'Invalid plan',
      'The plan violates backend rules.',
      errors,
    );
}

/** @param {import('../contracts/types.ts').Plan} plan @param {import('./types.ts').DraftRecord} draft */
export function checkSelection(plan, draft) {
  const stops = new Set(
    plan.days.flatMap((day) => day.stops.map((stop) => stop.placeId)),
  );
  if (
    [...stops].some((id) => !draft.selectedPlaceIds.includes(id)) ||
    draft.pinnedPlaceIds.some((id) => !stops.has(id))
  )
    throw new Problem(
      409,
      'conflict',
      'Conflict',
      'The schedule must use selected candidates and include every pinned place.',
    );
}

/** Capture the exact cost checked by the budget rule; do not calculate it twice.
 * @param {import('../contracts/types.ts').Plan} plan
 * @param {import('../contracts/types.ts').SessionContext} session
 * @param {{ dataReader: import('../contracts/types.ts').DataReader,
 * computeCost: import('../validator/budget.js').ComputeCost, now: () => number,
 * observe?: import('../observability/types.ts').Observe, phase?: 'review' | 'save' }} options */
export async function reviewPlan(
  plan,
  session,
  { dataReader, computeCost, now, observe, phase = 'review' },
) {
  const started = observe ? Date.now() : 0;
  /** @type {import('../contracts/types.ts').Cost | null} */
  let cost = null;
  const validate = createPlanValidator({
    dataReader: await withForecastSnapshot(dataReader, plan),
    now,
    computeCost: async (input, context) => {
      cost = structuredClone(await computeCost(input, context));
      return cost;
    },
  });
  const validation = await validate(plan, session);
  observe?.(
    'validator_run',
    validationMetrics(validation, phase, Math.max(0, Date.now() - started)),
  );
  return { plan: structuredClone(plan), cost, validation };
}

/** @param {import('../contracts/types.ts').Cost | null} cost */
export function costFingerprint(cost) {
  if (!cost) return 'null';
  const perMember = cost.perMember
    .slice()
    .sort((a, b) =>
      a.memberRef < b.memberRef ? -1 : a.memberRef > b.memberRef ? 1 : 0,
    )
    .map(({ memberRef, amountVnd }) => ({ memberRef, amountVnd }));
  return JSON.stringify({
    currency: cost.currency,
    totalVnd: cost.totalVnd,
    perMember,
  });
}
