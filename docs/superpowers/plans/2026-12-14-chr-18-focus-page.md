# CHR-18 Focus Page Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn the Focus page into the real chest-opening screen: sprite art for the chest and reward, a circular duration dial, 5-minute pauses, and a claim popup.

**Architecture:** Two CC0 16×16 spritesheets are rendered by one `Sprite` component that reads the catalogue's existing `spriteX` / `spriteY` cells. Pauses are rows in a new `focus_session_pauses` table, written by a new `pause_session` sync operation stamped with database time. One shared deadline helper in `@chronostasis/contracts` adds 300 seconds per pause, and both server and client use it. The dial and popup are new web components used by `focus-gameplay.tsx`.

**Tech Stack:** React 19 + Vite + Tailwind (apps/web), Zod contracts (packages/contracts), Drizzle + PostgreSQL (packages/db), Vitest, Playwright, ImageMagick (one-off asset step).

**Spec:** `docs/superpowers/specs/2026-12-14-chr-18-focus-page.md`

## Global Constraints

- Branch `feature/CHR-18`, based on `integration`. Never commit to `integration` or `main`.
- Each task is one commit. Subject = `[CHR-18] ` + lowercase imperative, ≤ 36 characters in total, no body, no Conventional Commit prefix. Pass the unprefixed input to `git commit -m`; the commit-msg hook adds the prefix. Check that `git log -1 --format=%s` has exactly one prefix.
- **Do not stage or commit implementation until the user has reviewed the unstaged diff and confirmed.** Each "Commit" step below is gated on that confirmation.
- Node `24.20.0`, pnpm `10.34.7`. GTS formatting: `pnpm format:fix`.
- Duration range: 15–180 minutes, 5-minute steps, default 25 (`PlannedDurationSecondsSchema`: 900–10800 s, multiple of 300). Unchanged.
- `PAUSE_DURATION_SECONDS = 300`. No early resume, no pause while paused, no limit on pause count, cancel allowed while paused.
- Sprite cells are 16×16 px. Render with `image-rendering: pixelated`.
- Keep the visible texts existing tests rely on: `Online session`, `Offline session`, `Claim reward`, `Reward pending`, `Cancel session`, `Verified`, `Unverified`, `Pending sync`.
- Add a brief comment above new functions whose purpose or constraints aren't obvious (AGENTS.md "Code comments").
- Schema change: a junction-style child table with a composite primary key, not a column of arrays (AGENTS.md "Database design").

## Review Focus

1. **Offline session stored before this release has no `pauses` field.** Expect it to load and run as unpaused, not crash. → Task 4, test `treats a stored session without pauses as unpaused`.
2. **Page reloaded during a pause.** Expect it to be still paused with the same resume countdown, because state comes from timestamps. → Task 4, test `restores the paused state from pause timestamps`.
3. **Pause pressed twice quickly, or in two tabs.** Expect the second to be rejected with `session_already_paused` and the UI to keep working. → Task 3, test `rejects a second pause while paused`; Task 4 disables the button while a pause is queued.
4. **Dial dragged across the top seam (180 → 15).** Expect it to clamp at the end it came from, not jump. → Task 2, test `clamps instead of wrapping across the top`.
5. **Page opened with an earlier reward already in the inventory.** Expect no popup on load. → Task 5, test `does not open for rewards that existed on load`.

---

### Task 1: Sprites and chest art

**Files:**
- Create: `apps/web/src/assets/sprites/items.png`, `apps/web/src/assets/sprites/chests.png`, `apps/web/src/assets/sprites/CREDITS.md`
- Create: `apps/web/src/sprite.tsx`, `apps/web/src/sprite.test.tsx`
- Modify: `packages/db/src/seeding.ts` (item cells)
- Modify: `apps/web/src/focus-gameplay.tsx`, `apps/web/src/focus-timer.tsx` (chest sprite)
- Modify: `ARCHITECTURE.md`, plus `docs/DEVELOPMENT.md` if it describes UI assets

**Interfaces:**
- Produces: `Sprite({sheet, x, y, label, scale = 4}: {sheet: 'items' | 'chests'; x: number; y: number; label: string; scale?: number}): JSX.Element` from `apps/web/src/sprite.tsx`.
- Produces: `FocusTimer` gains a prop `chest: {name: string; spriteX: number; spriteY: number}`, which replaces `chestName: string`.

