import { createContext, useContext } from 'react';
import type { GroupBudget } from '../../api/plans';

export const BudgetContext = createContext<GroupBudget | undefined>(undefined);
export const useBudget = () => useContext(BudgetContext);

export function memberLabel(
  memberRef: string,
  memberRefs: string[],
  selfMemberRef?: string,
) {
  const index = memberRefs.indexOf(memberRef);
  const name = index < 0 ? 'Thành viên' : `Thành viên ${index + 1}`;
  return memberRef === selfMemberRef ? `${name} (bạn)` : name;
}
