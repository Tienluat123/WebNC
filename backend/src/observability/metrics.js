import { MODEL_LABELS, RULE_LABELS } from './schemas.js';

const count = (value) =>
  Number.isSafeInteger(value) && value >= 0 ? value : null;

/** Project provider metadata only. Never accept provider text or raw error labels. */
export function modelMetrics(
  model,
  response,
  error,
  durationMs,
  timedOut = false,
) {
  const usage = response?.usageMetadata;
  let category = 'none';
  if (error) {
    category = 'provider';
    if (timedOut) category = 'timeout';
    else if (error.code === 'MODEL_RESPONSE_INVALID') category = 'invalid';
  }
  return {
    model: MODEL_LABELS.includes(model) ? model : 'unknown',
    durationMs,
    ok: !error,
    error: category,
    status:
      Number.isInteger(error?.status) &&
      error.status >= 100 &&
      error.status <= 599
        ? error.status
        : null,
    providerRequests: Math.max(
      1,
      count(
        response?.providerRequestAttempts ?? error?.providerRequestAttempts,
      ) ?? 1,
    ),
    inputTokens: count(usage?.promptTokenCount),
    outputTokens: count(usage?.candidatesTokenCount),
    thinkingTokens: count(usage?.thoughtsTokenCount),
  };
}

export function validationMetrics(validation, phase, durationMs) {
  return {
    phase,
    durationMs,
    valid: validation.valid,
    violations: validation.violations.length,
    rules: [
      ...new Set(
        validation.violations
          .map(({ rule }) => rule)
          .filter((rule) => RULE_LABELS.includes(rule)),
      ),
    ],
  };
}
