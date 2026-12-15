import { setTimeout as delay } from 'node:timers/promises';

/**
 * Keep model requests at least 60/perMinute seconds apart, so a free-tier quota
 * per minute is not spent in one burst. The wait happens inside the request, so
 * it counts in the plan's seconds. 0 turns it off.
 * @param {{ generate: Function }} model
 * @param {{ perMinute: number, now?: () => number, sleep?: (ms: number, signal?: AbortSignal) => Promise<unknown> }} options
 */
export function spaceRequests(
  model,
  {
    perMinute,
    now = Date.now,
    sleep = (ms, signal) =>
      delay(ms, undefined, { signal }).catch((error) => {
        throw signal?.aborted ? signal.reason : error;
      }),
  },
) {
  if (!perMinute) return model;
  const gap = 60_000 / perMinute;
  let last = -Infinity;
  return {
    ...model,
    async generate(request) {
      const wait = last + gap - now();
      if (wait > 0) await sleep(wait, request?.signal);
      last = now();
      return model.generate(request);
    },
  };
}
