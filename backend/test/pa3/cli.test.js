import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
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

  const candidateIds = [
    'p013',
    'p014',
    'p015',
    'p016',
    'p017',
    'p018',
    'p019',
    'p022',
  ];
  let calls = 0;
  const model = {
    async generate() {
      calls += 1;
      if (calls === 1) {
        return {
          candidates: [
            {
              content: {
                parts: [
                  {
                    functionCall: {
                      name: 'search_places',
                      args: { type: 'landmark', district: 'quan-1' },
                    },
                  },
                ],
              },
            },
          ],
        };
      }
      if (calls === 2) {
        return {
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      candidates: candidateIds.map((placeId) => ({
                        placeId,
                        score: 8,
                        reason: 'Matches the checked request data.',
                      })),
                    }),
                  },
                ],
              },
            },
          ],
        };
      }
      return {
        candidates: [
          {
            content: {
              parts: [
                {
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
                                {
                                  itemId: 'p013-m1',
                                  memberRef: 'member-1',
                                  quantity: 1,
                                },
                              ],
                            },
                          ],
                        },
                      ],
                    },
                  }),
                },
              ],
            },
          },
        ],
      };
    },
  };

  try {
    const result = await runEvaluation({
      dataDir: join(process.cwd(), 'backend', 'data', 'class'),
      requestsPath,
      outputDir,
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
