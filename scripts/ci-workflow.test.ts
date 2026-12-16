import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {describe, expect, test} from 'vitest';

const workflow = readFileSync(
  resolve(import.meta.dirname, '..', '.github', 'workflows', 'ci.yaml'),
  'utf8',
);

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

  test('does not run E2E', () => {
    expect(workflow).not.toContain('test:e2e');
  });

  test('pins every action to a full commit SHA', () => {
    const uses = workflow.match(/^\s*(?:-\s+)?uses:.*$/gmu) ?? [];
    expect(uses.length).toBeGreaterThan(0);
    for (const line of uses) expect(line).toMatch(/@[0-9a-f]{40}(\s|$)/u);
  });
});
