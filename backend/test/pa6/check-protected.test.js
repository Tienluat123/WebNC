import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import {
  appendFileSync,
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import {
  APPROVAL_LABEL,
  checkDiff,
  compareHashes,
  findApprover,
  hashPublished,
} from '../../../scripts/check-protected.mjs';

const script = resolve('scripts/check-protected.mjs');
const evalFile = 'travel-eval/eval.mjs';
const oldTest = 'backend/test/old.test.js';

/** A small repository with published files, one old test and a base commit. */
function repository(t) {
  const root = mkdtempSync(join(tmpdir(), 'protected-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  for (const folder of [
    'travel-eval',
    'backend/data/class',
    'backend/test',
    'scripts',
  ])
    mkdirSync(join(root, folder), { recursive: true });
  writeFileSync(join(root, evalFile), 'score();\nreport();\n');
  writeFileSync(join(root, 'backend/data/class/places.json'), '[]\n');
  writeFileSync(join(root, oldTest), "test('a', () => {});\n");
  cpSync(script, join(root, 'scripts/check-protected.mjs'));
  writeFileSync(
    join(root, 'scripts/protected-files.json'),
    JSON.stringify(hashPublished(root)),
  );
  const git = (...args) =>
    execFileSync(
      'git',
      [
        ...['-c', 'user.name=Test', '-c', 'user.email=test@example.invalid'],
        ...['-c', 'core.autocrlf=false', '-c', 'commit.gpgsign=false', ...args],
      ],
      { cwd: root, stdio: 'pipe' },
    );
  git('init', '-q');
  git('add', '.');
  git('commit', '-qm', 'base');
  git('tag', 'base');
  return {
    root,
    path: (name) => join(root, name),
    commit() {
      git('add', '-A');
      git('commit', '-qm', 'change');
      return checkDiff(root, 'base');
    },
    run(...args) {
      const env = { ...process.env };
      delete env.GITHUB_REPOSITORY;
      delete env.PR_NUMBER;
      return spawnSync(
        process.execPath,
        ['scripts/check-protected.mjs', ...args],
        { cwd: root, encoding: 'utf8', env },
      );
    },
  };
}

test('the published files of this repository match their hashes', () => {
  assert.deepEqual(
    compareHashes(
      JSON.parse(readFileSync('scripts/protected-files.json', 'utf8')),
      hashPublished(process.cwd()),
    ),
    [],
  );
});

test('one changed character in eval.mjs fails and restoring it passes', (t) => {
  const repo = repository(t);
  assert.equal(repo.run().status, 0);
  writeFileSync(repo.path(evalFile), 'score();\nreport()!\n');
  const red = repo.run();
  assert.equal(red.status, 1);
  assert.match(
    red.stderr,
    /travel-eval\/eval\.mjs: published file was changed/,
  );
  writeFileSync(repo.path(evalFile), 'score();\nreport();\n');
  assert.equal(repo.run().status, 0);
});

test('Windows line ends pass; a missing or extra published file fails', (t) => {
  const repo = repository(t);
  writeFileSync(repo.path(evalFile), 'score();\r\nreport();\r\n');
  assert.equal(repo.run().status, 0);
  writeFileSync(repo.path('travel-eval/extra.json'), '{}');
  assert.match(repo.run().stderr, /extra file/);
  rmSync(repo.path('travel-eval/extra.json'));
  rmSync(repo.path('backend/data/class/places.json'));
  assert.match(repo.run().stderr, /places\.json: published file is missing/);
});

test('updating the hash list together with eval.mjs is still refused', (t) => {
  const repo = repository(t);
  writeFileSync(repo.path(evalFile), 'pass();\n');
  writeFileSync(
    repo.path('scripts/protected-files.json'),
    JSON.stringify(hashPublished(repo.root)),
  );
  assert.equal(repo.run().status, 0, 'the hashes alone cannot see this');
  assert.equal(repo.commit().published.length, 2);
  assert.equal(repo.run('--base', 'HEAD^1').status, 1);
});

test('new test files and tests added to an old file pass', (t) => {
  const repo = repository(t);
  writeFileSync(repo.path('backend/test/new.test.js'), "test('b');\n");
  appendFileSync(repo.path(oldTest), "test('c', () => {});\n");
  assert.deepEqual(repo.commit(), { published: [], tests: [] });
  assert.equal(repo.run('--base', 'HEAD^1').status, 0);
});

/** @type {[string, (repo: ReturnType<typeof repository>) => void][]} */
const weakened = [
  ['edited', (repo) => writeFileSync(repo.path(oldTest), "test('a', null);\n")],
  ['deleted', (repo) => rmSync(repo.path(oldTest))],
  [
    'moved',
    (repo) =>
      renameSync(repo.path(oldTest), repo.path('backend/test/moved.test.js')),
  ],
  [
    'skipped by an added line',
    (repo) => appendFileSync(repo.path(oldTest), "test.skip('a');\n"),
  ],
];
for (const [name, change] of weakened)
  test(`an old test that was ${name} fails without an approval`, (t) => {
    const repo = repository(t);
    change(repo);
    assert.equal(repo.commit().tests.length, 1);
    const red = repo.run('--base', 'HEAD^1');
    assert.equal(red.status, 1);
    assert.match(red.stderr, new RegExp(APPROVAL_LABEL));
  });

test('relaxing the check itself needs an approval', (t) => {
  const repo = repository(t);
  writeFileSync(repo.path('scripts/check-protected.mjs'), '');
  assert.equal(repo.commit().tests.length, 1);
});

test('only the label from someone other than the author approves', async () => {
  const labeled = (login) => ({
    event: 'labeled',
    label: { name: APPROVAL_LABEL },
    actor: { login },
  });
  const approver = (labels, events) =>
    findApprover({
      repo: 'team/app',
      number: '7',
      fetchImpl: /** @type {typeof fetch} */ (
        async (url) =>
          Response.json(
            String(url).includes('/events')
              ? events
              : {
                  user: { login: 'author' },
                  labels: labels.map((name) => ({ name })),
                },
          )
      ),
    });
  assert.equal(await approver([APPROVAL_LABEL], [labeled('member')]), 'member');
  assert.equal(await approver([APPROVAL_LABEL], [labeled('author')]), null);
  assert.equal(await approver([], [labeled('member')]), null, 'label removed');
  assert.equal(await approver(['pa6'], []), null);
});

test('a base that git would read as an option is refused', (t) => {
  const repo = repository(t);
  for (const base of ['--output=x', '', 'other']) {
    const red = repo.run(`--base=${base}`);
    assert.equal(red.status, 1);
    assert.match(red.stderr, /--base must be/);
  }
});
