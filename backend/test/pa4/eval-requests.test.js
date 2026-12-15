import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const dir = mkdtempSync(join(tmpdir(), 'eval-requests-'));
const file = (name, ...ids) => {
  const path = join(dir, name);
  writeFileSync(path, ids.map((id) => JSON.stringify({ id })).join('\n'));
  return path;
};
const teacher = file('teacher.jsonl', 'd01', 'd02');
const own = file('own.jsonl', 'w01', 'w02');
let runs = 0;
function select(...args) {
  const out = join(dir, `out-${++runs}.jsonl`);
  const { status, stderr } = spawnSync(
    process.execPath,
    ['scripts/eval-requests.mjs', '--out', out, ...args],
    { encoding: 'utf8' },
  );
  const ids = existsSync(out)
    ? readFileSync(out, 'utf8')
        .trim()
        .split('\n')
        .map((line) => JSON.parse(line).id)
    : null;
  return { status, stderr, ids };
}

test('without a selection every request of every file is kept', () => {
  assert.deepEqual(select(teacher, own).ids, ['d01', 'd02', 'w01', 'w02']);
});

test('--only keeps the named requests', () => {
  assert.deepEqual(select('--only', 'w02,d01', teacher, own).ids, [
    'd01',
    'w02',
  ]);
});

test('a request that is gone fails instead of shrinking the gate', () => {
  const missing = select('--only', 'd01,w09', teacher, own);
  assert.equal(missing.status, 1);
  assert.match(missing.stderr, /w09/);
  assert.equal(missing.ids, null);
  for (const args of [
    [join(dir, 'nowhere.jsonl')],
    [file('empty.jsonl')],
    [teacher, teacher],
    [],
  ])
    assert.equal(select(...args).status, 1);
});
