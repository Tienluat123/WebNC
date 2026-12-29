import type { Plan } from '../../../api/plans';

type Item = Plan['days'][number]['stops'][number]['items'][number];

export type ItemGroup = {
  itemId: string;
  quantity: number;
  members: { memberRef: string; quantity: number }[];
};

/** Join equal menu items of one stop and keep how many each member has. */
export function groupItems(items: Item[]): ItemGroup[] {
  const groups = new Map<string, ItemGroup>();
  for (const { itemId, memberRef, quantity } of items) {
    let group = groups.get(itemId);
    if (!group) {
      group = { itemId, quantity: 0, members: [] };
      groups.set(itemId, group);
    }
    group.quantity += quantity;
    const member = group.members.find((entry) => entry.memberRef === memberRef);
    if (member) member.quantity += quantity;
    else group.members.push({ memberRef, quantity });
  }
  return [...groups.values()];
}
