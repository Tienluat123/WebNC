import type { Cost, ValidationResult } from '../../../api/plans';

export interface ReviewState {
  /** Edited since the last check. */
  dirty: boolean;
  reviewed: boolean;
  /** The backend refused the last request; check again first. */
  blocked: boolean;
  ready: boolean;
  busy: boolean;
  cost: Cost | null;
  validation: ValidationResult | null;
}

/** What the save bar shows. The backend validates once more on Save. */
export function saveState(state: ReviewState) {
  const { cost, validation } = state;
  const checked = state.reviewed && !state.dirty;
  const violations = checked ? (validation?.violations.length ?? 0) : 0;
  const passed = !!cost && !!validation?.valid && !state.blocked;
  const amounts =
    checked && cost ? cost.perMember.map((member) => member.amountVnd) : [];
  let status: 'unchecked' | 'violations' | 'recheck' | 'passed' = 'recheck';
  if (!checked) status = 'unchecked';
  else if (violations > 0) status = 'violations';
  else if (passed) status = 'passed';
  return {
    status,
    violations,
    canSave: checked && passed && state.ready && !state.busy,
    highestVnd: amounts.length ? Math.max(...amounts) : null,
    sameForAll: new Set(amounts).size <= 1,
  };
}
