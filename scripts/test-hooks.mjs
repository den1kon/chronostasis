import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {
  chmodSync,
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname, join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {test} from 'node:test';

const sourceRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const hook = join(sourceRoot, '.githooks', 'commit-msg');
const installer = join(sourceRoot, 'scripts', 'install-hooks.mjs');

// Real temporary Git repositories catch wrong branch parsing, accidental message
// rewrites, and destructive hook installation without touching the working repo.
function fixture(t, branch = 'feature/CHR-1234') {
  const root = mkdtempSync(join(tmpdir(), 'chronostasis hooks '));
  t.after(() => rmSync(root, {recursive: true, force: true}));
  const env = {
    ...process.env,
    GIT_CONFIG_NOSYSTEM: '1',
    GIT_CONFIG_GLOBAL: '/dev/null',
  };
  for (const key of Object.keys(env)) {
    if (
      key.startsWith('GIT_') &&
      !['GIT_CONFIG_NOSYSTEM', 'GIT_CONFIG_GLOBAL'].includes(key)
    )
      delete env[key];
  }
  const run = (command, args, extraEnv = {}) =>
    spawnSync(command, args, {
      cwd: root,
      env: {...env, ...extraEnv},
      encoding: 'utf8',
    });
  const git = (...args) => {
    const result = run('git', args);
    assert.equal(result.status, 0, result.stderr);
    return result.stdout.trim();
  };
  git('init', '--quiet', `--initial-branch=${branch}`);
  const messagePath = join(root, 'commit message.txt');
  const withFakePreCommit = () => {
    const bin = join(root, 'bin');
    const executable = join(bin, 'pre-commit');
    mkdirSync(bin, {recursive: true});
    writeFileSync(
      executable,
      '#!/bin/sh\nif [ "$1" = "--version" ]; then echo "pre-commit 3.8.0"; exit 0; fi\nprintf "%s\\n" "$*" >> "$PRECOMMIT_LOG"\n',
    );
    chmodSync(executable, 0o755);
    return {
      PATH: `${bin}:${process.env['PATH'] ?? ''}`,
      PRECOMMIT_LOG: join(root, 'pre-commit.log'),
    };
  };
  return {
    root,
    git,
    run,
    withFakePreCommit,
    gitWithEnv(extraEnv, ...args) {
      const result = run('git', args, extraEnv);
      assert.equal(result.status, 0, result.stderr);
      return result.stdout.trim();
    },
    apply(message) {
      writeFileSync(messagePath, message);
      const result = run('sh', [hook, messagePath]);
      return {...result, message: readFileSync(messagePath, 'utf8')};
    },
    // Simulates a merge in progress: Git writes MERGE_HEAD while it edits the
    // message of a real merge commit.
    startMerge() {
      git(
        '-c',
        'user.name=Hook Test',
        '-c',
        'user.email=hooks@example.invalid',
        'commit',
        '--allow-empty',
        '--no-verify',
        '-m',
        'fixture',
      );
      writeFileSync(
        join(root, '.git', 'MERGE_HEAD'),
        `${git('rev-parse', 'HEAD')}\n`,
      );
    },
    install(extraEnv = {}) {
      return run(process.execPath, [installer], extraEnv);
    },
    copyHookFiles() {
      for (const relative of [
        '.githooks/pre-commit',
        '.githooks/commit-msg',
        'scripts/prefix-commit.mjs',
        'scripts/commit-policy.mjs',
        '.pre-commit-config.yaml',
      ]) {
        const target = join(root, relative);
        mkdirSync(dirname(target), {recursive: true});
        copyFileSync(join(sourceRoot, relative), target);
      }
      chmodSync(join(root, '.githooks/pre-commit'), 0o755);
      chmodSync(join(root, '.githooks/commit-msg'), 0o755);
    },
  };
}

for (const branch of [
  'feature/CHR-1234',
  'bugfix/CHR-2',
  'maintenance/CHR-5',
]) {
  test(`prefixes the ticket on ${branch}`, t => {
    const repo = fixture(t, branch);
    const result = repo.apply('add timer\n');
    const expected = {
      'feature/CHR-1234': '[CHR-1234] add timer\n',
      'bugfix/CHR-2': '[CHR-2] add timer\n',
      'maintenance/CHR-5': '[CHR-5] add timer\n',
    };
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.message, expected[branch]);
  });
}

test('does not duplicate the matching prefix when invoked twice', t => {
  const repo = fixture(t);
  const first = repo.apply('normalize tokens\n');
  const second = repo.apply(first.message);
  assert.equal(first.status, 0, first.stderr);
  assert.equal(second.status, 0, second.stderr);
  assert.equal(second.message, '[CHR-1234] normalize tokens\n');
});

