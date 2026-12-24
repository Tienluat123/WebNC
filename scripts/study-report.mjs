// Build the agent/manual comparison (#48) from the deployed run log only.
//   node --env-file=.env scripts/study-report.mjs docs/study/runs.json
// Reads run_events in a READ ONLY transaction, writes the raw lines next to the
// runs file and prints the tables. It never invents or fills a missing run.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';

const seconds = (ms) => (ms / 1000).toFixed(1);
const studyDirectory = resolve(process.cwd(), 'docs/study');

function resolveStudyFile(input) {
  const candidate = resolve(process.cwd(), input);
  const relativePath = relative(studyDirectory, candidate);
  if (
    !relativePath ||
    relativePath === '..' ||
    relativePath.startsWith(`..${sep}`) ||
    isAbsolute(relativePath)
  ) {
    throw new Error('The runs file must be inside docs/study.');
  }
  return candidate;
}

/** Measure one run from its ordered events, up to the first Save. */
export function measureRun(events, mode) {
  const opened = events[0];
  if (opened?.event !== 'request_opened')
    throw new Error('The run does not start with request_opened.');
  if (opened.metrics.mode !== mode)
    throw new Error(`Expected a ${mode} run, found ${opened.metrics.mode}.`);
  const end = events.findIndex(({ event }) => event === 'plan_saved');
  if (end < 0) throw new Error('The run has no plan_saved event.');
  const work = events.slice(0, end + 1);
  const of = (name) => work.filter(({ event }) => event === name);
  if (mode === 'manual' && of('model_call').length)
    throw new Error('A manual run contains a model call.');
  if (mode === 'ai' && !of('model_call').length)
    throw new Error('An AI run contains no model call.');
  const blocked = of('validator_run').filter(({ metrics }) => !metrics.valid);
  return {
    // Date.parse on a Date from the database would drop the milliseconds.
    ms: new Date(work[end].time).getTime() - new Date(opened.time).getTime(),
    blockedRuns: blocked.length,
    violations: blocked.reduce(
      (sum, { metrics }) => sum + metrics.violations,
      0,
    ),
    repairs: of('repair_round').length,
    edits: of('schedule_edited').filter(
      ({ metrics }) => metrics.source === 'manual',
    ).length,
    limits: of('run_limited').map(({ metrics }) => metrics.reason),
  };
}

export function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = sorted.length / 2;
  return sorted.length % 2
    ? sorted[Math.floor(middle)]
    : (sorted[middle - 1] + sorted[middle]) / 2;
}

/** Compare every recorded pair. Throws on a duplicated or unusable run. */
export function compare(runs, eventsByRun) {
  const ids = runs.flatMap(({ aiRun, manualRun }) => [aiRun, manualRun]);
  if (new Set(ids).size !== ids.length)
    throw new Error('The same run is used twice.');
  const rows = runs.map((run) => {
    const measure = (id, mode) => {
      try {
        return measureRun(eventsByRun.get(id) ?? [], mode);
      } catch (error) {
        throw new Error(`${run.id} ${mode}: ${error.message}`, {
          cause: error,
        });
      }
    };
    const ai = measure(run.aiRun, 'ai');
    const manual = measure(run.manualRun, 'manual');
    // The declared order must match the log, not the plan on paper.
    const opened = (id) => Date.parse(eventsByRun.get(id)[0].time);
    const first = opened(run.aiRun) < opened(run.manualRun) ? 'ai' : 'manual';
    return { ...run, ai, manual, first, ratio: ai.ms / manual.ms };
  });
  const ratio = median(rows.map((row) => row.ratio));
  return { rows, median: ratio, met: ratio <= 0.5 };
}

export function toMarkdown({ rows, median: middle, met }) {
  const lines = [
    '| Request | Làm trước | Người làm | Đã thấy request | AI (giây) | Tay (giây) | AI ÷ tay | Vi phạm bị chặn AI / tay | Lượt AI tự sửa | Lần người sửa lịch AI |',
    '| --- | --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |',
    ...rows.map(
      (row) =>
        `| ${row.id} | ${row.first === 'ai' ? 'AI' : 'Tay'} | ${row.operator} | ${row.seen} | ${seconds(row.ai.ms)} | ${seconds(row.manual.ms)} | ${row.ratio.toFixed(2)} | ${row.ai.violations} / ${row.manual.violations} | ${row.ai.repairs} | ${row.ai.edits} |`,
    ),
    '',
    `Số cặp: ${rows.length}/10. Trung vị AI ÷ tay: **${middle.toFixed(2)}**. Mục tiêu không quá 0,50: **${met ? 'đạt' : 'không đạt'}**.`,
    `AI chậm hơn tay ở: ${
      rows
        .filter((row) => row.ratio > 1)
        .map((row) => row.id)
        .join(', ') || 'không có request nào'
    }.`,
  ];
  return lines.join('\n');
}

async function main(file) {
  const runs = JSON.parse(readFileSync(file, 'utf8')).filter(
    (run) => run.aiRun && run.manualRun,
  );
  if (!runs.length) throw new Error('No complete pair is recorded yet.');
  const { default: pg } = await import('pg');
  const client = new pg.Client({
    connectionString: process.env.DATABASE_URL,
    connectionTimeoutMillis: 15_000,
  });
  const eventsByRun = new Map();
  try {
    await client.connect();
    await client.query('BEGIN READ ONLY');
    for (const id of runs.flatMap((run) => [run.aiRun, run.manualRun])) {
      const { rows } = await client.query(
        `SELECT level, time, service, run_id AS "runId", event, metrics
         FROM public.run_events WHERE run_id = $1 ORDER BY run_events.id`,
        [id],
      );
      eventsByRun.set(id, rows);
    }
    await client.query('ROLLBACK');
  } catch (error) {
    // Never print the driver message: it can name the database host or user.
    throw new Error(
      `Could not read the run log (${error.code ?? 'unknown'}).`,
      {
        cause: undefined,
      },
    );
  } finally {
    await client.end().catch(() => {});
  }
  const result = compare(runs, eventsByRun);
  writeFileSync(
    join(dirname(file), 'events.jsonl'),
    [...eventsByRun.values()]
      .flat()
      .map((entry) => `${JSON.stringify(entry)}\n`)
      .join(''),
  );
  console.log(toMarkdown(result));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  try {
    await main(resolveStudyFile(process.argv[2] ?? 'docs/study/runs.json'));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
