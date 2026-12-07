import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createGeminiModel } from './gemini.js';
import { runAgent } from './index.js';
import { createClassDataReader } from '../data/class-dataset.js';
import { createTools } from '../tools/index.js';
import { parseSession } from '../contracts/validate.js';

function usage() {
  return [
    'Usage: node backend/src/agent/cli.js --data-dir <dir> --requests <file> [options]',
    '',
    'Options:',
    '  --output-dir <dir>     Output directory (default: eval-output)',
    '  --weather-file <file>  Weather JSON file; defaults to <data-dir>/weather.json when present',
    '  --model <name>         Gemini model (default: GEMINI_MODEL or gemini-3.5-flash-lite)',
    '  --help                 Show this help',
    '',
    'Each request line is JSON:',
    '  {"id":"case-1","session":{...},"group":{...},"request":{...}}',
  ].join('\n');
}

/**
 * @param {string[]} argv
 * @returns {{ help: true } | { dataDir: string, requestsPath: string, outputDir: string, weatherPath: string|null, modelName?: string, help: false }}
 */
export function parseCliArgs(argv) {
  const values = {};
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--help') return { help: true };
    if (!arg.startsWith('--') || i + 1 >= argv.length) {
      throw new Error(`Unknown or incomplete argument: ${arg}`);
    }
    values[arg.slice(2)] = argv[++i];
  }
  if (!values['data-dir'] || !values.requests) {
    throw new Error('Both --data-dir and --requests are required.');
  }
  return {
    dataDir: resolve(values['data-dir']),
    requestsPath: resolve(values.requests),
    outputDir: resolve(values['output-dir'] || 'eval-output'),
    weatherPath: values['weather-file']
      ? resolve(values['weather-file'])
      : null,
    modelName: values.model,
    help: false,
  };
}

/** @param {string} path */
async function readJson(path) {
  return JSON.parse(await readFile(path, 'utf8'));
}

/** @param {string} path */
async function readJsonLines(path) {
  const contents = await readFile(path, 'utf8');
  return contents
    .split(/\r?\n/)
    .map((line, index) => ({ line: line.trim(), lineNumber: index + 1 }))
    .filter(({ line }) => line && !line.startsWith('#'))
    .map(({ line, lineNumber }) => {
      try {
        return { value: JSON.parse(line), lineNumber };
      } catch {
        throw new Error(`Invalid JSON on request line ${lineNumber}.`);
      }
    });
}

/** @param {unknown} value */
function publicError(value) {
  const error = /** @type {{ code?: string, message?: string }} */ (value);
  return {
    code: error?.code || 'EVALUATION_ERROR',
    message: error?.message || 'The evaluation case failed.',
  };
}

/**
 * Run JSONL requests against the class data adapter and write the PA3 artifacts.
 * The session and group are backend-only evaluation context; only `request` is
 * passed to the model.
 *
 * @param {{ dataDir: string, requestsPath: string, outputDir: string, weatherPath?: string|null, model?: object, modelName?: string }} options
 */
export async function runEvaluation(options) {
  const entries = await readJsonLines(options.requestsPath);
  const weatherPath =
    options.weatherPath || join(options.dataDir, 'weather.json');
  let weather = null;
  try {
    weather = await readJson(weatherPath);
  } catch (/** @type {any} */ error) {
    if (error?.code !== 'ENOENT') throw error;
  }
  const model =
    options.model || createGeminiModel({ model: options.modelName });
  const plans = [];
  const toolLogs = [];

  for (const { value: entry, lineNumber } of entries) {
    const requestId = String(entry?.id || `line-${lineNumber}`);
    const startedAt = Date.now();
    try {
      if (!entry || typeof entry !== 'object')
        throw new Error('An evaluation record must be an object.');
      const session = parseSession(entry.session);
      if (!entry.group || typeof entry.group !== 'object') {
        throw new Error(
          'Each evaluation record requires backend group context.',
        );
      }
      if (!entry.request || typeof entry.request !== 'object') {
        throw new Error('Each evaluation record requires a public request.');
      }
      const reader = createClassDataReader(options.dataDir, {
        groups: [entry.group],
        weather,
      });
      const result = await runAgent({
        tools: createTools({ reader, session }),
        model,
        request: entry.request,
        candidateConfirmation: true,
        confirmedCandidateIds: entry.confirmedCandidateIds,
      });
      const elapsedMs = Date.now() - startedAt;
      plans.push({
        requestId,
        datasetVersion: reader.info.version,
        elapsedMs,
        status: result.status,
        plan: result.plan,
        cost: result.cost,
        validation: result.validation,
        warning: result.warning,
        repairRounds: result.repairRounds,
        toolCalls: result.toolCalls,
      });
      for (const [index, entryLog] of result.toolLog.entries()) {
        toolLogs.push({ requestId, index: index + 1, ...entryLog });
      }
    } catch (error) {
      plans.push({
        requestId,
        elapsedMs: Date.now() - startedAt,
        status: 'error',
        plan: null,
        cost: null,
        validation: null,
        error: publicError(error),
      });
      toolLogs.push({
        requestId,
        status: 'error',
        error: publicError(error),
      });
    }
  }

  await mkdir(options.outputDir, { recursive: true });
  await writeFile(
    join(options.outputDir, 'plans.jsonl'),
    plans.map((value) => JSON.stringify(value)).join('\n') +
      (plans.length ? '\n' : ''),
  );
  await writeFile(
    join(options.outputDir, 'tool-log.jsonl'),
    toolLogs.map((value) => JSON.stringify(value)).join('\n') +
      (toolLogs.length ? '\n' : ''),
  );
  return { plans, toolLogs };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    const args = parseCliArgs(process.argv.slice(2));
    if (args.help) {
      console.log(usage());
    } else {
      const evaluationArgs =
        /** @type {{ dataDir: string, requestsPath: string, outputDir: string, weatherPath: string|null, modelName?: string }} */ (
          args
        );
      const result = await runEvaluation(evaluationArgs);
      console.log(
        JSON.stringify({
          cases: result.plans.length,
          plansPath: join(evaluationArgs.outputDir, 'plans.jsonl'),
          toolLogPath: join(evaluationArgs.outputDir, 'tool-log.jsonl'),
        }),
      );
    }
  } catch (error) {
    console.error(publicError(error).message);
    console.error(usage());
    process.exitCode = 1;
  }
}
