import { parseToolResult } from '../contracts/validate.js';
import { ValidatorDependencyError } from './errors.js';

/** @typedef {(plan: import('../contracts/types.ts').Plan, session: import('../contracts/types.ts').SessionContext) => import('../contracts/types.ts').Cost | Promise<import('../contracts/types.ts').Cost>} ComputeCost */

/** Prices/quantities/admission are calculated by Ninh's backend cost function.
 * This rule checks its output and compares it with the current spending caps.
 * @param {import('../contracts/types.ts').Plan} plan
 * @param {import('../contracts/types.ts').SessionContext} session
 * @param {import('../contracts/types.ts').Group} group
 * @param {ComputeCost} computeCost
 * @returns {Promise<import('../contracts/types.ts').ValidationResult['violations']>} */
export async function checkBudget(plan, session, group, computeCost) {
  let cost;
  try {
    cost = parseToolResult(
      'compute_cost',
      await computeCost(structuredClone(plan), structuredClone(session)),
    );
  } catch {
    throw new ValidatorDependencyError('cost');
  }
  const memberRefs = new Set(group.members.map((member) => member.memberRef));
  const amounts = new Map(
    cost.perMember.map((member) => [member.memberRef, member.amountVnd]),
  );
  const sum = cost.perMember.reduce(
    (total, member) => total + BigInt(member.amountVnd),
    0n,
  );
  if (
    amounts.size !== cost.perMember.length ||
    amounts.size !== memberRefs.size ||
    [...memberRefs].some((ref) => !amounts.has(ref)) ||
    sum !== BigInt(cost.totalVnd)
  )
    throw new ValidatorDependencyError('cost');
  /** @type {import('../contracts/types.ts').ValidationResult['violations']} */
  const violations = [];
  const lowestCap = Math.min(...group.members.map((member) => member.capVnd));
  if (cost.perMember.some((member) => member.amountVnd > lowestCap))
    violations.push({
      rule: 'budget',
      detail: 'A member amount exceeds the lowest personal cap in the group.',
    });
  if (cost.totalVnd > group.totalBudgetVnd)
    violations.push({
      rule: 'budget',
      detail: 'The computed group amount exceeds the total budget.',
    });
  return violations;
}
