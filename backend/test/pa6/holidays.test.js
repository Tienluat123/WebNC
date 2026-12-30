import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createMockDataset,
  createMockPlan,
  mockSession,
} from '../../src/data/mock/dataset.js';
import { createDataReader } from '../../src/data/reader.js';
import { createMockDataReader } from '../../src/data/mock.js';
import { createTools } from '../../src/tools/index.js';
import { runAgent } from '../../src/agent/index.js';

const dateRange = (start, count) =>
  Array.from({ length: count }, (_, index) => {
    const date = new Date(`${start}T00:00:00Z`);
    date.setUTCDate(date.getUTCDate() + index);
    return date.toISOString().slice(0, 10);
  });

function datasetWithDates(dates) {
  const dataset = createMockDataset();
  dataset.weather.hourly = dates.flatMap((date) =>
    Array.from({ length: 24 }, (_, hour) => ({
      date,
      hour,
      rainProbabilityPercent: 10,
    })),
  );
  return dataset;
}

test('get_weather returns 2027 Vietnam holidays only for the requested date', async () => {
  const dates = [
    '2027-01-01',
    ...dateRange('2027-01-08', 7),
    ...dateRange('2027-02-04', 7),
    '2027-04-16',
    '2027-04-30',
    '2027-05-01',
    '2027-07-27',
    '2027-09-02',
    '2027-09-03',
    '2027-11-24',
  ];
  const getWeather = createTools({
    reader: createDataReader(datasetWithDates(dates)),
    session: mockSession,
  }).get_weather;

  assert.deepEqual((await getWeather({ date: '2027-01-01' })).publicHolidays, [
    { date: '2027-01-01', name: 'Tết Dương lịch' },
  ]);
  for (const date of dateRange('2027-01-08', 7))
    assert.deepEqual((await getWeather({ date })).publicHolidays, [], date);

  for (const date of dates.filter(
    (date) => date !== '2027-01-01' && !date.startsWith('2027-01-'),
  ))
    assert.ok((await getWeather({ date })).publicHolidays.length > 0, date);
});

test('the agent model receives get_weather holiday data in its next turn', async () => {
  const dataset = datasetWithDates([
    ...dateRange('2026-12-01', 30),
    '2027-01-01',
  ]);
  const reader = createDataReader(dataset);
  const candidates = await reader.listPlaces();
  const plan = createMockPlan();
  plan.days[0].date = '2027-01-01';
  let calls = 0;
  /** @type {Array<{system:string,contents:unknown[]}>} */
  const secondTurns = [];

  const result = await runAgent({
    tools: createTools({ reader, session: mockSession }),
    model: {
      async generate(request) {
        calls++;
        if (calls === 1)
          return {
            functionCalls: [
              { name: 'get_weather', args: { date: '2027-01-01' } },
            ],
          };
        secondTurns.push(request);
        return {
          candidates: [
            { content: { parts: [{ text: JSON.stringify({ plan }) }] } },
          ],
        };
      },
    },
    request: { date: '2027-01-01', budgetVnd: 300000 },
    candidateConfirmation: true,
    confirmedCandidates: candidates,
  });

  assert.equal(result.status, 'ready-to-save');
  const secondTurn = secondTurns[0];
  assert.ok(secondTurn);
  assert.match(
    secondTurn.system,
    /Use holidays returned by get_weather as date context/,
  );
  assert.match(secondTurn.system, /never infer a place is closed/);
  assert.match(JSON.stringify(secondTurn.contents), /functionResponse/);
  assert.match(JSON.stringify(secondTurn.contents), /Tết Dương lịch/);
  assert.match(JSON.stringify(secondTurn.contents), /2027-01-01/);
});

test('the live weather wrapper adds the requested 2027 holiday to its forecast', async () => {
  const { withLiveWeather } = await import('../../src/data/weather.js');
  const hours = Array.from(
    { length: 24 },
    (_, hour) => `2027-01-01T${String(hour).padStart(2, '0')}:00`,
  );
  const now = () => Date.parse('2027-01-01T00:00:00+07:00');
  const reader = withLiveWeather(createMockDataReader(), {
    now,
    fetchImpl: async () =>
      Response.json({
        hourly: {
          time: hours,
          precipitation_probability: hours.map(() => 10),
        },
      }),
  });

  assert.deepEqual((await reader.getWeather('2027-01-01')).publicHolidays, [
    { date: '2027-01-01', name: 'Tết Dương lịch' },
  ]);
});
