import {confirm, runCompose, runDocker} from './compose.mjs';

const args = process.argv.slice(2);
const skipPrompt = args.length === 1 && args[0] === '--yes';
if (args.length > 0 && !skipPrompt) {
  console.error('Usage: pnpm docker:purge [--yes]');
  process.exitCode = 2;
} else if (
  !skipPrompt &&
  !(await confirm(
    `This deletes the Chronostasis containers, ALL volumes (including the development database) and the built images.
Type "purge" to continue: `,
    'purge',
  ))
) {
  console.error('Aborted. Nothing was deleted.');
  process.exitCode = 1;
} else {
  const status = runCompose([
    '--profile',
    '*',
    'down',
    '--volumes',
    '--remove-orphans',
  ]);
  if (status === 0) {
    for (const image of ['chronostasis-dev:local', 'chronostasis-e2e:local'])
      runDocker(['image', 'rm', image], {allowFailure: true});
  }
  process.exitCode = status;
}
