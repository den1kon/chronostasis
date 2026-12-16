# Development guide

This guide covers the local workflow for Chronostasis. For service boundaries and data flow, see [ARCHITECTURE.md](../ARCHITECTURE.md).

## Prerequisites and setup

- Node.js 24.20.0 and pnpm 10.34.7 locally (`.node-version` pins Node; `package.json` accepts Node.js >=24.20.0 and <25 to allow compatible 24.x patch updates on managed hosts such as Vercel).
- Docker with Compose for PostgreSQL integration tests and browser E2E tests.
- Python 3.9 or newer for the pinned pre-commit 3.8.0 runner.
- A Clerk development application. Authenticated browser tests also need the dedicated test user described below.

Install dependencies and prepare the local environment:

```sh
pnpm install --frozen-lockfile
cp -n .env.example .env
```

Set `VITE_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY`, and `CLERK_ISSUER` in `.env`. Add `http://localhost:5173` to `CLERK_AUTHORIZED_PARTIES`. If using another `WEB_PORT`, add that origin instead. Keep secrets in `.env`; it is ignored by Git. Authenticated E2E also needs `E2E_CLERK_USER_EMAIL` set to a dedicated Clerk development account; `E2E_CLERK_USER_PASSWORD` is optional.

To run the repository hooks, install pre-commit in a local Python environment and enable the shared `.githooks` directory:

```sh
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements-dev.txt
pnpm hooks:install
```

The pre-commit hook checks staged files with the pinned GTS hook. The existing `commit-msg` hook adds or validates the `[CHR-n]` prefix and enforces the same commit rules as the CI policy check: a lowercase description of at most 50 characters (the prefix does not count), no Conventional Commit prefix, and no message body or trailers. Comment lines and text after the scissors line are ignored, and real merge commits (Git has a merge in progress) are exempt. A subject indented with spaces or tabs is rejected. Both the hook and CI use `scripts/commit-policy.mjs`. The installer requires pre-commit to be available before changing Git configuration.

## Start the app with Docker Compose

```sh
pnpm docker:start
```

`pnpm docker:start` is `docker compose up --build -d --wait` plus a summary of the web, API health and Postgres addresses.

