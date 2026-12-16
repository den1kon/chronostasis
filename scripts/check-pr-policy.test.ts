import {describe, expect, test} from 'vitest';
import {validatePolicy} from './check-pr-policy.mjs';

const commit = (message: string, sha = 'abc1234') => ({sha, message});
const check = (
  commits: {sha: string; message: string}[],
  headRef = 'feature/CHR-34',
  baseRef = 'integration',
) => validatePolicy({baseRef, headRef, commits});

describe('branch policy', () => {
  test('ignores pull requests into other branches', () => {
    expect(check([commit('bad subject')], 'dependabot/x', 'main')).toEqual([]);
  });

  test.each(['feature/CHR-34', 'bugfix/CHR-2', 'maintenance/CHR-5'])(
    'accepts head branch %s',
    head => {
      const ticket = /CHR-\d+$/u.exec(head)?.[0] ?? '';
      expect(check([commit(`[${ticket}] add thing\n`)], head)).toEqual([]);
    },
  );

  test.each(['dependabot/x', 'feature/CHR-', 'CHR-34'])(
    'rejects head branch %s',
    head => {
      expect(check([], head)).toHaveLength(1);
    },
  );
});

describe('commit policy', () => {
  test('accepts a well-formed commit with a trailing newline', () => {
    expect(check([commit('[CHR-34] add thing\n')])).toEqual([]);
  });

  test('accepts a 50-character description', () => {
    expect(check([commit(`[CHR-34] ${'x'.repeat(50)}`)])).toEqual([]);
  });

  test.each([
    ['wrong ticket', '[CHR-35] add thing'],
    ['missing prefix', 'add thing'],
    ['double prefix', '[CHR-34] [CHR-34] add thing'],
    ['conventional prefix', 'feat: add thing'],
    ['uppercase description', '[CHR-34] Add thing'],
    ['51-character description', `[CHR-34] ${'x'.repeat(51)}`],
    ['a body', '[CHR-34] add thing\n\nbody text'],
    ['a trailer', '[CHR-34] add thing\n\nCo-Authored-By: A <a@b.invalid>'],
  ])('rejects %s and names the SHA', (_name, message) => {
    const violations = check([commit(message, 'deadbee')]);
    expect(violations).toHaveLength(1);
    expect(violations[0]).toContain('deadbee');
  });

  test('rejects a conventional prefix after the ticket prefix', () => {
    expect(check([commit('[CHR-34] feat: add thing')])).toHaveLength(1);
  });
});
