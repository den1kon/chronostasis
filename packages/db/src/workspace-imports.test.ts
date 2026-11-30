import {readdirSync, readFileSync} from 'node:fs';
import {join} from 'node:path';
import {describe, expect, it} from 'vitest';

const packagesDirectory = new URL('../../', import.meta.url).pathname;

// Lists production TypeScript sources under each package's src directory.
function productionSources(): string[] {
  const files: string[] = [];
  const visit = (directory: string) => {
    for (const entry of readdirSync(directory, {withFileTypes: true})) {
      const path = join(directory, entry.name);
      if (entry.isDirectory()) visit(path);
      else if (entry.name.endsWith('.ts') && !entry.name.endsWith('.test.ts'))
        files.push(path);
    }
  };
  for (const pkg of readdirSync(packagesDirectory, {withFileTypes: true})) {
    if (pkg.isDirectory() && pkg.name !== 'node_modules')
      try {
        visit(join(packagesDirectory, pkg.name, 'src'));
      } catch {
        // Package without a src directory.
      }
  }
  return files;
}

describe('workspace imports', () => {
  // Vercel's function tracer does not follow pnpm workspace symlinks, so a bare
  // '@chronostasis/*' import is missing at runtime (ERR_MODULE_NOT_FOUND).
  it('uses relative paths for sibling workspace packages', () => {
    const offenders = productionSources().filter(file =>
      /from\s+'@chronostasis\//.test(readFileSync(file, 'utf8')),
    );
    expect(offenders).toEqual([]);
  });
});