for (const message of [
  '[CHR-99] normalize tokens\n',
  '[FFMTHV-6299] normalize tokens\n',
  '[CHR-1234] [CHR-1234] normalize tokens\n',
  '[CHR-1234] [CHR-99] normalize tokens\n',
  '[CHR-1234]normalize tokens\n',
  '[CHR-1234] \n',
]) {
  test(`rejects invalid prefix without modifying message: ${message.trim()}`, t => {
    const result = fixture(t).apply(message);
    assert.notEqual(result.status, 0);
    assert.equal(result.message, message);
  });
}

for (const branch of [
  'feature/CHR-nope',
  'bugfix/ABC-2',
  'maintenance/CHR-3/extra',
  'feature/CHR-',
  'feature/CHR-5-extra',
]) {
  test(`rejects malformed ticket branch ${branch}`, t => {
    const result = fixture(t, branch).apply('update tooling\n');
    assert.notEqual(result.status, 0);
    assert.equal(result.message, 'update tooling\n');
  });
}

for (const branch of ['main', 'release/CHR-2', 'feature-other/CHR-3']) {
  test(`leaves unrelated branch ${branch} unchanged`, t => {
    const result = fixture(t, branch).apply('[CHR-99] update tooling\n');
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.message, '[CHR-99] update tooling\n');
  });
}

test('leaves detached HEAD unchanged', t => {
  const repo = fixture(t);
  repo.git(
    '-c',
    'user.name=Hook Test',
    '-c',
    'user.email=hooks@example.invalid',
    'commit',
    '--allow-empty',
    '--no-verify',
    '-m',
    'fixture',
  );
  repo.git('checkout', '--quiet', '--detach');
  const result = repo.apply('normalize tokens\n');
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.message, 'normalize tokens\n');
});

test('accepts a 50-character description', t => {
  const message = `${'x'.repeat(50)}\n`;
  const result = fixture(t).apply(message);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.message, `[CHR-1234] ${message}`);
});

test('rejects a 51-character description without modifying the message', t => {
  const message = `${'x'.repeat(51)}\n`;
  const result = fixture(t).apply(message);
  assert.notEqual(result.status, 0);
  assert.equal(result.message, message);
});

test('rejects a 51-character description behind a matching prefix', t => {
  const message = `[CHR-1234] ${'x'.repeat(51)}\n`;
  const result = fixture(t).apply(message);
  assert.notEqual(result.status, 0);
  assert.equal(result.message, message);
});

for (const subject of [`Revert "[CHR-1234] ${'x'.repeat(10)}"`]) {
  test(`rejects git-generated subject ${subject.slice(0, 10)}`, t => {
    const message = `${subject}\n`;
    const result = fixture(t).apply(message);
    assert.notEqual(result.status, 0);
    assert.equal(result.message, message);
  });
}

for (const [name, message] of [
  ['an uppercase description', 'Add timer\n'],
  ['a digit-first description', '3 timers\n'],
  ['a conventional prefix', 'feat: add timer\n'],
  ['a scoped conventional prefix', 'fix(core)!: add timer\n'],
  ['a conventional prefix behind the ticket', '[CHR-1234] chore: add timer\n'],
  ['a message body', 'add timer\n\nUser-authored body\n'],
  ['a trailer', 'add timer\n\nCo-Authored-By: Someone <a@b.invalid>\n'],
]) {
  test(`rejects ${name} without modifying the message`, t => {
    const result = fixture(t).apply(message);
    assert.notEqual(result.status, 0);
    assert.equal(result.message, message);
  });
}

test('does not count comments or text after the scissors line as a body', t => {
  const message =
    'add timer\n# template comment\n# ------------------------ >8 ------------------------\ndiff --git a b\nbody-like text\n';
  const result = fixture(t).apply(message);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.message, `[CHR-1234] ${message}`);
});

test('ignores the rules for a real merge commit', t => {
  const repo = fixture(t);
  repo.startMerge();
  const message =
    "Merge branch 'integration' into feature/CHR-1234 with a very long tail that exceeds fifty\n";
  const result = repo.apply(message);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.message, `[CHR-1234] ${message}`);
});

test('does not exempt a normal commit whose subject starts with Merge', t => {
  const message = 'Merge the timer pieces\n';
  const result = fixture(t).apply(message);
  assert.notEqual(result.status, 0);
  assert.equal(result.message, message);
});

