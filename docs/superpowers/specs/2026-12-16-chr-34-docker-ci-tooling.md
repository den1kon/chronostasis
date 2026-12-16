# CHR-34 Docker, tooling and CI hygiene — design

## Intent

Make local development with Docker easier to drive and understand, tidy repository conventions, and add the first CI. Everything here is development infrastructure; no application behavior changes.

## Findings that shaped the design

- The dev image tag `chronostasis-dev:chr-5` (and `chronostasis-e2e:chr-5`) is a ticket name baked into `compose.yaml` and `compose.e2e.yaml` in CHR-5. It is only a name, but it misleads.
- `db-init`, `deps-init`, `api`, `web` and `test` all run one image. The two init services are one-shot jobs and cost nothing once finished. `deps-init` exists only because the named `dependencies` volume goes stale after a lockfile change; the Dockerfile already installs dependencies.
- Drizzle's migrator records applied migrations (`drizzle.__drizzle_migrations`) and the seeds are idempotent upserts, so the startup flow already matches the Phinx model. `db-init` stays a separate service: failures stay visible, it keeps the API healthcheck window short, and it mirrors the hosted flow where migration is a deploy step.
- The API is not published on the host; it is reachable through the Vite proxy at `http://localhost:<WEB_PORT>/api`. Postgres is published on loopback (`POSTGRES_PORT`, default 5433).
- `docker compose down --rmi local` does not remove images that set an `image:` name, so a purge must remove the built images explicitly.
- Nothing in the repository points the pnpm and npm stores at `.superpowers/`; they come from tooling run outside the repo configuration. Playwright does use `.superpowers/playwright*`, which is a legitimate gitignored location.
- `scripts/prefix-commit.mjs` does not enforce any subject length. The 36-character limit exists only in `AGENTS.md`.
- Fresh-database migration and seeding is already exercised by `pnpm test:integration`, so CI does not need a second Compose smoke test.

## Decisions

1. **Image tags** become `chronostasis-dev:local` and `chronostasis-e2e:local`.
2. **`deps-init` is removed** if an experiment confirms the `dependencies` volume is not needed. Dependency changes then take effect through the already documented `docker compose up --build`. If the experiment fails, nothing changes and the finding is reported.
3. **`db-init` stays.**
4. **Helper commands** are Node scripts in `scripts/docker/`, wired as pnpm scripts: `docker:start`, `docker:stop`, `docker:purge`, `docker:logs [service]`, `db:reset`.
   - `start` builds, starts and waits, then prints the web URL, the API health URL, the Postgres connection string and next commands, using `WEB_PORT` and `POSTGRES_PORT` from the environment or `.env`.
   - `stop` removes containers and the network but keeps all volumes, and says so.
   - `purge` is destructive: it removes containers, every volume (including test profiles) and the locally built images, after a typed confirmation or `--yes`.
   - `db:reset` drops and recreates only the Compose development database, re-runs `db-init`, and restarts the app. It never reads the host `DATABASE_URL`. Typed confirmation or `--yes`.
5. **Commit subjects:** the description after the ticket prefix may be at most 50 characters; the prefix does not count (replacing 36 including the prefix). The commit-msg hook enforces it, except for `Merge ` subjects.
6. **Scratch location rule** in `AGENTS.md`: caches and scratch output go to the system temp directory; anything worth keeping goes in a gitignored folder with a stated purpose.
7. **CI** (GitHub Actions, pull requests to `integration` and `main`, no E2E): core checks, database migration drift check, integration tests, `pnpm audit`.
8. **PR policy check** (a Node script, run in CI for pull requests into `integration`): ticket branch name, the head branch's ticket in every commit prefix, description lowercase and within 50 characters, no Conventional Commit prefix, no commit body. Merge commits are ignored. Pull requests into other branches are not checked.
9. **PR template** with the completion checklist.

## Out of scope

- E2E in CI (needs Clerk secrets).
- Dependabot or Renovate: automated PRs would conflict with the ticket branch and commit rules. `pnpm audit` is used instead.
- Branch protection and GitHub secret scanning: repository settings the owner changes by hand after CI exists.
- Local cleanups (dangling Docker images, `.superpowers/` caches).

## Left to the builder

Message wording, exact CI job names and step order, action versions (resolve and pin current stable ones to full commit SHAs).