- [ ] **Step 1: Prepare assets.** Copy from the scratchpad downloads (`/private/tmp/claude-501/s/775942766145/scratchpad/dl-items/items.png` and `.../dl-chests/x/16x16 Assorted RPG Icons/chests.png`). Then run `magick apps/web/src/assets/sprites/items.png -transparent '#6F776D' apps/web/src/assets/sprites/items.png`. Check with `magick identify` that items.png is 128×128 with alpha and chests.png is 128×96. If the scratch copies are gone, ask the user before downloading again (same URLs as in CREDITS.md).
- [ ] **Step 2: Write `CREDITS.md`.** For each file: title, author, OpenGameArt URL (`https://opengameart.org/content/16x16-rpg-items`, `https://opengameart.org/content/16x16-assorted-rpg-icons`), licence CC0, and the transparency command.
- [ ] **Step 3: Write failing tests** in `sprite.test.tsx`:

```tsx
it('crops the requested cell at the given scale', () => {
  render(<Sprite sheet="items" x={2} y={7} label="Blue gem" scale={4} />);
  const img = screen.getByRole('img', {name: 'Blue gem'});
  expect(img.style.width).toBe('64px');
  expect(img.style.height).toBe('64px');
  expect(img.style.backgroundSize).toBe('512px 512px');
  expect(img.style.backgroundPosition).toBe('-128px -448px');
});
it('uses the chest sheet dimensions', () => {
  render(<Sprite sheet="chests" x={0} y={0} label="Basic chest" scale={6} />);
  expect(screen.getByRole('img', {name: 'Basic chest'}).style.backgroundSize).toBe('768px 576px');
});
it('renders an empty labelled frame for a cell outside the sheet', () => {
  render(<Sprite sheet="chests" x={8} y={0} label="Missing" />);
  const img = screen.getByRole('img', {name: 'Missing'});
  expect(img.style.backgroundImage).toBe('');
});
```

