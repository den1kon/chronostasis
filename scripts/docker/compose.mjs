import {spawnSync} from 'node:child_process';
import {existsSync, readFileSync} from 'node:fs';
import {createInterface} from 'node:readline';
import {dirname, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {parseEnv} from 'node:util';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');

// Builds the environment for Docker: the shell wins over `.env`, and the host
// DATABASE_URL and Compose project selectors are dropped so helpers can never
// aim at another database or project. DOCKER_HOST/context are kept on purpose:
// remote or VM-based daemons (for example Colima) need them.
export function composeEnvironment() {
  const env = {...process.env};
  const file = resolve(root, '.env');
  if (existsSync(file)) {
    for (const [key, value] of Object.entries(
      parseEnv(readFileSync(file, 'utf8')),
    )) {
      if (env[key] === undefined) env[key] = value;
    }
  }
  delete env['DATABASE_URL'];
  // Inherited selectors could point destructive commands at another project.
  for (const name of [
    'COMPOSE_FILE',
    'COMPOSE_PROJECT_NAME',
    'COMPOSE_PROFILES',
    'COMPOSE_ENV_FILES',
    'COMPOSE_PATH_SEPARATOR',
  ])
    delete env[name];
  return env;
}

// Derives the host-facing URLs; empty or missing ports use the Compose defaults.
export function endpoints(env) {
  const web = `http://localhost:${env['WEB_PORT'] || '5173'}`;
  const postgres = `postgresql://chronostasis:chronostasis@127.0.0.1:${env['POSTGRES_PORT'] || '5433'}/chronostasis`;
  return {web, health: `${web}/api/health`, postgres};
}

// Runs `docker <args>` from the repo root and returns its exit status. A failed
// run is only reported here; callers decide whether it is fatal.
export function runDocker(args, {allowFailure = false} = {}) {
  const result = spawnSync('docker', args, {
    cwd: root,
    env: composeEnvironment(),
    stdio: 'inherit',
  });
  if (result.error) {
    console.error('Unable to run docker. Is Docker installed and running?');
    return 1;
  }
  const status = result.status ?? 1;
  if (status !== 0 && allowFailure)
    console.error(`Ignored failed command: docker ${args.join(' ')}`);
  return status;
}

// Runs `docker compose <args>` for the development project.
export function runCompose(args, options) {
  return runDocker(['compose', ...args], options);
}

// Resolves true only when the user types exactly `expected`; EOF means no.
export function confirm(question, expected) {
  return new Promise(done => {
    const rl = createInterface({input: process.stdin, output: process.stdout});
    rl.once('close', () => done(false));
    rl.question(question, answer => {
      done(answer === expected);
      rl.close();
    });
  });
}
