import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateSlo, createSloWatcher } from '../../src/observability/slo.js';
import { createEmailSender } from '../../src/observability/email.js';

const end = Date.parse('2026-12-24T01:00:00Z');
function events(good, total = 10, time = end) {
  return Array.from({ length: total }, (_, i) => ({
    level: 'info',
    service: 'planner',
    runId: '10000000-0000-4000-8000-000000000040',
    time: new Date(time - 1000).toISOString(),
    event: 'model_call',
    metrics: {
      model: 'synthetic',
      durationMs: i < good ? 60_000 : 60_001,
      ok: true,
      error: 'none',
      status: null,
      providerRequests: 1,
      inputTokens: 1,
      outputTokens: 1,
      thinkingTokens: 0,
    },
  }));
}
function fixture() {
  const checks = [];
  const alerts = new Map();
  return {
    checks,
    alerts,
    async saveCheck(record) {
      checks.push(structuredClone(record));
    },
    async claim(record) {
      const conflict = [...alerts.values()].some(
        (old) =>
          (old.check.windowEnd === record.check.windowEnd &&
            old.intentional === record.intentional) ||
          (!record.intentional &&
            !old.intentional &&
            ['pending', 'sent'].includes(old.status) &&
            Date.parse(old.createdAt) >
              Date.parse(record.createdAt) - 3_600_000),
      );
      if (conflict) return false;
      alerts.set(record.id, structuredClone(record));
      return true;
    },
    async update(record) {
      alerts.set(record.id, structuredClone(record));
    },
  };
}

test('the alert fires only when enough measured requests miss the SLO', async () => {
  for (const [good, expected, state] of [
    [9, 0, 'met'],
    [8, 1, 'missed'],
  ]) {
    const store = fixture(),
      sent = [],
      logs = [];
    const watcher = createSloWatcher({
      reader: { listEvents: async () => events(good) },
      store,
      now: () => end,
      sendEmail: async (record) => {
        sent.push(record.id);
      },
      writeEvent: (line) => logs.push(JSON.parse(line)),
    });
    const result = await watcher.check();
    assert.equal(result.check.status, state);
    assert.equal(sent.length, expected);
    assert.equal(
      logs.filter((log) => log.event === 'alert_fired').length,
      expected,
    );
    if (expected) {
      const alert = [...store.alerts.values()][0];
      assert.equal(alert.status, 'sent');
      assert.equal(alert.sentAt, logs[0].time);
      assert.equal(logs[0].runId, null);
      assert.equal(logs[0].metrics.alertId, alert.id);
    }
  }
});

test('insufficient samples and failed model requests are classified without fake healthy values', async () => {
  assert.equal(evaluateSlo([], end).status, 'insufficient');
  assert.equal(evaluateSlo(events(0, 4), end).status, 'insufficient');
  assert.equal(evaluateSlo(events(9), end).goodShare, 0.9);
  const invalidTime = events(10);
  invalidTime[0].time = 'synthetic-invalid-time';
  assert.throws(() => evaluateSlo(invalidTime, end), /Invalid SLO event time/);
  const invalidMetrics = events(10);
  invalidMetrics[0].metrics.durationMs = -1;
  assert.throws(() => evaluateSlo(invalidMetrics, end));
  const failed = events(10);
  failed[0].metrics.ok = false;
  failed[0].metrics.error = 'provider';
  failed[1].metrics.ok = false;
  failed[1].metrics.error = 'timeout';
  assert.equal(evaluateSlo(failed, end).good, 8);
  const store = fixture();
  let sends = 0;
  await createSloWatcher({
    reader: { listEvents: async () => events(0, 4) },
    store,
    now: () => end,
    sendEmail: async () => {
      sends++;
    },
    writeEvent: () => {},
  }).check();
  assert.equal(sends, 0);
  assert.equal(store.alerts.size, 0);
});

test('concurrent checks, reruns and the next quarter-hour do not duplicate an alert', async () => {
  let clock = end,
    sends = 0;
  const store = fixture();
  const options = {
    reader: { listEvents: async () => events(8, 10, clock) },
    store,
    now: () => clock,
    sendEmail: async () => {
      sends++;
    },
    writeEvent: () => {},
  };
  await Promise.all([
    createSloWatcher(options).check(),
    createSloWatcher(options).check(),
  ]);
  clock += 15 * 60_000;
  await createSloWatcher(options).check();
  assert.equal(sends, 1);
  clock += 60 * 60_000;
  await createSloWatcher(options).check();
  assert.equal(sends, 2);
});

