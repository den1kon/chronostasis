import {readdirSync} from 'node:fs';
import {dirname, resolve} from 'node:path';
import ts from 'typescript';
import {expect, it} from 'vitest';

it('typechecks function entrypoints with Vercel defaults applied before extends', () => {
  const configPath = resolve('apps/web/tsconfig.json');
  const result = ts.readConfigFile(configPath, path => ts.sys.readFile(path));
  expect(result.error).toBeUndefined();
  const config = result.config as {
    compilerOptions: {
      target?: string;
      module?: string;
      moduleResolution?: string;
      strict?: boolean;
    };
  };

  // @vercel/node fixes the raw config before TypeScript resolves inheritance.
  // Its Node >=16 defaults must not override the project's runtime and strictness.
  config.compilerOptions.target ??= 'ES2021';
  if (config.compilerOptions.module === undefined) {
    Object.assign(config.compilerOptions, {
      module: 'NodeNext',
      moduleResolution: 'NodeNext',
      strict: false,
    });
  }
  const parsed = ts.parseJsonConfigFileContent(
    config,
    ts.sys,
    dirname(configPath),
    undefined,
    configPath,
  );
  const rootNames = readdirSync(resolve('apps/web/api'), {
    recursive: true,
    encoding: 'utf8',
  })
    .filter(name => name.endsWith('.ts'))
    .map(name => resolve('apps/web/api', name));
  expect(rootNames.length).toBeGreaterThan(0);
  const program = ts.createProgram(rootNames, {
    ...parsed.options,
    noEmit: true,
  });
  const diagnostics = ts.getPreEmitDiagnostics(program);
  expect(
    diagnostics.map(diagnostic =>
      ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n'),
    ),
  ).toEqual([]);
}, 15_000);
