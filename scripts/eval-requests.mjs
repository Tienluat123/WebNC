// Join eval request files into one, optionally keeping only some ids.
//   node scripts/eval-requests.mjs --out <file> [--only id,id] <requests.jsonl>...
// A named id that is missing is an error, so the CI gate cannot shrink unnoticed.
import { readFileSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';

try {
  const { values, positionals } = parseArgs({
    options: { out: { type: 'string' }, only: { type: 'string' } },
    allowPositionals: true,
  });
  if (!values.out || !positionals.length)
    throw new Error('--out and at least one requests file are required.');
  const requests = new Map();
  for (const path of positionals) {
    const lines = readFileSync(path, 'utf8')
      .split(/\r?\n/)
      .filter((line) => line.trim());
    if (!lines.length) throw new Error(`${path} has no requests.`);
    for (const line of lines) {
      const { id } = JSON.parse(line);
      if (requests.has(id)) throw new Error(`Duplicate request ${id}.`);
      requests.set(id, line);
    }
  }
  const only = values.only?.split(',') ?? [...requests.keys()];
  const missing = only.filter((id) => !requests.has(id));
  if (missing.length) throw new Error(`Missing requests: ${missing.join()}.`);
  const kept = [...requests.keys()].filter((id) => only.includes(id));
  writeFileSync(
    values.out,
    kept.map((id) => requests.get(id)).join('\n') + '\n',
  );
  console.log(`${kept.length} requests: ${kept.join(' ')}`);
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
