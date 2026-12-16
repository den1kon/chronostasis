import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {describe, expect, test} from 'vitest';

const workflow = readFileSync(
  resolve(import.meta.dirname, '..', '.github', 'workflows', 'ci.yaml'),
  'utf8',
);

// Returns the text of every `run:` step, including block scalars, by
// indentation, so untrusted expressions inside shell text can be detected.
function runScripts() {
  const lines = workflow.split('\n');
  const scripts: string[] = [];
  lines.forEach((line, index) => {
    const match = /^(\s*(?:-\s+)?)run:(.*)$/u.exec(line);
    if (!match) return;
    const indent = (match[1] ?? '').length;
    const body = [match[2] ?? ''];
    for (const next of lines.slice(index + 1)) {
      const nextIndent = /^\s*/u.exec(next)?.[0].length ?? 0;
      if (next.trim() && nextIndent <= indent) break;
      body.push(next);
    }
    scripts.push(body.join('\n'));
  });
  return scripts;
}

describe('CI workflow', () => {
  test('runs for pull requests into integration and main', () => {
    expect(workflow).toMatch(
      /pull_request:\s*\n\s+branches: \[integration, main\]/u,
    );
  });

  test('grants read-only repository permissions', () => {
    expect(workflow).toMatch(/permissions:\s*\n\s+contents: read/u);
  });

  test.each([
    'pnpm install --frozen-lockfile',
    'pnpm format:check',
    'pnpm lint',
    'pnpm typecheck',
    'pnpm typecheck:deployment',
    'pnpm test:unit',
    'pnpm test:hooks',
    'pnpm build',
    'pnpm test:integration',
    'pnpm audit --prod --audit-level=high',
    'pnpm db:generate',
  ])('runs %s', command => {
    expect(workflow).toContain(command);
  });

  test('keeps the audit job advisory', () => {
    expect(workflow).toMatch(
      /\n {2}audit:\n(?: {4}[^\n]*\n)*? {4}continue-on-error: true\n/u,
    );
  });

  test('does not run E2E', () => {
    expect(workflow).not.toContain('test:e2e');
  });

  test('runs the PR policy check with refs passed only through env', () => {
    expect(workflow).toContain('node scripts/check-pr-policy.mjs');
    for (const script of runScripts())
      expect(script).not.toMatch(/github\.(head|base)_ref/u);
  });

  test('pins every action to a full commit SHA', () => {
    const uses = workflow.match(/^\s*(?:-\s+)?uses:.*$/gmu) ?? [];
    expect(uses.length).toBeGreaterThan(0);
    for (const line of uses) expect(line).toMatch(/@[0-9a-f]{40}(\s|$)/u);
  });
});
