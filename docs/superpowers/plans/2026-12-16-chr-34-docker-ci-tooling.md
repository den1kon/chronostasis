# CHR-34 Docker, Tooling and CI Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Easier Docker development (helper commands, clearer images, fewer services), enforced commit-subject conventions, and a first CI with a PR policy check.

**Architecture:** Node `.mjs` scripts in `scripts/docker/` wrap `docker compose`; vitest tests spawn them against a fake `docker` binary on `PATH`. CI is one GitHub Actions workflow plus a testable policy script. Convention changes land in `AGENTS.md` and the commit-msg hook.

**Tech Stack:** Node 24.20.0, pnpm 10.34.7, Docker Compose, vitest, node:test (hook tests), GitHub Actions.

**Spec:** `docs/superpowers/specs/2026-12-16-chr-34-docker-ci-tooling.md`

## Global Constraints

- Branch `maintenance/CHR-34` from `integration`; one commit per task; no commit body; no `Co-Authored-By` trailer.
- Every subject below is within 36 characters including `[CHR-34] ` and starts with a lowercase imperative verb. Commit with the "hook input" and verify exactly one prefix.
- Keep implementation unstaged until the user reviews the unstaged diff and confirms; stage only the task's files.
- No new dependencies. Scripts are `.mjs`; tests are `scripts/**/*.test.ts` (vitest) or `scripts/test-hooks.mjs` (node:test).
- GTS formatting (`pnpm format:check`); a brief comment above each new or changed function whose purpose or constraints are not obvious.
- Dev Compose credentials are local fixtures; helper scripts must never read the host `DATABASE_URL`.
- Each task updates the docs it affects (`README.md`, `docs/DEVELOPMENT.md`, `ARCHITECTURE.md`). E2E is not added to CI.

## Review Focus

- A long `Merge branch …` subject on a ticket branch must not be rejected by the hook length check (Task 1).
- A branch name with shell metacharacters must never be interpolated into a workflow `run:` script (Task 10).
- `docker:purge` / `db:reset` must abort with no Docker call when stdin is empty, closed, or the answer is wrong (Tasks 7, 8).
- `docker:logs --help` or `-f` must be rejected, not forwarded to Docker (Task 6).
- `docker:start` must print the ports from `WEB_PORT`/`POSTGRES_PORT` (env or `.env`), and defaults 5173/5433 when unset or empty (Task 5).

---

### Task 1: Enforce subject length — `[CHR-34] enforce subject length` (hook input: `enforce subject length`)

**Files:** Modify `scripts/prefix-commit.mjs`, `scripts/test-hooks.mjs`, `AGENTS.md`, `docs/DEVELOPMENT.md`.

**Interfaces:** Produces: hook rejects a ticket-branch subject whose description (text after `[CHR-n] `) exceeds 50 characters, except subjects beginning `Merge `.

- [ ] **Step 1: Failing tests in `scripts/test-hooks.mjs`** (fixture `fixture(t)`/`apply`): `accepts a 50-character description` (message `'x'.repeat(50)` → status 0, prefixed); `rejects a 51-character description without modifying the message` (status ≠ 0, `message` unchanged); `rejects a 51-character description behind a matching prefix` (`[CHR-1234] ` + 51); `ignores length for merge subjects` (`Merge branch 'integration' into feature/CHR-1234 with a very long tail …` > 50 → status 0, prefixed).
- [ ] **Step 2:** Run `node scripts/test-hooks.mjs`; expect the two rejection tests to FAIL.
- [ ] **Step 3:** In `prefix-commit.mjs` add `const MAX_DESCRIPTION_LENGTH = 50` and `function assertDescriptionLength(description: string): void` throwing `The commit subject description must be at most 50 characters (the ticket prefix does not count).`; call it for the already-prefixed branch (after the existing description checks) and before `writeFileSync` for the insert branch; skip when the description starts with `Merge `.
- [ ] **Step 4:** Run `pnpm test:hooks`; expect PASS.
- [ ] **Step 5:** `AGENTS.md`: replace the 36-character bullet with "Keep the description after the ticket prefix within 50 characters; the prefix does not count." Add the same fact to the hook paragraph of `docs/DEVELOPMENT.md`.

### Task 2: Document scratch locations — `[CHR-34] document scratch locations` (hook input: `document scratch locations`)

**Files:** Modify `AGENTS.md`, `docs/DEVELOPMENT.md`.

- [ ] **Step 1:** Add to `AGENTS.md` (new "Local storage" section): "Put caches and scratch output in the system temp directory, never in the repo. Keep any artifact worth keeping in a gitignored folder with a stated purpose."
- [ ] **Step 2:** In `docs/DEVELOPMENT.md` state that `.superpowers/` is the gitignored home of Playwright state and results (`playwright.config.ts`) and must not hold package-manager caches.
- [ ] **Step 3:** Verify `git check-ignore .superpowers/x` prints the path; `pnpm format:check` passes.

