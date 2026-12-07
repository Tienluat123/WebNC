import { parseToolResult } from '../contracts/validate.js';

export class CostDataError extends Error {
  /** @param {string} code @param {string} message */
  constructor(code, message) {
    super(message);
    this.name = 'CostDataError';
    this.code = code;
  }
}

/**
 * Calculate a plan using checked backend data. The model never supplies a
 * total; ticket and menu prices are read from the selected places.
 *
 * @param {{ getGroup(session: object): Promise<object>, getPlace(placeId: string): Promise<object> }} reader
 * @param {{ userId: string, groupId: string }} session
 * @param {import('../contracts/types.ts').Plan} plan
 * @returns {Promise<import('../contracts/types.ts').Cost>}
 */
export async function calculatePlanCost(reader, session, plan) {
  const group = await reader.getGroup(session);
  const members = new Map(
    group.members.map((member) => [member.memberRef, member]),
  );
  const perMember = new Map(
    group.members.map((member) => [member.memberRef, 0]),
  );

  for (const day of plan.days) {
    for (const stop of day.stops) {
      const place = await reader.getPlace(stop.placeId);
      const itemById = new Map(place.menu.map((item) => [item.id, item]));
      const participants = new Set();
      const explicitTickets = new Set();

      for (const allocation of stop.items) {
        const member = members.get(allocation.memberRef);
        if (!member) {
          const error = new CostDataError(
            'MEMBER_NOT_IN_SESSION',
            'The plan contains a member outside the current group.',
          );
          throw error;
        }
        const item = itemById.get(allocation.itemId);
        if (!item) {
          const error = new CostDataError(
            'ITEM_NOT_FOUND',
            'The plan contains an item unavailable at the selected place.',
          );
          throw error;
        }
        participants.add(member.memberRef);
        if (item.kind === 'ticket') explicitTickets.add(member.memberRef);
        perMember.set(
          member.memberRef,
          perMember.get(member.memberRef) + item.priceVnd * allocation.quantity,
        );
      }

      for (const memberRef of participants) {
        if (explicitTickets.has(memberRef)) continue;
        perMember.set(
          memberRef,
          perMember.get(memberRef) + place.ticketPriceVnd,
        );
      }
    }
  }

  return parseToolResult('compute_cost', {
    currency: 'VND',
    totalVnd: [...perMember.values()].reduce(
      (total, amount) => total + amount,
      0,
    ),
    perMember: [...perMember].map(([memberRef, amountVnd]) => ({
      memberRef,
      amountVnd,
    })),
  });
}
