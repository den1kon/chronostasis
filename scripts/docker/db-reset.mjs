import {confirm, runCompose} from './compose.mjs';

// Fixed steps only; nothing from the host environment selects the database.
const steps = [
  ['up', '--detach', '--wait', 'db'],
  ['stop', 'api', 'web'],
  [
    'exec',
    '-T',
    'db',
    'psql',
    '-U',
    'chronostasis',
    '-d',
    'postgres',
    '-v',
    'ON_ERROR_STOP=1',
    '-c',
    'DROP DATABASE IF EXISTS chronostasis WITH (FORCE)',
    '-c',
    'CREATE DATABASE chronostasis',
  ],
  ['run', '--rm', 'db-init'],
  ['up', '--detach', '--wait'],
];

const args = process.argv.slice(2);
const skipPrompt = args.length === 1 && args[0] === '--yes';
if (args.length > 0 && !skipPrompt) {
  console.error('Usage: pnpm db:reset [--yes]');
  process.exitCode = 2;
} else if (
  !skipPrompt &&
  !(await confirm(
    `This drops and recreates the Compose development database, then re-runs migrations and seeds.
Type "reset" to continue: `,
    'reset',
  ))
) {
  console.error('Aborted. Nothing was deleted.');
  process.exitCode = 1;
} else {
  for (const step of steps) {
    const status = runCompose(step);
    if (status !== 0) {
      console.error(
        `\nReset stopped at "docker compose ${step.join(' ')}". Run pnpm docker:start to bring the app back up.`,
      );
      process.exitCode = status;
      break;
    }
  }
}
