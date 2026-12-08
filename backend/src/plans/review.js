import { createPlanValidator } from '../validator/index.js';
import { Problem } from '../places.js';
import { withForecastSnapshot } from '../data/weather.js';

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
 * computeCost: import('../validator/budget.js').ComputeCost, now: () => number }} options */
export async function reviewPlan(
  plan,
  session,
  { dataReader, computeCost, now },
) {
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