Open [http://localhost:5173](http://localhost:5173). Browser requests go to the Vite server, which proxies `/api` to the authenticated Node API; the API uses Drizzle to access PostgreSQL.

Compose services:

| Service | Role |
| --- | --- |
| `db` | Persistent development PostgreSQL; it is published on loopback only (`127.0.0.1:${POSTGRES_PORT:-5433}`). |
| `db-init` | Waits for PostgreSQL, applies migrations, then seeds the catalogue. |
| `api` | Local Node adapter for the shared authenticated API handlers. |
| `web` | Vite development server, published on loopback at port 5173, with hot reload and the `/api` proxy. |
| `db-test`, `test` | Optional isolated PostgreSQL database and Vitest integration runner. |
| `e2e` | Playwright browser runner using its own Compose project and test database. |

### Helper commands

The helpers always target this repository's Compose project and ignore inherited `COMPOSE_FILE`, `COMPOSE_PROJECT_NAME`, `COMPOSE_PROFILES`, `COMPOSE_ENV_FILES` and `DATABASE_URL`. They still use your current Docker daemon or context (`DOCKER_HOST`), so check it before `docker:purge` or `db:reset` if you work with remote daemons.

| Command | Effect |
| --- | --- |
| `pnpm docker:start` | Builds, starts and waits for the stack, then prints the web URL, the API health URL (through the web proxy; the API is not published), the Postgres connection string and next commands. Ports come from `WEB_PORT` and `POSTGRES_PORT` in the environment or `.env` (defaults 5173 and 5433). |
| `pnpm docker:stop` | Removes containers and the network; all volumes, including the development database, are kept. |
| `pnpm docker:logs [service]` | Follows the last 100 log lines of all services or of one named service. Flags and extra arguments are rejected. |
| `pnpm docker:purge [--yes]` | **Deletes data.** Removes containers, every volume (including the development database and test profiles) and the locally built images after you type `purge`, or with `--yes`. |
| `pnpm db:reset [--yes]` | **Deletes the development database.** Drops and recreates only the Compose database, re-runs migrations and seeds, and restarts the app after you type `reset`, or with `--yes`. It never reads the host `DATABASE_URL`. |

Stop services with `docker compose down`; the development database volume remains. Use `docker compose down --volumes` only when you want to delete that data. When package manifests or the lockfile change, rebuild with `docker compose up --build -d --wait`.

## Code and database workflow

The pnpm workspaces are `apps/web` (React/Vite UI), `apps/api` (local Node server), `packages/api` (shared handlers and auth), `packages/contracts` (browser-safe schemas), and `packages/db` (Drizzle schema and persistence). `tests/e2e` contains browser coverage; `scripts` contains verification and hook tooling.

`.superpowers/` is the gitignored home of Playwright state and results (see `playwright.config.ts`). Do not put package-manager caches or other scratch output there; use the system temp directory.

For a database change, edit `packages/db/src/schema.ts`, generate and review an additive migration, update catalogue seeds/repository code if needed, then test against the isolated database:

```sh
pnpm db:generate --name add_focus_session
pnpm test:integration
```

Commit a migration with the schema change. Compose applies pending migrations and seeds when its `db-init` service starts. Integration tests create and remove their own Compose project and database volume; they do not reset the development database.

`pnpm db:prepare` is the combined migration-and-catalogue command used by the hosted deployment runner. It applies pending migrations, seeds the required catalogue, and serializes both operations on one direct PostgreSQL connection. The catalogue seed creates the free Basic chest with three eligible rewards, the 9999-coin Royal chest (Rusty key, Copper ring, Blue gem and Red gem; deliberately unaffordable so a locked chest can be seen), and the Token of Creation outside the reward pool. First-time user initialization grants one verified token in the same transaction that creates the user. Existing users keep their verified legacy welcome copies. Local Compose keeps its existing `db-init` startup flow; do not run `db:prepare` against a hosted database from a laptop.

### Vercel database workflow

Use [DEPLOYMENT.md](DEPLOYMENT.md) for the owner checklist, domain/auth setup, manual Integration action, diagnostics, and hosted acceptance record.

The hosted-only `deploy:build` runner validates configuration, typechecks the Vercel Functions, builds the web app, then runs `db:prepare` only for Production or a deliberately redeployed `integration` branch. Ordinary feature, bugfix, and maintenance Preview deployments use the shared Integration database and never run migrations. Root `pnpm build` and local Compose do not invoke the hosted runner.

Keep two persistent Neon branches. Set Integration as Neon's default branch and Production as the branch selected for Vercel Production. Connect the Neon integration with the `NEON_` prefix and disable database branches per Preview deployment. The managed connection is Production-only; Preview uses an explicit Integration URL pair. Each environment supplies a pooled runtime URL and direct migration URL. The runner accepts the pair `NEON_POSTGRES_URL` / `NEON_POSTGRES_URL_NON_POOLING` or `NEON_DATABASE_URL` / `NEON_DATABASE_URL_UNPOOLED`. Set `DEPLOYMENT_INTEGRATION_DB_HOST` and `DEPLOYMENT_PRODUCTION_DB_HOST` to the corresponding direct endpoint hostnames in both Preview and Production. If an endpoint changes, update its marker before deploying. Hosted `DATABASE_URL`, `MIGRATION_DATABASE_URL`, and `PGPORT` overrides are rejected; local database variable precedence remains unchanged.

Vercel's `ignoreCommand` skips automatic Preview deployments for the `integration` branch. To apply a migration to Integration, select its latest Vercel deployment, confirm the commit, choose Redeploy, and uncheck “Use project's Ignore Build Step.” This intentionally reruns the same hosted build against Integration and prepares it after the app checks pass. Production deployments prepare the configured Production database automatically. A failed app check prevents preparation; a migration/seed failure fails the deployment. Applied migrations are not rolled back if later deployment packaging fails, so make schema changes backward-compatible.

Use Clerk development keys in Vercel's Preview environment and production keys in Production. Keep `CLERK_AUTHORIZED_PARTIES` explicit locally and in Production; remove its Preview environment value. The API builds Preview's allowlist from the exact deployment and branch origins supplied by Vercel's `VERCEL_URL` and `VERCEL_BRANCH_URL`, so each ticket branch can use its generated URL without manually editing environment variables. Enable Vercel system environment variables in the project settings. Use a Clerk Development account for both local and Preview testing; it is separate from Production users.

The hosted runner uses the same serverless function typecheck as `pnpm typecheck`, then `pnpm typecheck:deployment` to compile all API entrypoints with Vercel’s raw-config defaulting order, then the ordinary app build. No laptop migration command or hosted database credential is required. Feature Previews and the explicit Integration deployment share the same persistent database, so test risky migrations on an isolated Neon branch before preparing Integration.

## Sync development

CHR-22 uses a canonical full snapshot plus a per-account IndexedDB outbox. A newly applied server operation advances that user's revision once; retries, rejected operations, reads and no-ops do not. The catalogue has an independent content hash. A stale cached revision never authorizes a client overwrite or forces blanket rejection: validate the operation against current database state. Use one transaction for each operation and consistent reads for the snapshot.

Keep reward selection browser-safe in `packages/contracts`; online randomness, authentication, prices, balances and verification stay on the server. Offline-origin rewards remain unverified after acceptance and cannot award coins. A server-recorded online session can receive its server-selected verified reward after reconnect. Advancing a browser clock does not advance the server clock; elapsed-time acceptance needs real database tests. Offline timers use one persisted wall-clock deadline for display and completion so device sleep counts. Test sleep with wall time advancing while the performance clock is paused, plus component remount/reload. Device-clock changes may affect offline readiness by explicit product choice; those claims remain unverified.

Basic chest is free and unlocked explicitly through the normal purchase operation. Users still begin with zero coins. Preserve current access during upgrades and keep migration history additive.

Exercise IndexedDB transactions and multi-tab locking in a real browser. Snapshot installation and outbox acknowledgements must commit together, and offline completion must enqueue its claim and clear its local running session together. Preserve queued actions during account switches without showing another account's cache. Offline use requires the application and Clerk identity to be available; a service worker and guaranteed cold offline startup are separate packaging work.

## Manual UI testing

The CHR-25 pages are plain semantic HTML with the shared Tailwind tokens, no component library and no artwork. They only read state from the sync engine, so they are a safe way to watch the CHR-22 mechanism work. Start the app with `docker compose up --build -d --wait`, sign in at [http://localhost:5173](http://localhost:5173), and use the navigation bar:

| Page | What to check |
| --- | --- |
| Focus (`/`) | Choose a chest and duration, start, cancel or claim. The timer uses the persisted wall-clock deadline, so reloading keeps it. |
| Chests (`/chests`) | Chest cards with picture, price and `Locked`/`Purchase pending`/`Unlocked`. Opening a card shows the Buy button, the items it can drop and a **Drop rates** accordion; shares are relative to the item's rarity tier, not to the whole chest. The seeded Royal chest costs 9999 coins, so it stays locked. |
| Inventory (`/inventory`) | Summary counts, then search, rarity and source filters and a sort, and one slot per copy with status badges. Opening a slot shows that copy's source (account creation, focus reward, offline claim), received time and status, and how many copies you own. |
| Timeline (`/timeline`; `/history` redirects) | Sessions grouped by day (`Today`, `Yesterday`, then dates), newest first, on a vertical rail. A finished session shows a card with its time range, length, pauses, the chest and the item it dropped (click the item for its popup); a cancelled one shows how long you focused (a session stopped within a minute is a single line); a running one shows when it will be ready. Queued work has a dashed node and `Pending sync` (a queued start reads `Just now`). |
| Sync (`/sync`) | Online/offline, revision, shortened catalogue version, server coins versus coins after queued changes, the ordered outbox and recent server answers. |

The top strip on every page shows coins and how many changes are waiting to sync. Its **Sync now** button runs a sync immediately.

Walkthrough for the sync mechanism (use the browser's DevTools network panel to go offline):

1. **Online baseline.** On Sync, note the revision and that the queue is empty. On Chests, open Basic chest and choose **Unlock for free**. The queue empties and the revision rises by one.
2. **Offline purchase and session.** Go offline. The strip shows `Offline`. Start a 15-minute session on Focus; it runs as an offline session. Wait for the timer to finish (15 minutes at least) and claim the reward. Timeline shows the session with `Pending sync`; Inventory shows the new copy's slot as `Unverified` with `Pending sync`; Sync lists the queued `Offline reward`.
3. **Reconnect.** Go online and press **Sync now**. The queue empties, the session's `Pending sync` badge disappears from Timeline, the copy stays `Unverified` (offline rewards never become verified), and Sync lists an `Accepted (unverified)` outcome with a higher revision.
4. **Online session.** Start an online session, claim after the timer ends: the reward is `Verified` and Sync shows `Accepted`.
5. **Rejection.** The UI blocks most invalid actions (unaffordable purchases, claims before the local deadline), so rejections are mainly covered by automated tests. By hand, set the device clock ahead, start an online session, claim it once the local timer ends: the server still enforces its own elapsed time, so it should answer `session_too_early` (retryable). Sync shows the `Rejected` outcome with its code and message and the claim stays in the queue until it is accepted or cancelled.

Pages never write data themselves; Buy and the Focus controls submit the same queued operations as before. There is no offline toggle in the app, by design.

## Format, lint, and test

GTS is authoritative for JavaScript and TypeScript formatting and general lint rules. Run its check or explicit autofix with:

```sh
pnpm format:check
pnpm format:fix
```

`pnpm lint` runs ESLint without fixing files. The ESLint config includes GTS, strict type-aware TypeScript checks, React Hooks checks, and browser/server import boundaries. `pnpm typecheck` runs TypeScript project checks. `pnpm typecheck:deployment` runs the compiler regression against all API entrypoints under Vercel’s raw-config defaults; it is a named `verify:all` gate and runs before database preparation in the hosted build. It checks local source without hosted credentials or database access. The GTS pre-commit hook checks staged files; to run it manually across the repository, use `pre-commit run --all-files`.

The full PR gate is:

```sh
pnpm verify:all
```

It runs GTS formatting, lint, typecheck, deployment function typecheck, unit tests, PostgreSQL integration tests, hook tests, authenticated Playwright E2E, and the production build in order. It stops at the first failure and names the check. Integration and E2E need Docker. Authenticated E2E also requires Clerk development settings and a dedicated test account in `.env`; see `.env.example` for the required variable names. `pnpm test:e2e:signed-out` checks only public routes and does not replace the authenticated suite.

The underlying focused commands are `pnpm lint`, `pnpm typecheck`, `pnpm typecheck:deployment`, `pnpm test:unit`, `pnpm test:integration`, `pnpm test:hooks`, `pnpm test:e2e`, and `pnpm build`. Run `pnpm format:check` as well when changing JavaScript or TypeScript.

## Continuous integration

`.github/workflows/ci.yaml` runs on pull requests into `integration` and `main` with read-only permissions. The `checks` job runs `format:check`, `lint`, `typecheck`, `typecheck:deployment`, `test:unit`, `test:hooks`, `build` and a migration drift check (`pnpm db:generate` must leave `packages/db/drizzle` unchanged). `integration` runs `pnpm test:integration`, and `audit` runs `pnpm audit --prod --audit-level=high` as an advisory check (`continue-on-error`): it reports known vulnerabilities but does not fail the workflow, so do not require it in branch protection. E2E is not part of CI because it needs Clerk secrets; run it locally. For pull requests into `integration`, the `policy` job runs `node scripts/check-pr-policy.mjs`, which checks the `feature|bugfix|maintenance/CHR-N` branch name and that every non-merge commit subject has the branch's ticket prefix, a lowercase description of at most 50 characters, no Conventional Commit prefix and no body. The `policy` job runs the script from the pull request checkout, as the whole workflow does for `pull_request` events, so it is a guard rail rather than a security boundary: protect `.github/` and the policy scripts with required review (for example CODEOWNERS or a branch ruleset). Update the pinned action SHAs deliberately and keep the `# vX.Y.Z` comments.

## Typical contribution flow

Create the ticket branch (`feature/CHR-123`, `bugfix/CHR-123`, or `maintenance/CHR-123`), install dependencies and hooks, make a focused change with its tests and docs, run `pnpm format:fix` when needed, then run `pnpm verify:all`. Review the resulting diff before staging and commit with the ticket-prefixed subject. The pull request template (`.github/pull_request_template.md`) carries the completion checklist. Open a PR to `integration` only when explicitly requested and after the local gate passes. Keep implementation changes unstaged until the user confirms the unstaged review is complete.
