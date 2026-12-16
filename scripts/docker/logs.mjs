import {runCompose} from './compose.mjs';

const args = process.argv.slice(2);
const valid =
  args.length === 0 ||
  (args.length === 1 && /^[a-z0-9][a-z0-9_-]*$/u.test(args[0] ?? ''));
if (!valid) {
  console.error('Usage: pnpm docker:logs [service]');
  process.exitCode = 2;
} else {
  process.exitCode = runCompose(['logs', '--follow', '--tail', '100', ...args]);
}