- [ ] **Step 4: Run** `pnpm vitest run apps/web/src/sprite.test.tsx`. Expected: FAIL (module not found).
- [ ] **Step 5: Implement `Sprite`.** Import both PNGs. Keep the sheet sizes in one map (`items: {columns: 8, rows: 8}`, `chests: {columns: 8, rows: 6}`) and set inline style plus `image-rendering: pixelated`.
- [ ] **Step 6: Run** the test again. Expected: PASS.
- [ ] **Step 7: Remap item seed cells** in `seeding.ts`: Rusty key (4,4), Copper ring (7,4), Blue gem (2,7), Red gem (1,7), Token of Creation (5,5). Basic chest stays (0,0).
- [ ] **Step 8: Show the chest.** In the start form, render `<Sprite sheet="chests" … scale={6} label={chest.name} />` above the chest select. In `FocusTimer`, render the same sprite above the chest name. Update the `FocusTimer` call site.
- [ ] **Step 9: Docs.** Add the sprite assets, the `Sprite` component and the cell convention to `ARCHITECTURE.md`.
- [ ] **Step 10: Verify** with `pnpm lint && pnpm typecheck && pnpm test:unit`. Expected: all pass.
- [ ] **Step 11: Commit** (after the user's review). Unprefixed input: `add item and chest sprites`. Expected subject: `[CHR-18] add item and chest sprites`.

### Task 2: Circular duration dial

**Files:**
- Create: `apps/web/src/duration-dial.tsx`, `apps/web/src/duration-dial.test.tsx`
- Modify: `apps/web/src/focus-gameplay.tsx` (replace the `<select>`, drop `durations` and `selectStyle` if unused)
- Modify: `tests/e2e/authenticated.spec.ts` (the two `getByLabel('Duration').selectOption('15')` calls)

**Interfaces:**
- Produces: `DurationDial({value, onChange, describedBy}: {value: number; onChange: (minutes: number) => void; describedBy?: string}): JSX.Element`.
- Produces (exported for tests): `MIN_MINUTES = 15`, `MAX_MINUTES = 180`, `STEP_MINUTES = 5`; `minutesToAngle(minutes: number): number` (degrees clockwise from 12 o'clock, 15 → 0, 180 → 360); `angleToMinutes(angle: number, previous: number): number`; `stepMinutes(minutes: number, key: string): number | null` (null for keys it ignores).

- [ ] **Step 1: Write failing tests**:

```ts
it('maps the range onto a full turn', () => {
  expect(minutesToAngle(15)).toBe(0);
  expect(minutesToAngle(180)).toBe(360);
  expect(minutesToAngle(97.5)).toBe(180);
});
it('rounds a dragged angle to the nearest 5 minutes', () => {
  expect(angleToMinutes(minutesToAngle(42), 40)).toBe(40);
  expect(angleToMinutes(minutesToAngle(43), 40)).toBe(45);
});
it('clamps instead of wrapping across the top', () => {
  expect(angleToMinutes(5, 180)).toBe(180);   // just past the top, coming from the end
  expect(angleToMinutes(355, 15)).toBe(15);   // just before the top, coming from the start
});
it.each([
  ['ArrowRight', 25, 30], ['ArrowUp', 25, 30], ['ArrowLeft', 25, 20], ['ArrowDown', 25, 20],
  ['PageUp', 25, 55], ['PageDown', 25, 15], ['Home', 90, 15], ['End', 90, 180],
  ['ArrowRight', 180, 180], ['ArrowLeft', 15, 15],
])('%s from %i gives %i', (key, from, to) => {
  expect(stepMinutes(from, key)).toBe(to);
});
it('exposes an accessible slider', async () => {
  const onChange = vi.fn();
  render(<DurationDial value={25} onChange={onChange} />);
  const slider = screen.getByRole('slider', {name: 'Duration'});
  expect(slider).toHaveAttribute('aria-valuemin', '15');
  expect(slider).toHaveAttribute('aria-valuemax', '180');
  expect(slider).toHaveAttribute('aria-valuenow', '25');
  expect(slider).toHaveAttribute('aria-valuetext', '25 minutes');
  await userEvent.type(slider, '{ArrowRight}');
  expect(onChange).toHaveBeenCalledWith(30);
});
it('marks the Mythic threshold', () => {
  render(<DurationDial value={25} onChange={() => {}} />);
  expect(screen.getByText('Mythic')).toBeVisible();
});
```

- [ ] **Step 2: Run** `pnpm vitest run apps/web/src/duration-dial.test.tsx`. Expected: FAIL.
- [ ] **Step 3: Implement.** The clamp rule for `angleToMinutes`: when the raw value differs from `previous` by more than half the range (82.5 min), the pointer crossed the seam, so return whichever end `previous` is nearer to. Pointer handling: `setPointerCapture` on pointer down; on pointer move, compute `atan2` from the SVG centre. The SVG has `touch-action: none`, a ring, an arc from 0° to `minutesToAngle(value)`, a handle, a tick at `minutesToAngle(60)` labelled `Mythic`, and centre text showing the minutes over `min`. The handle has `role="slider"`, `tabIndex=0` and the aria attributes above, with `aria-describedby={describedBy}`.
- [ ] **Step 4: Run** the test. Expected: PASS.
- [ ] **Step 5: Wire it up.** In `focus-gameplay.tsx`, replace the label and `<select>` with `<DurationDial value={duration} onChange={setDuration} describedBy={hasEligibleRewards ? undefined : 'focus-reward-eligibility'} />`.
- [ ] **Step 6: Update the E2E tests.** Replace `page.getByLabel('Duration').selectOption('15')` with `await page.getByRole('slider', {name: 'Duration'}).press('Home')`, then assert `aria-valuenow` = `15`.
- [ ] **Step 7: Verify** with `pnpm lint && pnpm typecheck && pnpm test:unit`. Expected: pass.
- [ ] **Step 8: Commit** (after review). Input: `add duration dial`. Subject: `[CHR-18] add duration dial`.

### Task 3: Server-side session pause

**Files:**
- Create: `packages/contracts/src/session-timing.ts`, `packages/contracts/src/session-timing.test.ts`
- Modify: `packages/contracts/src/sync.ts`, `packages/contracts/src/index.ts` (exports), `packages/contracts/src/sync.test.ts`
- Modify: `packages/db/src/schema.ts`, `packages/db/src/sync.ts`, `packages/db/src/snapshot.ts`
- Create: `packages/db/drizzle/0009_chr18_session_pauses.sql` (+ `meta/` snapshot), generated
- Modify: `packages/db/tests/sync.integration.test.ts`, `packages/db/tests/focus-sessions.integration.test.ts`
- Modify: `tests/e2e/session-clock.ts` (`ageOnlineSession` counts pauses)
- Modify: `ARCHITECTURE.md`

**Interfaces:**
- Produces in `@chronostasis/contracts`:
  - `PAUSE_DURATION_SECONDS = 300`
  - `type SessionPause = {pausedAt: string}`
  - `sessionDeadlineMs(session: {startedAt: string; plannedDurationSeconds: number}, pauses: readonly SessionPause[]): number`, equal to `Date.parse(startedAt) + (planned + pauses.length × 300) × 1000`
  - `activePauseEndMs(pauses: readonly SessionPause[], nowMs: number): number | null`, the end of the latest pause if it is later than `nowMs`, otherwise null
  - `remainingMs(deadlineMs: number, nowMs: number, pauseEndMs: number | null): number`, equal to `max(0, deadlineMs − max(nowMs, pauseEndMs ?? nowMs))`
  - `SyncOperationSchema` member `{type: 'pause_session', operationId: uuid, sessionId: uuid}` and `'pause_session'` in `SyncOperationTypeSchema`
  - `UserSnapshotSchema.sessionPauses: {sessionId: uuid; pausedAt: timestamp}[]`
- Produces in `@chronostasis/db`: table `focusSessionPauses` (`session_id` uuid FK → `focus_sessions.id` on delete cascade, `paused_at` timestamptz, PK (`session_id`, `paused_at`)).
- Rejection codes: `session_not_running`, `session_already_paused`, `session_finished`, all with `retryable: false`.

- [ ] **Step 1: Write failing timing tests** (`session-timing.test.ts`):

```ts
const start = {startedAt: '2026-12-14T10:00:00.000Z', plannedDurationSeconds: 900};
const t = (iso: string) => Date.parse(iso);
it('has no extra time without pauses', () => {
  expect(sessionDeadlineMs(start, [])).toBe(t('2026-12-14T10:15:00.000Z'));
});
it('adds five minutes per pause', () => {
  const pauses = [{pausedAt: '2026-12-14T10:01:00.000Z'}, {pausedAt: '2026-12-14T10:10:00.000Z'}];
  expect(sessionDeadlineMs(start, pauses)).toBe(t('2026-12-14T10:25:00.000Z'));
});
it('reports the end of a pause in progress', () => {
  const pauses = [{pausedAt: '2026-12-14T10:01:00.000Z'}];
  expect(activePauseEndMs(pauses, t('2026-12-14T10:03:00.000Z'))).toBe(t('2026-12-14T10:06:00.000Z'));
  expect(activePauseEndMs(pauses, t('2026-12-14T10:06:00.000Z'))).toBeNull();
});
it('freezes the remaining time during a pause', () => {
  const pauses = [{pausedAt: '2026-12-14T10:01:00.000Z'}];
  const deadline = sessionDeadlineMs(start, pauses);
  for (const now of ['10:01:00', '10:04:00', '10:06:00'])
    expect(remainingMs(deadline, t(`2026-12-14T${now}.000Z`), activePauseEndMs(pauses, t(`2026-12-14T${now}.000Z`)))).toBe(14 * 60_000);
});
```

In `sync.test.ts`, add: `pause_session` parses; `pause_session` with extra keys is rejected; a snapshot with `sessionPauses` parses; a snapshot without `sessionPauses` is rejected.
- [ ] **Step 2: Run** `pnpm vitest run packages/contracts`. Expected: FAIL.
- [ ] **Step 3: Implement** `session-timing.ts`, the schema additions and the exports.
- [ ] **Step 4: Run** again. Expected: PASS.
- [ ] **Step 5: Add the table** to `schema.ts`, then generate the migration: `pnpm --filter @chronostasis/db exec drizzle-kit generate --name chr18_session_pauses`. Check that the SQL creates the table, the composite PK and the cascading FK, and nothing else.
- [ ] **Step 6: Write failing integration tests** in `sync.integration.test.ts`, each driving `pause_session` through the same sync entry point the existing session tests use:
  - `accepts a pause on a running session`: outcome `accepted`, one row in `focus_session_pauses`, snapshot `sessionPauses` has it.
  - `rejects a second pause while paused`: `session_already_paused`, `retryable: false`, still one row.
  - `accepts a new pause after the previous one ends`: move the first row's `paused_at` back by 301 s with SQL, then pause again and get `accepted`.
  - `rejects pausing a cancelled or completed session` and `rejects pausing another user's session`: `session_not_running`.
  - `rejects a pause at or after the deadline`: age `started_at` past the deadline, then expect `session_finished`.
  - `returns already_processed for a replayed pause`.
  - `delays claim readiness by the pause length`: start a 900 s session, pause, set `started_at` to now − 901 s, claim and get `session_too_early` (retryable). Then set `started_at` to now − 1201 s, claim and get `accepted`.
  - In `focus-sessions.integration.test.ts`: `deletes pauses with their session` (cascade).
- [ ] **Step 7: Run** `pnpm test:integration`. Expected: the new tests FAIL.
- [ ] **Step 8: Implement in `packages/db/src/sync.ts`.** Add `pauseSession(tx, userId, op)`, dispatched from the operation switch next to `cancel_session`. Lock the session row the way `cancelSession` does, apply the three checks in the order the spec lists, then insert `paused_at = clock_timestamp()` and bump the revision as other accepted operations do. Add the pause term to the `claim_reward` readiness expression: `+ (select count(*) from focus_session_pauses p where p.session_id = focus_sessions.id) * interval '300 seconds'`. In `snapshot.ts`, select the user's pauses joined through `focus_sessions.user_id`, ordered by `paused_at`.
- [ ] **Step 9: Run** `pnpm test:integration`. Expected: PASS.
- [ ] **Step 10: Update the E2E helper.** In `ageOnlineSession`, age by `planned_duration_seconds + 300 × (pause count) + 1`.
- [ ] **Step 11: Docs.** Add the table, the operation, the snapshot field, the rejection codes and the deadline rule to `ARCHITECTURE.md`.
- [ ] **Step 12: Verify** with `pnpm lint && pnpm typecheck && pnpm test:unit && pnpm test:integration`. Expected: pass. Type errors from exhaustive switches over `SyncOperation` in `apps/web` are fixed in this task with a minimal `pause_session` case (no UI).
- [ ] **Step 13: Commit** (after review). Input: `add server session pause`. Subject: `[CHR-18] add server session pause`.

### Task 4: Pause on the Focus page

**Files:**
- Modify: `apps/web/src/sync-store.ts` (`OfflineSession.pauses?: string[]`, `pauseLocalSession`)
- Modify: `apps/web/src/sync-engine.ts` (`pauseOfflineSession`, deadline with pauses in `completeOfflineSession`)
- Modify: `apps/web/src/sync-model.ts` (`sessionDeadlineMs` re-exported from contracts or deleted, with callers updated)
- Modify: `apps/web/src/focus-timer.tsx`, `apps/web/src/focus-gameplay.tsx`
- Test: `apps/web/src/sync-model.test.ts`, a new `apps/web/src/focus-timer.test.tsx`, `apps/web/src/sync-storage.spec.ts`, `tests/e2e/authenticated.spec.ts`

**Interfaces:**
- Consumes: `sessionDeadlineMs`, `activePauseEndMs`, `remainingMs`, `PAUSE_DURATION_SECONDS`, `pause_session` (Task 3).
- Produces: `storage.pauseLocalSession(sessionId: string, pausedAt: string): Promise<void>`; `engine.pauseOfflineSession(sessionId: string): Promise<void>`. It rejects with `'This timer is no longer running.'` for an unknown session, `'The timer is already paused.'` while paused, and `'The focus timer has finished.'` at or after the deadline.
- Produces: `FocusTimer` props gain `pauses: readonly SessionPause[]`, `pausePending: boolean`, `pauseDisabledReason: string | null`, `onPause: () => void`.

- [ ] **Step 1: Write failing tests** (`focus-timer.test.tsx`, with fake timers):
  - `freezes the countdown and shows the resume time while paused`: a 900 s session started 90 s ago, paused at now − 30 s. Expect `timer` text `14:00`, a status line containing `Paused, resumes in 4:30`, and a disabled button named `Paused`. Advance 270 s. Expect the button `Pause` enabled and the timer `14:00`, then advance 1 s and expect `13:59`.
  - `restores the paused state from pause timestamps`: the same props on a fresh mount give the same output (no internal pause state).
  - `shows Pausing… while a pause is queued`: `pausePending` gives a disabled `Pausing…`.
  - `explains why pause is unavailable`: `pauseDisabledReason="Connect to pause an online session."` gives a disabled button with that text visible.
  - `keeps Cancel enabled while paused`.
  - `disables Pause at zero`.

  In `sync-storage.spec.ts` (engine, IndexedDB): `pauses an offline session and extends its deadline`, `rejects a second offline pause while paused`, and `treats a stored session without pauses as unpaused`. The last one writes a `localSession` record with no `pauses` key directly, then calls `completeOfflineSession` after the original deadline and expects success.
- [ ] **Step 2: Run** `pnpm vitest run apps/web/src/focus-timer.test.tsx` and `pnpm test:e2e` scoped to `sync-storage.spec.ts` (Playwright project that runs it). Expected: FAIL.
- [ ] **Step 3: Implement the storage and engine.** `pauseLocalSession` reads, appends and writes in one IndexedDB transaction. `pauseOfflineSession` validates with `activePauseEndMs` and `sessionDeadlineMs` against `Date.now()`. `completeOfflineSession` uses `sessionDeadlineMs(local, (local.pauses ?? []).map(pausedAt => ({pausedAt})))`.
- [ ] **Step 4: Implement the timer.** `FocusTimer` derives everything from `deadline`, `pauses` and `now` through `remainingMs` and `activePauseEndMs`. In `focus-gameplay.tsx`:
  - pauses come from `localSession.pauses` for an offline session and `snapshot.sessionPauses` filtered by session ID for an online one;
  - `pausePending` is a queued `pause_session` for the active session;
  - `pauseDisabledReason` is `'Connect to pause an online session.'` when an online session is shown while `!online`;
  - `onPause` calls `engine.submitOperation({type: 'pause_session', operationId: crypto.randomUUID(), sessionId})` online or `engine.pauseOfflineSession(sessionId)` offline.
- [ ] **Step 5: Run** the unit and storage specs. Expected: PASS.
- [ ] **Step 6: E2E** (`authenticated.spec.ts`): `pauses and cancels an online session`. Start a session, click `Pause`, expect `Paused, resumes in` and a disabled `Paused`, click `Cancel session`, expect the start form back. Then `claims after a paused session finishes`: start, pause, `ageOnlineSession`, refresh/sync, `Claim reward` enabled.
- [ ] **Step 7: Verify** with `pnpm lint && pnpm typecheck && pnpm test:unit && pnpm test:e2e`. Expected: pass.
- [ ] **Step 8: Commit** (after review). Input: `add pause to focus timer`. Subject: `[CHR-18] add pause to focus timer`.

### Task 5: Reward claim popup

**Files:**
- Create: `apps/web/src/reward-dialog.tsx`, `apps/web/src/reward-dialog.test.tsx`
- Modify: `apps/web/src/focus-gameplay.tsx` (remove the "Latest reward" section, own the dialog), `apps/web/src/reward-item.tsx` (optional sprite)
- Modify: `tests/e2e/authenticated.spec.ts` (reward badges read inside the dialog, then `Collect`)
- Modify: `ARCHITECTURE.md` / UI docs if they mention "Latest reward"

**Interfaces:**
- Consumes: `Sprite` (Task 1), `RewardItem`, `ProjectedItem`.
- Produces: `RewardDialog({item, catalogueItem, onClose}: {item: ProjectedItem | null; catalogueItem: UserSnapshot['catalogue']['items'][number] | undefined; onClose: () => void}): JSX.Element | null`. It opens with `showModal()` when `item` becomes non-null and is labelled by the item name.
- Produces: `useNewReward(lastReward: ProjectedItem | undefined): [ProjectedItem | null, () => void]` in `focus-gameplay.tsx` (or its own file). It returns a reward only when its ID differs from the one present on first render and from the last one dismissed.

- [ ] **Step 1: Write failing tests** (`reward-dialog.test.tsx`; jsdom needs `HTMLDialogElement.prototype.showModal`/`close` stubs if absent):
  - `shows the item sprite, name, rarity and badges`: role `dialog` named `Blue gem`, role `img` named `Blue gem`, text `epic` (rarity as given), `Verified`.
  - `closes with Collect`: click `Collect`, `onClose` called once.
  - `closes with Escape`: a `cancel` event on the dialog calls `onClose`.
  - `does not open for rewards that existed on load`: `useNewReward` with the initial reward returns `null`; after a rerender with a new reward ID it returns that reward; after dismissing, a rerender with the same ID returns `null`.
- [ ] **Step 2: Run** `pnpm vitest run apps/web/src/reward-dialog.test.tsx`. Expected: FAIL.
- [ ] **Step 3: Implement.** The dialog shows the item sprite at scale 8 above `RewardItem`, with a `Collect` button. On close, return focus to the Focus page heading.
- [ ] **Step 4: Run** the test. Expected: PASS.
- [ ] **Step 5: Wire it into `focus-gameplay.tsx`** and delete the "Latest reward" section.
- [ ] **Step 6: Update the E2E tests.** Where they read `Pending sync` / `Verified` after a claim on the Focus page, scope to `page.getByRole('dialog')` and then click `Collect`. Add `shows the reward popup once after claiming`: claim, see the dialog, click `Collect`, reload, and expect no dialog.
- [ ] **Step 7: Verify** with `pnpm lint && pnpm typecheck && pnpm test:unit && pnpm test:e2e`. Expected: pass.
- [ ] **Step 8: Commit** (after review). Input: `add reward claim popup`. Subject: `[CHR-18] add reward claim popup`.

### Task 7: Chest picker popup

**Files:**
- Create: `apps/web/src/chest-picker.tsx`, `apps/web/src/chest-picker.test.tsx`
- Modify: `apps/web/src/focus-gameplay.tsx`, `tests/e2e/authenticated.spec.ts`, `ARCHITECTURE.md`

**Interfaces:**
- Produces: `ChestPicker({open, chests, items, chestItems, selectedId, statusOf, onSelect, onClose})`, where `statusOf(chestId) => 'unlocked' | 'pending' | {price: number, affordable: boolean}`.

- [ ] **Step 1: Write failing tests** in `chest-picker.test.tsx`: "shows each chest with its status and drops", "marks the selected chest", "selects a chest and closes", "closes with Escape without selecting", "dims chests the user cannot afford".
- [ ] **Step 2: Run** `pnpm vitest run apps/web/src/chest-picker.test.tsx`. Expected: FAIL, module missing.
- [ ] **Step 3: Implement** the native `<dialog>` modal (same pattern as `reward-dialog.tsx`) and replace the `<select>` in `focus-gameplay.tsx` with the centre chest button plus **Change chest**.
- [ ] **Step 4: Run** the unit tests, lint, typecheck. Expected: PASS.
- [ ] **Step 5: E2E:** `authenticated.spec.ts` opens the picker with **Change chest**, sees the dialog "Choose a chest", picks Basic chest.
- [ ] **Step 6: Commit** with hook input `add chest picker popup` → `[CHR-18] add chest picker popup`.

### Task 6: Full verification (no commit)

- [ ] **Step 1:** `pnpm install --frozen-lockfile`, then `pnpm verify:all`. Report each check's result by name, including any that could not run (Docker, Clerk test account).
- [ ] **Step 2:** Review all docs (`README.md`, `ARCHITECTURE.md`, `docs/*.md`) for anything this ticket made stale and fix it in the task that caused it.
- [ ] **Step 3:** Ask the user for permission to run Bugbot and Security Review. Do not start either without it.
