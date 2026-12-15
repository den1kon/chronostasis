# CHR-28 Timeline Implementation Plan

**Goal:** Replace the History table with a day-grouped session timeline.
**Spec:** `docs/superpowers/specs/2026-12-15-chr-28-timeline.md`

### Task 1: Timeline model — commit `[CHR-28] add timeline model` (hook input: `add timeline model`)

- Create `apps/web/src/timeline-model.ts` with `timelineDays(input, nowMs, timeZone?) → TimelineDay[]` (`{key, label, entries}`), entries `{key, kind: 'completed' | 'cancelled' | 'running', origin, pendingSync, chestName, chestSprite, plannedSeconds, startedAt, endedAt, pauses, focusedSeconds, reward}`.
- Tests in `timeline-model.test.ts`: day grouping and labels (Today, Yesterday, date, other year), newest first, each kind, focused time of a cancelled session minus pauses, reward found by session, queued offline claim with its reward, queued online start at the top of Today, empty input.

### Task 2: Timeline view — commit `[CHR-28] add session timeline` (hook input: `add session timeline`)

- Create `timeline-view.tsx` (rail, day pills, entries, reward cards, item popup through `InventoryItemDialog`) replacing `history-view.tsx` and its test; tests in `timeline-view.test.tsx`.
- `app.tsx`: nav **Timeline**, route `/timeline`, `/history` redirect, return path. Update `account-gate.test.tsx`.
- Update `ARCHITECTURE.md`, `README.md` and `docs/DEVELOPMENT.md`.
- Checks: lint, typecheck, unit tests, E2E and build through `verify:all`.
