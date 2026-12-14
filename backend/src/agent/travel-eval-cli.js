import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createGeminiModel } from './gemini.js';
import { runTravelEval } from './travel-eval.js';

const USAGE = [
  'Usage: npm run agent -- --data <dir> --requests <file> --out <dir> [--model <name>]',
  '',
  "  --data <dir>       product owners' data folder with weather.json (e.g. backend/data/class)",
  '  --requests <file>  one request per line, travel-eval format',
  '  --out <dir>        writes plans.jsonl, tool-log.jsonl and run-report.json',
  '  --model <name>     Gemini model (default: GEMINI_MODEL or gemini-3.5-flash-lite)',
  "  --pause <seconds>  wait between requests, not counted in a plan's seconds (default 20)",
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
      !['--data', '--requests', '--out', '--model', '--pause'].includes(arg) ||
      i + 1 >= argv.length
    )
      throw new Error(`Unknown or incomplete argument: ${arg}`);
    values[arg.slice(2)] = argv[++i];
  }
  if (!values.data || !values.requests || !values.out)
    throw new Error('--data, --requests and --out are required.');
  const pause = Number(values.pause ?? 20);
  if (!Number.isFinite(pause) || pause < 0)
    throw new Error('--pause must be a number of seconds >= 0.');
  return {
    help: false,
    dataDir: resolve(values.data),
    requestsPath: resolve(values.requests),
    outDir: resolve(values.out),
    pauseMs: pause * 1000,
    modelName:
      values.model ?? process.env.GEMINI_MODEL ?? 'gemini-3.5-flash-lite',
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    const parsed = parseArgs(process.argv.slice(2));
    if (parsed.help) console.log(USAGE);
    else {
      const args =
        /** @type {{ dataDir: string, requestsPath: string, outDir: string, modelName: string, pauseMs: number }} */ (
          parsed
        );
      const { report } = await runTravelEval({
        ...args,
        model: createGeminiModel({ model: args.modelName }),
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
