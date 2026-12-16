import {spawnSync} from 'node:child_process';
import {realpathSync} from 'node:fs';
import {fileURLToPath} from 'node:url';

import {validateCommitMessage} from './commit-policy.mjs';

// Checks the head branch name and every non-merge commit of a pull request into
// `integration`; returns violation messages (empty when the policy is met).
export function validatePolicy({baseRef, headRef, commits}) {
  if (baseRef !== 'integration') return [];
  const ticket = /^(?:feature|bugfix|maintenance)\/(CHR-\d+)$/u.exec(
    headRef,
  )?.[1];
  if (!ticket)
    return [
      `Branch "${headRef}" must be feature/CHR-N, bugfix/CHR-N or maintenance/CHR-N.`,
    ];

  const violations = [];
  for (const {sha, message} of commits) {
    for (const reason of validateCommitMessage({ticket, message}))
      violations.push(`Commit ${sha.slice(0, 7)}: ${reason}`);
  }
  return violations;
}

// Reads the PR refs from the environment and the commits from git; only fixed
// arguments are passed to git and the base ref is checked before use.
function main() {
  const baseRef = process.env['GITHUB_BASE_REF'] ?? '';
  const headRef = process.env['GITHUB_HEAD_REF'] ?? '';
  let commits = [];
  if (baseRef === 'integration') {
    const log = spawnSync(
      'git',
      [
        'log',
        '--no-merges',
        '--format=%H%x00%B%x01',
        `origin/${baseRef}..HEAD`,
      ],
      {encoding: 'utf8'},
    );
    if (log.status !== 0) {
      console.error('Unable to read the pull request commits.');
      process.exitCode = 1;
      return;
    }
    commits = log.stdout
      .split('\x01')
      .map(record => record.replace(/^\n/u, ''))
      .filter(record => record.includes('\0'))
      .map(record => {
        const [sha = '', message = ''] = record.split('\0');
        return {sha, message};
      });
  }
  const violations = validatePolicy({baseRef, headRef, commits});
  for (const violation of violations) console.error(violation);
  if (violations.length > 0) process.exitCode = 1;
}

if (
  process.argv[1] &&
  realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)
)
  main();
