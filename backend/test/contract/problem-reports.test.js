import test from 'node:test';
import assert from 'node:assert/strict';
import { servePlans, reviewedDraft, problem } from '../fixtures/plans.js';
import { createMockDataReader } from '../../src/data/mock.js';

const member = 'synthetic-token-2';
const outsider = 'synthetic-token-3';
const input = {
  placeId: 'mock-place-1',
  kind: 'wrong_price',
  note: 'private note',
  dayIndex: 0,
  stopIndex: 0,
};

async function setup(t) {
  const runs = new Map(),
    events = [],
    lines = [],
    reports = [];
  const reader = createMockDataReader();
  const api = await servePlans(t, {
    reader: {
      async getGroup(session) {
        if (session.userId === 'synthetic-user-3')
          throw Object.assign(new Error(), { code: 'GROUP_ACCESS_DENIED' });
        return reader.getGroup({ ...session, userId: 'synthetic-user-1' });
      },
    },
    reports: {
      runStore: {
        async create(r) {
          runs.set(r.id, r);
        },
        async get(id) {
          return runs.get(id);
        },
        async append(e) {
          events.push(e);
        },
      },
      writeEvent: (line) => lines.push(JSON.parse(line)),
      reportStore: {
        async insert(record, event) {
          reports.push(record);
          events.push(event);
        },
        async list(planId) {
          return reports.filter((r) => r.planId === planId);
        },
        async trace(runId) {
          return events.filter((e) => e.runId === runId);
        },
      },
      loadRole: async (id) => (id === 'synthetic-user-1' ? 'admin' : 'member'),
    },
  });
  const draft = await reviewedDraft(api);
  const path = '/' + draft.id + '/reports';
  const save = async () => {
    const response = await api.request('POST', '/' + draft.id + '/save', {
      revision: draft.revision,
    });
    assert.equal(response.status, 200);
    return response.json();
  };
  return { api, path, events, lines, reports, save };
}

test('a second member reports a saved stop against its original run, without leaking note or identity into events', async (t) => {
  const { api, path, save, events, lines, reports } = await setup(t);
  const saved = await save();
  const res = await api.request('POST', path, input, member);
  assert.equal(res.status, 201);
  assert.match(res.headers.get('content-type'), /^application\/json/);
  assert.equal(res.headers.get('cache-control'), 'no-store');
  const report = await res.json();
  assert.ok(saved.runId);
  assert.equal(report.runId, saved.runId);
  assert.equal(report.note, input.note);
  assert.equal(reports[0].reporterId, 'synthetic-user-2');
  assert.equal(report.reporterId, undefined);
  const list = await api.request('GET', path, undefined, member);
  assert.equal(list.status, 200);
  assert.deepEqual((await list.json()).reports, [report]);
  const event = events.at(-1);
  assert.equal(event.event, 'problem_reported');
  assert.equal(event.runId, saved.runId);
  assert.deepEqual(event.metrics, { kind: input.kind, placeId: input.placeId });
  assert.deepEqual(lines.at(-1), event);
  assert.doesNotMatch(JSON.stringify(event), /private note|synthetic-user/);
  await problem(
    await api.request('GET', path + '/trace', undefined, member),
    404,
    'not-found',
  );
  const trace = await api.request('GET', path + '/trace');
  assert.equal(trace.status, 200);
  assert.deepEqual((await trace.json()).events.at(-1), event);
});

test('reports reject drafts, outsiders, foreign stops and client-supplied identities', async (t) => {
  const { api, path, save, reports, events } = await setup(t);
  await problem(await api.request('POST', path, input), 409, 'conflict');
  await save();
  await problem(
    await api.request('POST', path, input, outsider),
    404,
    'not-found',
  );
  await problem(
    await api.request('GET', path, undefined, outsider),
    404,
    'not-found',
  );
  await problem(
    await api.request('POST', path, input, ''),
    401,
    'unauthorized',
  );
  for (const extra of [
    { runId: 'spoof' },
    { reporterId: 'spoof' },
    { kind: 'invalid' },
    { note: 'x'.repeat(501) },
    { stopIndex: -1 },
  ]) {
    await problem(
      await api.request('POST', path, { ...input, ...extra }),
      400,
      'validation',
    );
  }
  for (const extra of [
    { placeId: 'mock-place-2' },
    { stopIndex: 1 },
    { dayIndex: 1 },
  ]) {
    await problem(
      await api.request('POST', path, { ...input, ...extra }),
      404,
      'not-found',
    );
  }
  assert.equal(reports.length, 0);
  assert.ok(!events.some((e) => e.event === 'problem_reported'));
});
