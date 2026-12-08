import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createMockDataset } from '../../src/data/mock/dataset.js';
import { parseCliArgs, runEvaluation } from '../../src/agent/cli.js';

test('PA3 CLI requires data and request paths', () => {
  assert.throws(
    () => parseCliArgs([]),
    /Both --data-dir and --requests are required/,
  );
});

test('PA3 CLI resolves evaluator paths and defaults output directory', () => {
  const args = /** @type {any} */ (
    parseCliArgs([
      '--data-dir',
      './backend/data/class',
      '--requests',
      './requests.jsonl',
    ])
  );
  assert.equal(args.outputDir.endsWith('eval-output'), true);
  assert.equal(args.weatherPath, null);
  assert.equal(args.help, false);
});

test('PA3 evaluator writes plan and tool JSONL artifacts', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'pa3-eval-'));
  const requestsPath = join(directory, 'requests.jsonl');
  const outputDir = join(directory, 'output');
  const weatherPath = join(directory, 'weather.json');
  await writeFile(weatherPath, JSON.stringify(createMockDataset().weather));
  const group = {
    id: 'eval-group',
    totalBudgetVnd: 200000,
    members: [
      {
        userId: 'eval-user',
        memberRef: 'member-1',
        capVnd: 200000,
        interests: ['history'],
        visitedPlaceIds: [],
      },
    ],
  };
  await writeFile(
    requestsPath,
    `${JSON.stringify({
      id: 'case-1',
      session: { userId: 'eval-user', groupId: 'eval-group' },
      group,
      request: { date: '2026-12-07', budgetVnd: 200000 },
    })}\n`,
  );

  const model = {
    async generate({ system, contents }) {
      if (system.includes('Collect candidate places')) {
        const results = contents
          .flatMap((content) => content.parts)
          .filter((part) => part.text)
          .map((part) => {
            try {
              return JSON.parse(part.text).backendToolResult;
            } catch {
              return null;
            }
          })
          .filter(Boolean);
        const places = results.find((result) => result.name === 'search_places')
          .result.places;
        const members = results.find((result) => result.name === 'get_profile')
          .result.members;
        const ordered = [
          ...places.filter((place) => place.id === 'p013'),
          ...places.filter((place) => place.id !== 'p013'),
        ].slice(0, 8);
        return {
          text: JSON.stringify({
            candidates: ordered.map((place) => ({
              placeId: place.id,
              score: 8,
              reason: 'Matches checked catalogue data.',
              timeOfDay: 'morning',
              memberScores: members.map((member) => ({
                memberRef: member.memberRef,
                score: 8,
                reason: 'Matches recorded interests.',
              })),
            })),
          }),
        };
      }
      return {
        text: JSON.stringify({
          plan: {
            days: [
              {
                date: '2026-12-07',
                startPlaceId: 'p013',
                startMinute: 480,
                endMinute: 1080,
                stops: [
                  {
                    placeId: 'p013',
                    startMinute: 510,
                    endMinute: 570,
                    items: [
                      { itemId: 'p013-m1', memberRef: 'member-1', quantity: 1 },
                    ],
                  },
                ],
              },
            ],
          },
        }),
      };
    },
  };

  try {
    const result = await runEvaluation({
      dataDir: join(process.cwd(), 'backend', 'data', 'class'),
      requestsPath,
      outputDir,
      weatherPath,
      model,
    });
    assert.equal(result.plans[0].status, 'ready-to-save');
    assert.match(
      await readFile(join(outputDir, 'plans.jsonl'), 'utf8'),
      /case-1/,
    );
    assert.match(
      await readFile(join(outputDir, 'tool-log.jsonl'), 'utf8'),
      /search_places/,
    );
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test('PA3 CLI refuses a missing weather file instead of evaluating synthetic forecasts', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'pa3-weather-required-'));
  try {
    const requestsPath = join(directory, 'requests.jsonl');
    await writeFile(requestsPath, '');
    await assert.rejects(
      runEvaluation({
        dataDir: directory,
        requestsPath,
        outputDir: join(directory, 'out'),
        model: {
          generate: () => {
            throw Error('Must not call model');
          },
        },
      }),
      /weather JSON file is required/,
    );
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