for (const [message, expected] of [
  ['add timer\n# comment\n', '[CHR-1234] add timer\n# comment\n'],
  [
    '# template\n\nadd timer\n\n# trailing comment',
    '# template\n\n[CHR-1234] add timer\n\n# trailing comment',
  ],
  ['add timer', '[CHR-1234] add timer'],
  ['add timer\r\n\r\n# note\r\n', '[CHR-1234] add timer\r\n\r\n# note\r\n'],
  ['handle [CHR-7] references\n', '[CHR-1234] handle [CHR-7] references\n'],
  ['', ''],
  [' \n\t\n', ' \n\t\n'],
  ['# comment-only template\n\n', '# comment-only template\n\n'],
  [
    '# ------------------------ >8 ------------------------\ndiscarded text\n',
    '# ------------------------ >8 ------------------------\ndiscarded text\n',
  ],
]) {
  test(`preserves message content outside the subject: ${JSON.stringify(message)}`, t => {
    const result = fixture(t).apply(message);
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.message, expected);
  });
}

test('respects a configured comment character', t => {
  const repo = fixture(t);
  repo.git('config', 'core.commentChar', ';');
  const result = repo.apply('; template\nadd timer\n');
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.message, '; template\n[CHR-1234] add timer\n');
});

test('fails safely for a missing message file', t => {
  const repo = fixture(t);
  const result = repo.run('sh', [hook, join(repo.root, 'absent message')]);
  assert.notEqual(result.status, 0);
  assert.equal(existsSync(join(repo.root, 'absent message')), false);
});

test('installs and reinstalls repository-local hook configuration', t => {
  const repo = fixture(t);
  const preCommitEnv = repo.withFakePreCommit();
  repo.copyHookFiles();
  const first = repo.install(preCommitEnv);
  assert.equal(first.status, 0, first.stderr);
  assert.equal(
    repo.git('config', '--local', '--get', 'core.hooksPath'),
    '.githooks',
  );
  const second = repo.install(preCommitEnv);
  assert.equal(second.status, 0, second.stderr);
  assert.equal(
    repo.git('config', '--local', '--get', 'core.hooksPath'),
    '.githooks',
  );
});

test('refuses hook installation without pre-commit and leaves Git config unchanged', t => {
  const repo = fixture(t);
  repo.copyHookFiles();
  const result = repo.install();
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /pre-commit is required/u);
  assert.equal(
    repo.run('git', ['config', '--local', '--get', 'core.hooksPath']).status,
    1,
  );
});

test('refuses to overwrite an existing custom hook path', t => {
  const repo = fixture(t);
  repo.copyHookFiles();
  repo.git('config', '--local', 'core.hooksPath', 'custom hooks');
  const result = repo.install();
  assert.notEqual(result.status, 0);
  assert.equal(
    repo.git('config', '--local', '--get', 'core.hooksPath'),
    'custom hooks',
  );
});

test('refuses installation when the hook is not executable', t => {
  const repo = fixture(t);
  repo.copyHookFiles();
  chmodSync(join(repo.root, '.githooks/commit-msg'), 0o644);
  const result = repo.install();
  assert.notEqual(result.status, 0);
  assert.equal(
    repo.run('git', ['config', '--local', '--get', 'core.hooksPath']).status,
    1,
  );
});

for (const message of [
  '  [CHR-99] normalize tokens\n',
  '\t[CHR-1234] [CHR-1234] normalize tokens\n',
]) {
  test(`rejects invalid prefixes after leading whitespace: ${JSON.stringify(message)}`, t => {
    const result = fixture(t).apply(message);
    assert.notEqual(result.status, 0);
    assert.equal(result.message, message);
  });
}

for (const message of [
  '  normalize tokens\n',
  '\tnormalize tokens\n',
  '  [CHR-1234] normalize tokens\n',
]) {
  test(`rejects leading whitespace before the subject: ${JSON.stringify(message)}`, t => {
    const result = fixture(t).apply(message);
    assert.notEqual(result.status, 0);
    assert.equal(result.message, message);
  });
}

test('Git invokes the installed hook and records one ticket prefix', t => {
  const repo = fixture(t, 'maintenance/CHR-5');
  const preCommitEnv = repo.withFakePreCommit();
  repo.copyHookFiles();
  const installed = repo.install(preCommitEnv);
  assert.equal(installed.status, 0, installed.stderr);
  writeFileSync(join(repo.root, 'src.ts'), 'export const value = 1;\n');
  repo.git('add', 'src.ts');
  repo.gitWithEnv(
    preCommitEnv,
    '-c',
    'user.name=Hook Test',
    '-c',
    'user.email=hooks@example.invalid',
    'commit',
    '--allow-empty',
    '-m',
    'define ticket workflow',
  );
  assert.equal(
    repo.git('log', '-1', '--format=%s'),
    '[CHR-5] define ticket workflow',
  );
  assert.equal(repo.git('log', '-1', '--format=%b'), '');
  assert.equal(readFileSync(preCommitEnv.PRECOMMIT_LOG, 'utf8'), 'run\n');
});
