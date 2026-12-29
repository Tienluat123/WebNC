export type StepKind = 'model' | 'tool' | 'validator' | 'repair' | 'other';
type Step = { event: string; metrics: object };

export const stepLabels = {
  model: 'Model',
  tool: 'Tool',
  validator: 'Kiểm tra lịch',
  repair: 'Vòng sửa',
};

export function stepKind(event: string): StepKind {
  switch (event) {
    case 'model_call':
      return 'model';
    case 'tool_call':
      return 'tool';
    case 'validator_run':
      return 'validator';
    case 'repair_round':
      return 'repair';
    default:
      return 'other';
  }
}

export function stepDuration({ metrics }: Step): number | null {
  const value = (metrics as { durationMs?: unknown }).durationMs;
  return typeof value === 'number' ? value : null;
}

export function longestStep(steps: Step[]): number {
  return steps.reduce(
    (longest, step) => Math.max(longest, stepDuration(step) ?? 0),
    0,
  );
}

/** Share of the longest step, 0 to 1; null when the step has no duration. */
export function durationShare(step: Step, longest: number): number | null {
  const value = stepDuration(step);
  if (value === null) return null;
  return longest > 0 ? value / longest : 0;
}

export function countSteps(steps: Step[]) {
  const counts = { model: 0, tool: 0, validator: 0, repair: 0 };
  for (const step of steps) {
    const kind = stepKind(step.event);
    if (kind !== 'other') counts[kind] += 1;
  }
  return counts;
}

export function stepFailed({ event, metrics }: Step): boolean {
  const m = metrics as { ok?: boolean; schemaValid?: boolean; valid?: boolean };
  switch (event) {
    case 'model_call':
      return m.ok !== true;
    case 'tool_call':
      return m.ok !== true || m.schemaValid !== true;
    case 'validator_run':
      return m.valid !== true;
    default:
      return event === 'run_limited';
  }
}

export function stepTime(milliseconds: number): string {
  if (milliseconds > 0 && milliseconds < 1) return '< 1 ms';
  const rounded = Math.round(milliseconds);
  if (rounded < 1000) return `${rounded} ms`;
  return `${new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 }).format(milliseconds / 1000)} giây`;
}
