// Stop a change that edits the published eval files or weakens an old test.
//   node scripts/check-protected.mjs                 compare hashes only
//   node scripts/check-protected.mjs --base HEAD^1   also check the diff (or origin/main)
//   node scripts/check-protected.mjs --write         print a new hash list
// In a CI pull request, an approval label from someone other than the author
// lets old tests change. Nothing lets the published files change.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

export const APPROVAL_LABEL = 'test-change-approved';
// A fixed list, so an argument can never reach Git as an option.
const BASES = ['HEAD^1', 'origin/main'];
// Fixed places, so another program named git on PATH is never run.
const GIT = ['/usr/bin/git', 'C:/Program Files/Git/cmd/git.exe'].find((path) =>
  existsSync(path),
);
const HASH_LIST = 'scripts/protected-files.json';
const PUBLISHED = ['travel-eval/', 'backend/data/class/'];
// This script is guarded like a test, so a pull request cannot quietly relax it.
const GUARDED = [
  'backend/test/',
  'eval-inputs/',
  'scripts/check-protected.mjs',
];
const DISABLES_TEST =
  /\.(?:skip|todo|only)\b|\b(?:skip|todo|only)\s*:|\bprocess\.exit\b/;

/** Git on Windows checks out CRLF, so line ends are normalized before hashing.
 * @param {string} root @returns {Record<string, string>} */
export function hashPublished(root) {
  /** @type {Record<string, string>} */
  const hashes = {};
  for (const folder of PUBLISHED)
    for (const entry of readdirSync(join(root, folder), {
      recursive: true,
      withFileTypes: true,
    })) {
      // Hidden files such as .DS_Store are not published data.
      if (!entry.isFile() || entry.name.startsWith('.')) continue;
      const path = join(entry.parentPath, entry.name);
      const text = readFileSync(path, 'latin1').replaceAll('\r\n', '\n');
      const name = path.slice(join(root, '/').length).replaceAll('\\', '/');
      hashes[name] = createHash('sha256').update(text, 'latin1').digest('hex');
    }
  return hashes;
}

/** @param {Record<string, string>} expected
 * @param {Record<string, string>} actual */
export function compareHashes(expected, actual) {
  return [...new Set([...Object.keys(expected), ...Object.keys(actual)])]
    .sort((a, b) => a.localeCompare(b))
    .filter((name) => expected[name] !== actual[name])
    .map((name) => {
      if (!actual[name]) return `${name}: published file is missing`;
      if (!expected[name]) return `${name}: extra file in a published folder`;
      return `${name}: published file was changed`;
    });
}

/** Only additions to an old test pass, unless an added line can disable tests.
 * @param {string} diff @returns {string | null} the problem, or null */
function weakens(diff) {
  const lines = diff
    .split('\n@@')
    .slice(1)
    .flatMap((hunk) => hunk.split('\n').slice(1));
  if (!lines.length || lines.some((line) => line.startsWith('-')))
    return 'lines of an old test or eval file were changed';
  return lines.some((line) => line.startsWith('+') && DISABLES_TEST.test(line))
    ? 'an added line can turn tests off'
    : null;
}

/** @param {string} root @param {string} base */
export function checkDiff(root, base) {
  if (!GIT) throw new Error('Git was not found in its usual place.');
  const git = (...args) =>
    execFileSync(GIT, ['-c', 'core.quotepath=off', ...args], {
      cwd: root,
      encoding: 'utf8',
      maxBuffer: 64 * 1024 * 1024,
    });
  const from = git('merge-base', base, 'HEAD').trim();
  // Without rename detection a moved file counts as a deletion. New files pass.
  const changes = git('diff', '--name-status', '--no-renames', from, 'HEAD')
    .split('\n')
    .filter((line) => line && !line.startsWith('A'))
    .map((line) => line.split('\t'));
  const published = [];
  const tests = [];
  for (const [status, name] of changes) {
    const inside = (paths) => paths.some((path) => name.startsWith(path));
    if (inside([HASH_LIST, ...PUBLISHED]))
      published.push(`${name}: published file or its hash`);
    else if (inside(GUARDED)) {
      const problem =
        status === 'D'
          ? 'old test or eval file was deleted or moved'
          : weakens(
              git('diff', '-U0', '--no-renames', from, 'HEAD', '--', name),
            );
      if (problem) tests.push(`${name}: ${problem}`);
    }
  }
  return { published, tests };
}

/** Labels are read live, so re-running a red job sees a new label.
 * @param {{repo: string, number: string, token?: string, fetchImpl?: typeof fetch}} options
 * @returns {Promise<string | null>} the approver, or null */
export async function findApprover({ repo, number, token, fetchImpl = fetch }) {
  const get = async (path) => {
    const response = await fetchImpl(
      `https://api.github.com/repos/${repo}/${path}`,
      {
        headers: {
          accept: 'application/vnd.github+json',
          ...(token ? { authorization: `Bearer ${token}` } : {}),
        },
        signal: AbortSignal.timeout(15000),
      },
    );
    if (!response.ok) throw new Error(`GitHub answered ${response.status}.`);
    return response.json();
  };
  const pull = await get(`pulls/${number}`);
  if (!pull.labels.some((label) => label.name === APPROVAL_LABEL)) return null;
  let approver = null;
  for (let page = 1; ; page++) {
    const events = await get(
      `issues/${number}/events?per_page=100&page=${page}`,
    );
    for (const event of events)
      if (event.event === 'labeled' && event.label?.name === APPROVAL_LABEL)
        approver = event.actor?.login ?? null;
    if (events.length < 100) break;
  }
  return approver && approver !== pull.user.login ? approver : null;
}

/** @param {string} root @param {string} requested */
async function diffFailures(root, requested) {
  const base = BASES.find((ref) => ref === requested);
  if (!base) throw new Error(`--base must be ${BASES.join(' or ')}.`);
  const { published, tests } = checkDiff(root, base);
  if (!tests.length) return published;
  const { GITHUB_REPOSITORY: repo, PR_NUMBER: number } = process.env;
  const token = process.env.GITHUB_TOKEN;
  const approver =
    repo && number ? await findApprover({ repo, number, token }) : null;
  if (approver) {
    console.log(`Approved by ${approver}:\n  ${tests.join('\n  ')}`);
    return published;
  }
  return [
    ...published,
    ...tests,
    `If these test changes are right, a member other than the author adds ` +
      `the label "${APPROVAL_LABEL}" and re-runs this job.`,
  ];
}

async function main() {
  const { values } = parseArgs({
    options: { base: { type: 'string' }, write: { type: 'boolean' } },
  });
  const root = process.cwd();
  const actual = hashPublished(root);
  if (values.write) return console.log(JSON.stringify(actual, null, 2));
  const failures = compareHashes(
    JSON.parse(readFileSync(join(root, HASH_LIST), 'utf8')),
    actual,
  );
  if (values.base !== undefined)
    failures.push(...(await diffFailures(root, values.base)));
  if (failures.length) {
    console.error(`Protected files check FAILED:\n  ${failures.join('\n  ')}`);
    process.exitCode = 1;
  } else
    console.log(
      `Protected files check passed: ${Object.keys(actual).length} published files match.`,
    );
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
)
  try {
    await main();
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  }
