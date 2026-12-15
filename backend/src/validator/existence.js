import { ValidatorDependencyError } from './errors.js';

const safeMoney = (value) => Number.isSafeInteger(value) && value >= 0;

/**
 * @param {import('../contracts/types.ts').Group} group
 * @param {import('../contracts/types.ts').SessionContext} session
 */
function checkedGroup(group, session) {
  if (
    !group ||
    group.id !== session.groupId ||
    !safeMoney(group.totalBudgetVnd) ||
    !Array.isArray(group.members) ||
    !group.members.length ||
    !group.members.some((member) => member?.userId === session.userId) ||
    group.members.some(
      (member) =>
        typeof member?.userId !== 'string' ||
        typeof member.memberRef !== 'string' ||
        !/^[A-Za-z0-9_-]{1,64}$/.test(member.memberRef) ||
        !safeMoney(member.capVnd),
    ) ||
    new Set(group.members.map((member) => member.memberRef)).size !==
      group.members.length ||
    new Set(group.members.map((member) => member.userId)).size !==
      group.members.length
  )
    throw new ValidatorDependencyError('group');
  return group;
}

/** @param {import('../contracts/types.ts').Place} place @param {string} id */
function usablePlace(place, id) {
  return (
    place?.id === id &&
    place.checked === true &&
    place.city === 'ho-chi-minh-city' &&
    typeof place.indoor === 'boolean' &&
    safeMoney(place.ticketPriceVnd) &&
    Array.isArray(place.menu) &&
    place.menu.length >= 1 &&
    place.menu.length <= 8 &&
    place.menu.every(
      (item) =>
        item?.checked === true &&
        typeof item.id === 'string' &&
        safeMoney(item.priceVnd),
    ) &&
    new Set(place.menu.map((item) => item.id)).size === place.menu.length
  );
}

/** @param {import('../contracts/types.ts').DataReader} reader
 * @param {import('../contracts/types.ts').SessionContext} session */
export async function readGroup(reader, session) {
  try {
    return checkedGroup(
      structuredClone(await reader.getGroup(session)),
      session,
    );
  } catch (error) {
    if (error?.code === 'GROUP_ACCESS_DENIED') throw error;
    throw new ValidatorDependencyError('group');
  }
}

/** @param {import('../contracts/types.ts').DataReader} reader @param {string} id */
export async function readPlace(reader, id) {
  try {
    const place = structuredClone(await reader.getPlace(id));
    return usablePlace(place, id) ? place : null;
  } catch (error) {
    if (error?.code !== 'PLACE_NOT_FOUND')
      throw new ValidatorDependencyError('places');
    return null;
  }
}

/** @param {import('../contracts/types.ts').Plan['days'][number]['stops'][number]} stop
 * @param {import('../contracts/types.ts').Place | null} place
 * @param {Set<string>} memberRefs @param {string} label
 * @returns {import('../contracts/types.ts').ValidationResult['violations']} */
export function checkExistence(stop, place, memberRefs, label) {
  /** @type {import('../contracts/types.ts').ValidationResult['violations']} */
  const violations = [];
  if (!place)
    violations.push({
      rule: 'existence',
      detail: `${label}: a complete, checked place is required.`,
    });
  else {
    for (const item of stop.items) {
      if (!place.menu.some((menuItem) => menuItem.id === item.itemId))
        violations.push({
          rule: 'existence',
          detail: `${label}: an item does not belong to this place.`,
        });
    }
  }
  for (const item of stop.items) {
    if (!memberRefs.has(item.memberRef))
      violations.push({
        rule: 'existence',
        detail: `${label}: an allocation refers to a non-member.`,
      });
  }
  // Everyone goes to every stop, and spending is only the items chosen, so a
  // member with no item would hide their spending (the class eval's NO_ITEM).
  // A free item such as a 0 VND entry counts.
  const chose = new Set(stop.items.map((item) => item.memberRef));
  for (const memberRef of memberRefs)
    if (!chose.has(memberRef))
      violations.push({
        rule: 'existence',
        detail: `${label}: ${memberRef} must choose at least one item, a free entry included.`,
      });
  return violations;
}
