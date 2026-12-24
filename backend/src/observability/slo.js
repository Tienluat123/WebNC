import { randomUUID } from 'node:crypto';
import { validateEventMetrics } from './schemas.js';

import { SLO } from './slo-schemas.js';
export { SLO };

/** @param {any[]} events @param {number} end
 * @returns {import('./slo-types.ts').SloCheck} */
export function evaluateSlo(events, end) {
  if (!Number.isSafeInteger(end) || end < SLO.windowMs)
    throw new TypeError('Invalid SLO window.');
  const samples = events.filter((entry) => {
    const time = Date.parse(entry.time);
    if (!Number.isFinite(time)) throw new TypeError('Invalid SLO event time.');
    return (
      entry.event === 'model_call' && time >= end - SLO.windowMs && time < end
    );
  });
  for (const entry of samples)
    validateEventMetrics('model_call', entry.metrics);
  const good = samples.filter(
    ({ metrics }) => metrics.ok && metrics.durationMs <= SLO.maxDurationMs,
  ).length;
  const goodShare = samples.length ? good / samples.length : null;
  let status = /** @type {'met'|'missed'|'insufficient'} */ ('insufficient');
  if (samples.length >= SLO.minSamples)
    status = goodShare >= SLO.targetShare ? 'met' : 'missed';
  return {
    sloId: 'model-requests-60s',
    windowStart: new Date(end - SLO.windowMs).toISOString(),
    windowEnd: new Date(end).toISOString(),
    checkedAt: new Date(end).toISOString(),
    source: 'run-events',
    deliveryConfigured: false,
    status,
    samples: samples.length,
    good,
    goodShare,
    targetShare: SLO.targetShare,
    maxDurationMs: SLO.maxDurationMs,
    minSamples: SLO.minSamples,
  };
}

/** @param {{reader: {listEvents: (options:any)=>Promise<any[]>}, store: Pick<import('./slo-types.ts').SloStore,'saveCheck'|'claim'|'update'>, sendEmail?: (record:import('./slo-types.ts').SloAlert)=>Promise<void>, now?:()=>number, writeEvent?:(line:string)=>void}} options */
export function createSloWatcher({
  reader,
  store,
  sendEmail,
  now = Date.now,
  writeEvent = (line) => {
    process.stdout.write(line);
  },
}) {
  function log(event, record) {
    writeEvent(
      `${JSON.stringify({ level: event === 'alert_fired' ? 'warn' : 'error', time: record.sentAt ?? new Date(now()).toISOString(), service: 'slo', runId: null, event, metrics: { alertId: record.id, intentional: record.intentional, samples: record.check.samples, good: record.check.good, goodShare: record.check.goodShare, targetShare: SLO.targetShare, maxDurationMs: SLO.maxDurationMs } })}\n`,
    );
  }
  return {
    async check({ intentional = false } = {}) {
      const time = now(),
        end = Math.floor(time / SLO.intervalMs) * SLO.intervalMs;
      let check;
      if (intentional) {
        check = {
          ...evaluateSlo([], end),
          source: /** @type {const} */ ('intentional-test'),
          status: /** @type {const} */ ('missed'),
          samples: 10,
          good: 8,
          goodShare: 0.8,
        };
      } else {
        const events = await reader.listEvents({
          start: new Date(end - SLO.windowMs).toISOString(),
          end: new Date(end).toISOString(),
          limit: 50_001,
        });
        if (events.length > 50_000)
          throw new Error('SLO window exceeds the supported event count.');
        check = evaluateSlo(events, end);
      }
      check = {
        ...check,
        checkedAt: new Date(time).toISOString(),
        deliveryConfigured: typeof sendEmail === 'function',
      };
      if (!intentional) await store.saveCheck(check);
      if (check.status !== 'missed') return { check, delivery: 'not-needed' };
      if (!sendEmail) return { check, delivery: 'not-configured' };
      /** @type {import('./slo-types.ts').SloAlert} */
      const record = {
        id: randomUUID(),
        createdAt: new Date(time).toISOString(),
        intentional,
        check,
        status: 'pending',
        sentAt: null,
        failure: null,
      };
      if (!(await store.claim(record))) return { check, delivery: 'cooldown' };
      try {
        await sendEmail(record);
      } catch {
        record.status = 'failed';
        record.failure = 'notification-failed';
        await store.update(record);
        log('alert_delivery_failed', record);
        return { check, delivery: 'failed', alertId: record.id };
      }
      record.status = 'sent';
      record.sentAt = new Date(now()).toISOString();
      try {
        await store.update(record);
      } catch {
        log('alert_delivery_unrecorded', record);
        throw new Error(
          'SLO notification was accepted but its delivery record could not be saved.',
        );
      }
      log('alert_fired', record);
      return { check, delivery: 'sent', alertId: record.id };
    },
  };
}
