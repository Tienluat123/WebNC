// Runs the agent command on given requests with a fake model, then scores the
// files with the published eval.mjs, so the tests use the class's own rules.
import { spawnSync } from 'node:child_process';
import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { runTravelEval } from '../../src/agent/travel-eval.js';
import { CLASS_DATA_DIR } from '../../src/data/class-dataset.js';

export const baseRequest = {
  id: 'x01',
  asOf: '2026-12-14',
  dates: ['2026-12-14'],
  hours: { from: '08:00', to: '18:00' },
  startingPoint: 'p014',
  budget: { kind: 'individual', amount: 300000 },
  interests: { me: ['history'] },
};

/** Fails like the provider does when it is down or out of quota. */
export const failingModel = {
  generate: async () => {
    throw Object.assign(new Error('rejected'), {
      code: 'MODEL_REQUEST_FAILED',
      status: 429,
    });
  },
};

/**
 * @param {import('node:test').TestContext} t
 * @param {any[]} requests
 * @param {{ model?: { generate: Function }, weather?: (days: any) => void, limits?: object }} [options]
 */
export async function runAndScore(t, requests, options = {}) {
  const dir = await mkdtemp(join(tmpdir(), 'agent-run-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  let dataDir = CLASS_DATA_DIR;
  if (options.weather) {
    // A copy: the published data folder is never edited.
    dataDir = join(dir, 'data');
    await cp(CLASS_DATA_DIR, dataDir, { recursive: true });
    const path = join(dataDir, 'weather.json');
    const weather = JSON.parse(await readFile(path, 'utf8'));
    options.weather(weather.days);
    await writeFile(path, JSON.stringify(weather));
  }
  const requestsPath = join(dir, 'requests.jsonl');
  await writeFile(
    requestsPath,
    requests.map((r) => JSON.stringify(r)).join('\n'),
  );
  const result = await runTravelEval({
    dataDir,
    requestsPath,
    outDir: dir,
    model: options.model ?? failingModel,
    ...(options.limits ? { limits: options.limits } : {}),
  });
  const summaryPath = join(dir, 'summary.json');
  const score = spawnSync(
    process.execPath,
    [
      'travel-eval/eval.mjs',
      ...['--data', dataDir],
      ...['--requests', requestsPath],
      ...['--plans', join(dir, 'plans.jsonl')],
      ...['--tools', join(dir, 'tool-log.jsonl')],
      ...['--json', summaryPath],
    ],
    { encoding: 'utf8' },
  );
  if (score.status === 2) throw new Error(score.stderr || score.stdout);
  const { violations } = JSON.parse(await readFile(summaryPath, 'utf8'));
  return { ...result, violations };
}