### Task 3: Rename dev image tags — `[CHR-34] rename dev image tags` (hook input: `rename dev image tags`)

**Files:** Modify `compose.yaml:4` → `image: chronostasis-dev:local`; `compose.e2e.yaml:4` → `image: chronostasis-e2e:local`.

- [ ] **Step 1:** Run `docker compose -f compose.yaml -f compose.e2e.yaml --profile e2e config --images`; expect `chronostasis-dev:local` and `chronostasis-e2e:local`, no `chr-5` tag.
- [ ] **Step 2:** `grep -rn "chronostasis-dev:\|chronostasis-e2e:" --exclude-dir=node_modules --exclude-dir=.git .` shows no remaining `chr-5` outside historical specs/plans. No docs mention the tag; confirm.
- [ ] **Step 3:** `docker compose up --build -d --wait` succeeds; `docker compose down`.

### Task 4: Remove deps-init — `[CHR-34] remove deps-init service` (hook input: `remove deps-init service`)

**Files:** Modify `compose.yaml`, `README.md` (services table, "Compose starts…" sentence), `docs/DEVELOPMENT.md` (services table), `ARCHITECTURE.md` (Compose paragraph).

- [ ] **Step 1 (experiment):** In `compose.yaml` delete the `deps-init` service, every `dependencies:/workspace/node_modules` volume entry (x-app, api, web) and the `dependencies` volume; make `db-init` depend only on `db`. Confirm `compose.e2e.yaml` does not reference them.
- [ ] **Step 2 (gate):** `docker compose down --volumes`, then `docker compose up --build -d --wait` succeeds; `curl -fsS http://localhost:5173/api/health` returns OK; touching `apps/web/src/main.tsx` shows a Vite update in `docker compose logs web`; `pnpm test:integration` and `pnpm test:e2e:signed-out` pass.
- [ ] **Step 3:** If any gate check fails because the volume was needed, run `git checkout compose.yaml`, add the finding to the spec under "Decisions", and report to the user instead of committing.
- [ ] **Step 4:** Update the three docs: remove the `deps-init` row and the dependency-volume sentences; keep "after changing manifests or the lockfile run `docker compose up --build -d --wait`".

### Task 5: Docker start script — `[CHR-34] add docker start script` (hook input: `add docker start script`)

**Files:** Create `scripts/docker/compose.mjs`, `scripts/docker/test-support.ts`, `scripts/docker/start.mjs`, `scripts/docker/start.test.ts`. Modify `package.json` (`"docker:start": "node scripts/docker/start.mjs"`), `README.md`, `docs/DEVELOPMENT.md` (new "Helper commands" table), `ARCHITECTURE.md` (one sentence).

**Interfaces — Produces** (`compose.mjs`): `composeEnvironment(): NodeJS.ProcessEnv` (loads `.env` via `process.loadEnvFile` if present; existing variables win); `endpoints(env): {web: string, health: string, postgres: string}`; `runCompose(args: string[], options?: {allowFailure?: boolean}): number` (spawns `docker compose …` in the repo root, `stdio: 'inherit'`, prints a fixed message on spawn error, returns the exit status); `confirm(question: string, expected: string): Promise<boolean>` (readline on stdin; true only for an exact `expected` answer; EOF → false). `test-support.ts`: `dockerFixture(t?)` → `{run(script: string, args: string[], env?: Record<string,string>, input?: string): {status, stdout, stderr}, calls(): string[]}` using a fake `docker` on `PATH` that appends `"$*"` to a log and exits with `$DOCKER_FAIL` status when its first argument sequence contains `$DOCKER_FAIL_ON`.

- [ ] **Step 1: Failing tests in `start.test.ts`:** `runs compose up --build --detach --wait` (calls include `compose up --build --detach --wait`); `prints web, health and postgres endpoints for custom ports` (env `WEB_PORT=5199`, `POSTGRES_PORT=5599` → stdout contains `http://localhost:5199`, `http://localhost:5199/api/health`, `127.0.0.1:5599`); `falls back to 5173 and 5433 for empty ports`; `shows service status after a successful start` (calls include `compose ps`); `propagates a failed start and points to logs` (non-zero exit; stderr mentions `pnpm docker:logs`).
- [ ] **Step 2:** Run `pnpm vitest run scripts/docker/start.test.ts`; expect FAIL (script missing).
- [ ] **Step 3:** Implement `compose.mjs` and `start.mjs` (output block: web, API health through the proxy noting it is not published, `postgresql://chronostasis:chronostasis@127.0.0.1:<port>/chronostasis`, then the stop/logs/db:reset commands).
- [ ] **Step 4:** Test passes; `pnpm lint && pnpm typecheck && pnpm format:check`.
- [ ] **Step 5:** Docs: README "Run locally" and DEVELOPMENT "Start the app" mention `pnpm docker:start`; create the Helper commands table (start row).

