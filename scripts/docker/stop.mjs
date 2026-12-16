import {runCompose} from './compose.mjs';

const status = runCompose(['--profile', '*', 'down', '--remove-orphans']);
if (status === 0)
  console.log(
    'Containers removed. Data volumes are kept; delete them with: pnpm docker:purge',
  );
process.exitCode = status;
