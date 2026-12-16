import {spawnSync} from 'node:child_process';
import {
  chmodSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import {tmpdir} from 'node:os';
import {join, resolve} from 'node:path';
import {onTestFinished} from 'vitest';

const repoRoot = resolve(import.meta.dirname, '..', '..');

// A fake `docker` on PATH records each call. It exits 1 when DOCKER_FAIL_ON is
// one of the call's arguments, and flags a leaked host DATABASE_URL in the log.
export function dockerFixture() {
  const dir = mkdtempSync(join(tmpdir(), 'chronostasis-docker-'));
  onTestFinished(() => {
    rmSync(dir, {recursive: true, force: true});
  });
  const log = join(dir, 'calls.log');
  writeFileSync(log, '');
  const docker = join(dir, 'docker');
  writeFileSync(
    docker,
    `#!/bin/sh
echo "$*" >> "$DOCKER_LOG"
if [ -n "\${DATABASE_URL+x}" ]; then echo "DATABASE_URL leaked" >> "$DOCKER_LOG"; fi
for name in COMPOSE_FILE COMPOSE_PROJECT_NAME COMPOSE_PROFILES COMPOSE_ENV_FILES COMPOSE_PATH_SEPARATOR; do
  if [ -n "$(printenv "$name")" ]; then echo "$name leaked" >> "$DOCKER_LOG"; fi
done
if [ -n "$DOCKER_FAIL_ON" ]; then
  case " $* " in *" $DOCKER_FAIL_ON "*) exit 1;; esac
fi
exit 0
`,
  );
  chmodSync(docker, 0o755);
  return {
    run(
      script: string,
      args: string[] = [],
      env: Record<string, string> = {},
      input = '',
    ) {
      const base = Object.fromEntries(
        Object.entries(process.env).filter(
          ([key]) =>
            !['WEB_PORT', 'POSTGRES_PORT', 'DATABASE_URL'].includes(key),
        ),
      );
      const result = spawnSync(
        process.execPath,
        [join(repoRoot, 'scripts', 'docker', script), ...args],
        {
          cwd: repoRoot,
          encoding: 'utf8',
          input,
          env: {
            ...base,
            PATH: `${dir}:${process.env['PATH'] ?? ''}`,
            WEB_PORT: '',
            POSTGRES_PORT: '',
            DOCKER_LOG: log,
            ...env,
          },
        },
      );
      return {
        status: result.status,
        stdout: result.stdout,
        stderr: result.stderr,
      };
    },
    calls: () => readFileSync(log, 'utf8').split('\n').filter(Boolean),
  };
}