### Task 6: Docker stop and logs — `[CHR-34] add docker stop and logs` (hook input: `add docker stop and logs`)

**Files:** Create `scripts/docker/stop.mjs`, `scripts/docker/logs.mjs`, `scripts/docker/stop-logs.test.ts`. Modify `package.json` (`docker:stop`, `docker:logs`), `docs/DEVELOPMENT.md`.

- [ ] **Step 1: Failing tests:** `stop removes containers but not volumes` (calls include `compose --profile * down --remove-orphans`, none contain `--volumes`; stdout says data is kept and names `pnpm docker:purge`); `logs follows the last 100 lines of all services` (`compose logs --follow --tail 100`); `logs accepts one service name` (`… api` last); `logs rejects flags and extra arguments` for `--help`, `-f`, `api web`, `Api;` (status 2, no docker call).
- [ ] **Step 2:** Run; expect FAIL.
- [ ] **Step 3:** Implement; service name must match `/^[a-z0-9][a-z0-9_-]*$/` and be the only argument; usage message on error.
- [ ] **Step 4:** Tests pass; lint, typecheck, format. Add rows to the Helper commands table.

### Task 7: Docker purge script — `[CHR-34] add docker purge script` (hook input: `add docker purge script`)

**Files:** Create `scripts/docker/purge.mjs`, `scripts/docker/purge.test.ts`. Modify `package.json` (`docker:purge`), `docs/DEVELOPMENT.md`.

- [ ] **Step 1: Failing tests:** `aborts without a docker call when stdin is empty`; `aborts on a wrong answer`; `removes containers, volumes and images after typing purge` (input `purge\n` → calls `compose --profile * down --volumes --remove-orphans` then `image rm chronostasis-dev:local` and `image rm chronostasis-e2e:local`); `--yes skips the prompt`; `image removal failure is not fatal` (`DOCKER_FAIL_ON=image` → status 0).
- [ ] **Step 2:** Run; expect FAIL.
- [ ] **Step 3:** Implement: the prompt lists what is deleted (containers, all volumes including the development database, built images); `confirm(…, 'purge')`; exit 1 with "Aborted. Nothing was deleted." when declined.
- [ ] **Step 4:** Tests pass; lint, typecheck, format; add the table row with a data-loss warning.

### Task 8: DB reset script — `[CHR-34] add db reset script` (hook input: `add db reset script`)

**Files:** Create `scripts/docker/db-reset.mjs`, `scripts/docker/db-reset.test.ts`. Modify `package.json` (`"db:reset": "node scripts/docker/db-reset.mjs"`), `docs/DEVELOPMENT.md`.

- [ ] **Step 1: Failing tests:** `aborts without a docker call when declined`; `runs the reset sequence in order after typing reset` — calls, in order: `compose up --detach --wait db`; `compose stop api web`; `compose exec -T db psql -U chronostasis -d postgres -v ON_ERROR_STOP=1 -c DROP DATABASE IF EXISTS chronostasis WITH (FORCE) -c CREATE DATABASE chronostasis`; `compose run --rm db-init`; `compose up --detach --wait`; `ignores the host DATABASE_URL` (env `DATABASE_URL=postgresql://prod/x` → no call contains `prod` or `DATABASE_URL`); `stops at the first failing step and says how to recover` (`DOCKER_FAIL_ON=exec` → non-zero, no later calls, stderr suggests `pnpm docker:start`).
- [ ] **Step 2:** Run; expect FAIL.
- [ ] **Step 3:** Implement with `runCompose` and `confirm(…, 'reset')`; fixed arguments only; `--yes` skips the prompt. Spawned compose gets an environment without `DATABASE_URL`.
- [ ] **Step 4:** Tests pass. Manually: `pnpm docker:start`, `pnpm db:reset --yes`, then `docker compose exec db psql -U chronostasis -c "select count(*) from items"` returns the seeded rows. Document next to the other `db:*` commands.

### Task 9: CI workflow — `[CHR-34] add ci workflow` (hook input: `add ci workflow`)

**Files:** Create `.github/workflows/ci.yaml`, `scripts/ci-workflow.test.ts`. Modify `docs/DEVELOPMENT.md` (replace "There is no Jenkins pipeline yet…" with a CI section), `README.md` (replace "No CI workflow is checked in…"), `ARCHITECTURE.md` (CI paragraph).

