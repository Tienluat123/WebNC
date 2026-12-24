import { validateEventMetrics } from './schemas.js';

/** Linear interpolation (R7); empty samples have no percentile.
 * @param {number[]} values @param {number} fraction */
export function percentile(values, fraction) {
  if (!Number.isFinite(fraction) || fraction < 0 || fraction > 1)
    throw new RangeError('Invalid percentile.');
  if (values.some((value) => !Number.isFinite(value) || value < 0))
    throw new TypeError('Invalid duration sample.');
  if (!values.length) return null;
  const sorted = values.slice().sort((a, b) => a - b);
  const position = (sorted.length - 1) * fraction;
  const lower = Math.floor(position);
  return (
    sorted[lower] +
    (sorted[Math.ceil(position)] - sorted[lower]) * (position - lower)
  );
}

/** @param {Record<string, any>} metrics @param {import('./dashboard-types.ts').CostOptions['pricing']} pricing */
export function estimateModelCost(metrics, pricing = {}) {
  // Provider metadata covers the final response, not failed retry attempts.
  if (metrics.providerRequests !== 1) return null;
  const price = Object.hasOwn(pricing, metrics.model)
    ? pricing[metrics.model]
    : null;
  const tokens = [
    metrics.inputTokens,
    metrics.outputTokens,
    metrics.thinkingTokens,
  ];
  if (
    !price ||
    tokens.some((value) => !Number.isSafeInteger(value) || value < 0)
  )
    return null;
  return (
    (metrics.inputTokens * price.inputPerMillionUsd +
      (metrics.outputTokens + metrics.thinkingTokens) *
        price.outputPerMillionUsd) /
    1_000_000
  );
}

/** Aggregate measured events only; unknown usage never becomes zero.
 * @param {import('./types.ts').RunEvent[]} events
 * @param {{start: number; end: number}} window
 * @param {import('./dashboard-types.ts').CostOptions} options
 * @returns {import('./dashboard-types.ts').DashboardMetrics} */
export function summarizeEvents(
  events,
  window,
  { pricing = {}, capUsd = null } = {},
) {
  if (
    !Number.isFinite(window.start) ||
    !Number.isFinite(window.end) ||
    window.start >= window.end
  )
    throw new RangeError('Invalid metric window.');
  if (capUsd !== null && (!Number.isFinite(capUsd) || capUsd < 0))
    throw new RangeError('Invalid cost reference.');
  for (const price of Object.values(pricing))
    if (
      ![price.inputPerMillionUsd, price.outputPerMillionUsd].every(
        (value) => Number.isFinite(value) && value >= 0,
      )
    )
      throw new RangeError('Invalid model price.');
  const within = events.filter((entry) => {
    const time = Date.parse(entry.time);
    if (!Number.isFinite(time)) throw new TypeError('Invalid event time.');
    return time >= window.start && time < window.end;
  });
  for (const entry of within) validateEventMetrics(entry.event, entry.metrics);
  const saved = within.filter(({ event }) => event === 'plan_saved');
  const durations = saved.map(({ metrics }) => Number(metrics.elapsedMs));
  const tools = within.filter(({ event }) => event === 'tool_call');
  const validTools = tools.filter(({ metrics }) => metrics.schemaValid).length;
  const validations = within.filter(({ event }) => event === 'validator_run');
  const limited = within.filter(({ event }) => event === 'run_limited');
  const limitCount = (reasons) =>
    new Set(
      limited
        .filter(({ metrics }) => reasons.includes(metrics.reason))
        .map(({ runId }) => runId),
    ).size;
  const models = within.filter(({ event }) => event === 'model_call');
  const costs = models.map(({ metrics }) =>
    estimateModelCost(metrics, pricing),
  );
  const unpricedCalls = costs.filter((cost) => cost === null).length;
  const estimatedUsd = unpricedCalls
    ? null
    : costs.reduce((sum, cost) => sum + cost, 0);
  return {
    plans: {
      count: saved.length,
      perHour: saved.length / ((window.end - window.start) / 3_600_000),
    },
    latencyMs: {
      p50: percentile(durations, 0.5),
      p90: percentile(durations, 0.9),
      samples: durations.length,
    },
    tools: {
      total: tools.length,
      schemaValid: validTools,
      schemaValidShare: tools.length ? validTools / tools.length : null,
    },
    repairs: {
      rounds: within.filter(({ event }) => event === 'repair_round').length,
    },
    validator: {
      runs: validations.length,
      blockedRuns: validations.filter(({ metrics }) => !metrics.valid).length,
      violations: validations.reduce(
        (sum, { metrics }) => sum + Number(metrics.violations),
        0,
      ),
    },
    limits: {
      runs: limitCount(['timeout', 'tool-limit']),
      timeoutRuns: limitCount(['timeout']),
      toolRuns: limitCount(['tool-limit']),
      repairRuns: limitCount(['repair-limit']),
    },
    model: {
      calls: models.length,
      providerRequests: models.reduce(
        (sum, { metrics }) => sum + Number(metrics.providerRequests),
        0,
      ),
      errors: models.filter(({ metrics }) => !metrics.ok).length,
      timeouts: models.filter(({ metrics }) => metrics.error === 'timeout')
        .length,
      durationMs: models.reduce(
        (sum, { metrics }) => sum + Number(metrics.durationMs),
        0,
      ),
    },
    cost: {
      estimatedUsd,
      unpricedCalls,
      capUsd,
      shareOfCap:
        estimatedUsd !== null && capUsd > 0 ? estimatedUsd / capUsd : null,
      capExceeded:
        estimatedUsd !== null && capUsd !== null ? estimatedUsd > capUsd : null,
    },
  };
}
