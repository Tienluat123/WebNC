import { AgentError, createGeminiToolDeclarations } from './index.js';

const DEFAULT_MODEL = 'gemini-3.5-flash-lite';
const API_ROOT = 'https://generativelanguage.googleapis.com/v1beta/models';

/** What a 429 says about waiting: the delay it asks for, and whether the quota
 * is per day, which no wait inside a run can fix. Nothing else is kept.
 * @param {Response} response */
async function quotaAdvice(response) {
  let details;
  try {
    details = (await response.json())?.error?.details;
  } catch {
    // Not JSON: fall back to the default wait.
  }
  if (!Array.isArray(details)) return { seconds: NaN, perDay: false };
  return {
    seconds: Number.parseFloat(
      details.find((detail) => detail?.retryDelay)?.retryDelay,
    ),
    perDay: details.some(
      (detail) =>
        Array.isArray(detail?.violations) &&
        detail.violations.some((violation) =>
          /PerDay/i.test(violation?.quotaId ?? ''),
        ),
    ),
  };
}

/** A signal that also aborts after `ms`, so one request that hangs does not
 * use up the whole run. Without `ms` only the run's own signal counts.
 * @param {AbortSignal | undefined} signal @param {number | undefined} ms */
function attemptLimit(signal, ms) {
  if (!ms) return { signal, timedOut: () => false, clear: () => {} };
  const controller = new AbortController();
  const timer = setTimeout(
    () => controller.abort(new Error('The model request took too long.')),
    ms,
  );
  return {
    signal: signal
      ? AbortSignal.any([signal, controller.signal])
      : controller.signal,
    timedOut: () => controller.signal.aborted && !signal?.aborted,
    clear: () => clearTimeout(timer),
  };
}

/** How long to wait before the next attempt: what the provider asks for, at
 * most 20 seconds, or else 1, 2 and then 4 seconds.
 * @param {number} attempt counted from 0 @param {number} seconds NaN if none */
export function retryWaitMs(attempt, seconds) {
  return Number.isFinite(seconds)
    ? Math.min(20_000, Math.max(0, seconds * 1000))
    : Math.min(4000, 1000 * 2 ** attempt);
}

/**
 * Backend-only Gemini REST adapter. Tests should inject a fake model instead.
 * `attemptTimeoutMs` drops a request that takes longer and asks again.
 * `maxAttempts` (3) is raised by a caller that stops the run by time instead.
 * @param {{ apiKey?: string, model?: string, fetchImpl?: typeof fetch, attemptTimeoutMs?: number, maxAttempts?: number }} options
 */
export function createGeminiModel(options = {}) {
  const apiKey = options.apiKey || process.env.GEMINI_API_KEY;
  const model = options.model || process.env.GEMINI_MODEL || DEFAULT_MODEL;
  const fetchImpl = options.fetchImpl || fetch;
  const maxAttempts = options.maxAttempts ?? 3;
  if (!apiKey) {
    throw new AgentError(
      'MODEL_KEY_MISSING',
      'GEMINI_API_KEY is required for a real agent run.',
    );
  }

  return {
    model,
    async generate({ system, contents, tools, signal }) {
      const request = {
        systemInstruction: { parts: [{ text: system }] },
        contents,
        ...(tools?.length
          ? {
              tools: [{ functionDeclarations: createGeminiToolDeclarations() }],
            }
          : { toolConfig: { functionCallingConfig: { mode: 'NONE' } } }),
      };
      let response;
      let body = '';
      let attempts = 0;
      for (; attempts < maxAttempts; attempts++) {
        signal?.throwIfAborted();
        const limit = attemptLimit(signal, options.attemptTimeoutMs);
        try {
          response = await fetchImpl(
            `${API_ROOT}/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
            {
              method: 'POST',
              signal: limit.signal,
              headers: { 'content-type': 'application/json' },
              body: JSON.stringify(request),
            },
          );
          // The body can hang as well as the headers.
          if (response.ok) body = await response.text();
        } catch {
          if (signal?.aborted) throw signal.reason;
          if (limit.timedOut() && attempts < maxAttempts - 1) continue;
          throw Object.assign(
            new AgentError(
              'MODEL_REQUEST_FAILED',
              'The model provider request failed.',
            ),
            { providerRequestAttempts: attempts + 1 },
          );
        } finally {
          limit.clear();
        }

        if (
          response.ok ||
          ![429, 500, 502, 503, 504].includes(response.status) ||
          attempts === maxAttempts - 1
        )
          break;
        const retryAfter = response.headers.get('retry-after');
        const advice =
          response.status === 429 ? await quotaAdvice(response) : null;
        if (advice?.perDay) break;
        const seconds =
          retryAfter === null ? (advice?.seconds ?? NaN) : Number(retryAfter);
        const wait = retryWaitMs(attempts, seconds);
        signal?.throwIfAborted();
        await new Promise((resolve, reject) => {
          const onAbort = () => {
            clearTimeout(timer);
            reject(signal.reason);
          };
          const timer = setTimeout(() => {
            signal?.removeEventListener('abort', onAbort);
            resolve(undefined);
          }, wait);
          signal?.addEventListener('abort', onAbort, { once: true });
        });
      }
      if (!response.ok)
        throw Object.assign(
          new AgentError(
            'MODEL_REQUEST_FAILED',
            'The model provider rejected the agent request.',
          ),
          { status: response.status, providerRequestAttempts: attempts + 1 },
        );
      let payload;
      try {
        payload = JSON.parse(body);
      } catch {
        throw new AgentError(
          'MODEL_RESPONSE_INVALID',
          'The model provider returned an invalid response.',
        );
      }
      if (!payload || !Array.isArray(payload.candidates)) {
        throw new AgentError(
          'MODEL_RESPONSE_INVALID',
          'The model provider returned an invalid response.',
        );
      }
      return { ...payload, providerRequestAttempts: attempts + 1 };
    },
  };
}