- [ ] **Step 1: Failing test `ci-workflow.test.ts`:** reads the workflow text; asserts it triggers on `pull_request` for `integration` and `main`; declares `permissions:` with `contents: read`; contains each of `pnpm install --frozen-lockfile`, `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm typecheck:deployment`, `pnpm test:unit`, `pnpm test:hooks`, `pnpm build`, `pnpm test:integration`, `pnpm audit --prod --audit-level=high`, `pnpm db:generate`; does not contain `test:e2e`; every `uses:` line pins a 40-character SHA.
- [ ] **Step 2:** Run `pnpm vitest run scripts/ci-workflow.test.ts`; expect FAIL.
- [ ] **Step 3:** Write the workflow: `runs-on: ubuntu-24.04`; `concurrency` cancelling superseded runs; jobs `checks` (checkout, `corepack enable`, setup-node with `node-version-file: .node-version` and pnpm cache, install, the check commands, then drift: run `pnpm db:generate --name ci_drift_check` and fail if `git status --porcelain -- packages/db/drizzle` is non-empty), `integration` (`pnpm test:integration`, `timeout-minutes`), `audit`. Resolve current stable action releases to full SHAs with `gh api` and keep a `# vX.Y.Z` comment.
- [ ] **Step 4:** Test passes. Run the same commands locally on a clean tree: drift step leaves the tree clean. Lint the workflow with a pinned `rhysd/actionlint` image; expect no findings.

### Task 10: PR policy check — `[CHR-34] add pr policy check` (hook input: `add pr policy check`)

**Files:** Create `scripts/check-pr-policy.mjs`, `scripts/check-pr-policy.d.mts`, `scripts/check-pr-policy.test.ts`. Modify `.github/workflows/ci.yaml`, `scripts/ci-workflow.test.ts`, `docs/DEVELOPMENT.md`.

**Interfaces — Produces:** `validatePolicy(input: {baseRef: string, headRef: string, commits: {sha: string, message: string}[]}): string[]` returning violation messages (empty when fine); CLI mode reads `GITHUB_BASE_REF`, `GITHUB_HEAD_REF` and `git log --no-merges origin/<base>..HEAD`, prints violations, exits 1.

- [ ] **Step 1: Failing tests (`check-pr-policy.test.ts`):** base other than `integration` → `[]`; head `feature/CHR-34`, `bugfix/CHR-2`, `maintenance/CHR-5` valid; head `dependabot/x`, `feature/CHR-`, `CHR-34` invalid; commit `[CHR-34] add thing\n` valid; wrong ticket `[CHR-35] …`, missing prefix, double prefix, `feat: add thing`, `[CHR-34] Add thing` (uppercase), description of 51 characters (50 valid), and a commit with a body line each yield a violation naming the SHA; a trailing newline is ignored.
- [ ] **Step 2:** Run; expect FAIL.
- [ ] **Step 3:** Implement `validatePolicy`, the CLI guard (`import.meta.url` equals the invoked file) and the `.d.mts` declaration.
- [ ] **Step 4:** Add workflow job `policy` (checkout with `fetch-depth: 0` at the PR head SHA, `if: github.base_ref == 'integration'`) passing `GITHUB_BASE_REF`/`GITHUB_HEAD_REF` only through `env:`; extend `ci-workflow.test.ts` to assert no `run:` line contains `github.head_ref` or `github.base_ref`.
- [ ] **Step 5:** Tests pass; run the CLI locally against this branch (`GITHUB_BASE_REF=integration GITHUB_HEAD_REF=maintenance/CHR-34 node scripts/check-pr-policy.mjs`); expect no violations.

### Task 11: PR template — `[CHR-34] add pr template` (hook input: `add pr template`)

**Files:** Create `.github/pull_request_template.md`. Modify `docs/DEVELOPMENT.md` (one line in the contribution flow).

- [ ] **Step 1:** Template sections: summary, ticket (`CHR-n`), and a checklist — base branch is `integration`; `pnpm verify:all` and CI pass; docs updated; Bugbot and Security Review finished; findings resolved or explicitly ignored.
- [ ] **Step 2:** `pnpm format:check` passes (no JS in the change); confirm the file is at `.github/pull_request_template.md`.

### Task 12: Final verification (no commit)

- [ ] **Step 1:** Run `pnpm install --frozen-lockfile`, `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm test:unit`, `pnpm test:integration`, `pnpm test:hooks`, `pnpm test:e2e`, `pnpm build` (or `pnpm verify:all`). Report any check that cannot run (authenticated E2E needs Clerk settings) instead of calling it passing.
- [ ] **Step 2:** Re-read `README.md`, `docs/DEVELOPMENT.md`, `docs/DEPLOYMENT.md`, `ARCHITECTURE.md` for stale statements (service lists, "no CI", 36-character rule, image tags).
- [ ] **Step 3:** Ask the user for permission to run Bugbot and Security Review; resolve findings; ask for explicit approval of ticket completion.

## Manual follow-ups (not tasks)

Owner enables branch protection with the new required checks and GitHub secret scanning/push protection; local cleanup of dangling images and `.superpowers/` caches.
