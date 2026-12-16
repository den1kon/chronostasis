import {composeEnvironment, endpoints, runCompose} from './compose.mjs';

const status = runCompose(['up', '--build', '--detach', '--wait']);
if (status !== 0) {
  console.error('\nStart failed. Inspect the services with: pnpm docker:logs');
  process.exitCode = status;
} else {
  runCompose(['ps']);
  const {web, health, postgres} = endpoints(composeEnvironment());
  console.log(`
Chronostasis is running.
  Web:      ${web}
  API:      ${health} (the API is not published; it is reached through the web proxy)
  Postgres: ${postgres}

Next:
  pnpm docker:logs [service]   follow logs
  pnpm docker:stop             stop, keeping data
  pnpm db:reset                recreate the development database`);
}