test('transport failures are marked failed without leaking credentials, addresses or raw errors', async () => {
  const privateText = 'synthetic-private-password private@example.invalid';
  const store = fixture(),
    logs = [];
  const result = await createSloWatcher({
    reader: { listEvents: async () => events(8) },
    store,
    now: () => end,
    sendEmail: async () => {
      throw Error(privateText);
    },
    writeEvent: (line) => logs.push(JSON.parse(line)),
  }).check();
  assert.equal(result.delivery, 'failed');
  assert.equal([...store.alerts.values()][0].status, 'failed');
  assert.equal(
    logs.some((log) => log.event === 'alert_fired'),
    false,
  );
  assert.equal(
    JSON.stringify({
      result,
      logs,
      alerts: [...store.alerts.values()],
    }).includes(privateText),
    false,
  );
});

test('intentional notification verification is labelled and does not overwrite measured check history', async () => {
  const store = fixture(),
    sent = [],
    logs = [];
  let reads = 0;
  const watcher = createSloWatcher({
    reader: {
      listEvents: async () => {
        reads++;
        return events(10);
      },
    },
    store,
    now: () => end,
    sendEmail: async (record) => {
      sent.push(record);
    },
    writeEvent: (line) => logs.push(JSON.parse(line)),
  });
  await watcher.check({ intentional: true });
  assert.equal(reads, 0);
  assert.equal(store.checks.length, 0);
  assert.equal(sent[0].intentional, true);
  assert.equal(logs[0].metrics.intentional, true);
  assert.equal(sent[0].check.source, 'intentional-test');
});

test('SMTP transport requires TLS, disables raw logging and submits only fixed alert content', async () => {
  const credentials = {
    host: 'smtp.example.invalid',
    port: 587,
    user: 'synthetic-user',
    pass: 'synthetic-password',
    from: 'sender@example.invalid',
    to: 'recipient@example.invalid',
  };
  /** @type {any} */
  let options;
  /** @type {any} */
  let mail;
  const sender = createEmailSender(credentials, (value) => {
    options = value;
    return {
      sendMail: async (message) => {
        mail = message;
        return { accepted: [credentials.to], rejected: [] };
      },
    };
  });
  const check = evaluateSlo(events(8), end);
  await sender({
    id: '20000000-0000-4000-8000-000000000040',
    createdAt: new Date(end).toISOString(),
    sentAt: null,
    status: 'pending',
    intentional: true,
    check,
  });
  assert.ok(options);
  assert.ok(mail);
  assert.equal(options.requireTLS, true);
  assert.equal(options.tls.rejectUnauthorized, true);
  assert.equal(options.logger, false);
  assert.equal(options.debug, false);
  assert.equal(options.disableFileAccess, true);
  assert.equal(options.disableUrlAccess, true);
  assert.ok(mail.subject.includes('INTENTIONAL TEST'));
  assert.ok(mail.text.includes('not a measured outage'));
  assert.equal(mail.text.includes(credentials.pass), false);
  assert.equal(mail.text.includes(credentials.to), false);
});

test('SMTP configuration rejects oversized and ambiguous recipient addresses before creating a transport', () => {
  const config = {
    host: 'smtp.example.invalid',
    user: 'synthetic-user',
    pass: 'synthetic-password',
    from: 'sender@example.invalid',
    to: 'recipient@example.invalid',
  };
  let transports = 0;
  const factory = () => {
    transports++;
    return { sendMail: async () => ({ accepted: [], rejected: [] }) };
  };
  for (const address of [
    'first,last@example.invalid',
    'first;last@example.invalid',
    'sender@example.invalid\r\nBcc: second@example.invalid',
    'two@@example.invalid',
    `${'x'.repeat(255)}@example.invalid`,
  ])
    for (const field of ['from', 'to'])
      assert.throws(
        () => createEmailSender({ ...config, [field]: address }, factory),
        /Invalid private SMTP configuration/,
      );
  assert.equal(transports, 0);
});
