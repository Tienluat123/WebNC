import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createGeminiModel } from './gemini.js';
import { spaceRequests } from './pace.js';
import { runTravelEval } from './travel-eval.js';

// A normal answer takes a few seconds. In the run of 15 December some requests
// got no answer for the 40 seconds that were left.
const ATTEMPT_TIMEOUT_MS = 12_000;

const USAGE = [
  'Usage: npm run agent -- --data <dir> --requests <file> --out <dir> [--model <name>]',
  '',
  "  --data <dir>       product owners' data folder with weather.json (e.g. backend/data/class)",
  '  --requests <file>  one request per line, travel-eval format',
  '  --out <dir>        writes plans.jsonl, tool-log.jsonl and run-report.json',
  '  --model <name>     Gemini model (default: GEMINI_MODEL or gemini-3.5-flash-lite)',
  '  --rpm <number>     most model requests per minute, 0 for no limit (default 15)',
  "  --pause <seconds>  wait between plans, not counted in a plan's seconds (default 0)",
  '',
  'Score the run with:',
  '  node travel-eval/eval.mjs --data <dir> --requests <file> --plans <out>/plans.jsonl --tools <out>/tool-log.jsonl',
].join('\n');

/** @param {string[]} argv */
export function parseArgs(argv) {
  const values = {};
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--help') return { help: true };
    if (
      ![
        '--data',
        '--requests',
        '--out',
        '--model',
        '--rpm',
        '--pause',
      ].includes(arg) ||
      i + 1 >= argv.length
    )
      throw new Error(`Unknown or incomplete argument: ${arg}`);
    values[arg.slice(2)] = argv[++i];
  }
  if (!values.data || !values.requests || !values.out)
    throw new Error('--data, --requests and --out are required.');
  const pause = Number(values.pause ?? 0);
  if (!Number.isFinite(pause) || pause < 0)
    throw new Error('--pause must be a number of seconds >= 0.');
  const perMinute = Number(values.rpm ?? 15);
  if (!Number.isFinite(perMinute) || perMinute < 0)
    throw new Error('--rpm must be a number >= 0.');
  return {
    help: false,
    dataDir: resolve(values.data),
    requestsPath: resolve(values.requests),
    outDir: resolve(values.out),
    pauseMs: pause * 1000,
    perMinute,
    modelName:
      values.model ?? process.env.GEMINI_MODEL ?? 'gemini-3.5-flash-lite',
  };
}

/** Node's fetch ignores HTTPS_PROXY unless NODE_USE_ENV_PROXY is set when the
 * process starts. Where only a proxy leads out, start once more with it set. */
function rerunThroughProxy() {
  const { env } = process;
  if (!(env.HTTPS_PROXY || env.https_proxy) || env.NODE_USE_ENV_PROXY)
    return false;
  const { status } = spawnSync(
    process.execPath,
    [...process.execArgv, ...process.argv.slice(1)],
    { stdio: 'inherit', env: { ...env, NODE_USE_ENV_PROXY: '1' } },
  );
  process.exitCode = status ?? 1;
  return true;
}

if (
  process.argv[1] === fileURLToPath(import.meta.url) &&
  !rerunThroughProxy()
) {
  try {
    const parsed = parseArgs(process.argv.slice(2));
    if (parsed.help) console.log(USAGE);
    else {
      const args =
        /** @type {{ dataDir: string, requestsPath: string, outDir: string, modelName: string, pauseMs: number, perMinute: number }} */ (
          parsed
        );
      const { report } = await runTravelEval({
        ...args,
        model: spaceRequests(
          createGeminiModel({
            model: args.modelName,
            attemptTimeoutMs: ATTEMPT_TIMEOUT_MS,
          }),
          {
            perMinute: args.perMinute,
          },
        ),
      });
      for (const row of report)
        console.log(
          `${row.requestId} ${row.status} toolCalls=${row.toolCalls} seconds=${row.seconds}${row.error ? ` error=${row.error.code}` : ''}`,
        );
      console.log(`Wrote ${args.outDir}/plans.jsonl and tool-log.jsonl`);
    }
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    console.error(USAGE);
    process.exitCode = 1;
  }
}
