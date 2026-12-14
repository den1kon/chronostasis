# CHR-18 Focus Page

## Goal

Turn the Focus page from a plain test form into the real chest-opening screen. A player sees the chest they are opening as art, picks a duration on a circular dial, can pause and cancel the session, and receives the reward in a popup that shows the item. Art is placeholder CC0 pixel art loaded from spritesheets, so final art can later be swapped in without touching code.

This ticket covers the Focus page only. The Chests and Inventory pages keep their text UI; they can adopt the sprite component in their own tickets (CHR-17 is the inventory page).

## Acceptance criteria (from CHR-18)

1. You can see which chest you are opening.
2. You can set a timer: minimum 15 minutes, maximum 180 minutes, 5-minute increments.
3. Starting sends a request to the backend to start an opening session.
4. You can pause chest opening. Each pause lasts 5 minutes.
5. You can cancel chest opening.
6. A popup lets you claim your reward after the chest is opened.

## Current state (verified in code)

- `apps/web/src/focus-gameplay.tsx` renders the start form (chest select, unlock button, duration `<select>` of 15–180 in 5-minute steps, default 25) and the running timer (`focus-timer.tsx`). Start, claim, and cancel already work, online through queued `start_session` / `claim_reward` / `cancel_session` operations and offline through `engine.startOfflineSession` and `offline_session_claim`. Criteria 3 and 5 are met.
- The last reward is shown inline below the form through `RewardItem` (`reward-item.tsx`); there is no popup.
- Pausing does not exist in the contracts, the database, the server, or the client.
- The catalogue already gives each item and chest a spritesheet cell (`spriteX`, `spriteY`, stored in `items` and `chests`, sent in the snapshot). Nothing renders them. The seed places the five items at cells (0–4, 0) and the Basic chest at (0, 0).
- Server session timing uses database time: `start_session` stores `clock_timestamp()` as `started_at`, and `claim_reward` is ready when `clock_timestamp() >= started_at + planned_duration_seconds` (`packages/db/src/sync.ts`), otherwise it is rejected as retryable `session_too_early`. The client deadline is `sessionDeadlineMs` in `sync-model.ts`.

## Design

### 1. Sprites

**Assets.** Two CC0 16×16 spritesheets from OpenGameArt go in `apps/web/src/assets/sprites/` and are imported through Vite so they get hashed URLs:

| File | Source | Grid | Notes |
| -- | -- | -- | -- |
| `items.png` | "16x16 RPG items" by Jetrel, CC0 | 8×8 | The original has an opaque `#6F776D` background; it is made transparent once with `magick items.png -transparent '#6F776D' items.png` before committing. |
| `chests.png` | `chests.png` from "16x16 Assorted RPG Icons" by Shade, CC0 | 8×6 | Committed unchanged. Closed chests only. |

A `CREDITS.md` next to them records each source URL, author, licence, and the transparency step. Nothing else from the zip is committed.

**Cell mapping.** The Basic chest keeps (0, 0), a plain wooden chest. The item seed rows (`packages/db/src/seeding.ts`) change their cells to match the new sheet; the seed's upsert already rewrites `sprite_x` / `sprite_y`, so no migration is needed:

| Item | Cell | Sprite |
| -- | -- | -- |
| Rusty key | (4, 4) | orb (the sheet has no key; placeholder) |
| Copper ring | (7, 4) | ring |
| Blue gem | (2, 7) | blue gem |
| Red gem | (1, 7) | red gem |
| Token of Creation | (5, 5) | gold medallion |

**`Sprite` component** (`apps/web/src/sprite.tsx`). Props: `sheet` (`'items' | 'chests'`), `x`, `y`, `label`, `scale` (integer, default 4). It renders a `16·scale` square `<span role="img" aria-label={label}>` whose background is the sheet, sized to the sheet's width and height times `scale`, positioned at `-x·16·scale, -y·16·scale`, with `image-rendering: pixelated`. Each sheet's dimensions live in one constant map next to the imports. A cell outside the sheet renders an empty frame with the same label instead of throwing.

### 2. Chest display (criterion 1)

The start form shows the selected chest's sprite (scale 6) above its name. While a session runs, the timer view shows the same sprite (scale 6) above the chest name. The chest `<select>` stays as it is.

### 3. Circular duration slider (criterion 2)

Replaces the duration `<select>` with `DurationDial` (`apps/web/src/duration-dial.tsx`).

- **Look.** An SVG ring with a filled arc from the top (12 o'clock) clockwise to the handle and a round handle on the ring. The centre shows the minutes in large type (`25`) with `min` beneath. A tick on the ring marks 60 minutes, labelled **Mythic** in small text, because Mythic rewards need at least an hour.
- **Range.** 15 to 180 minutes in 5-minute steps, default 25, the same values the contract accepts (`PlannedDurationSecondsSchema`). The ring spans the full 15–180 range over 360°, so 15 sits at the top. Dragging never wraps: dragging past 180 toward the top clamps at 180, and dragging back past 15 clamps at 15.
- **Pointer.** Pointer down on the ring or handle captures the pointer; the angle from the centre maps to minutes and rounds to the nearest 5. Touch scrolling is disabled on the dial (`touch-action: none`).
- **Keyboard and screen readers.** The handle is the focusable element with `role="slider"`, `aria-valuemin=15`, `aria-valuemax=180`, `aria-valuenow`, `aria-valuetext="25 minutes"`, and `aria-label="Duration"`. Arrow Right/Up add 5, Left/Down subtract 5, Page Up/Down change by 30, Home/End jump to 15/180.
- **Pure helpers** for the maths, exported for unit tests: `minutesToAngle`, `angleToMinutes` (with clamping and rounding), and `stepMinutes(minutes, key)`.
- The existing eligibility message (`focus-reward-eligibility`) stays, linked to the slider with `aria-describedby`.

### 4. Pause (criterion 4)

**Rule.** A running session can be paused. A pause lasts exactly 5 minutes and then ends on its own; there is no early resume. A session cannot be paused while it is already paused. There is no limit on how many times a session can be paused (designer's call; each pause only delays the reward). Each pause moves the session's finish time 5 minutes later. Cancel still works while paused. Pause is disabled once the timer reaches zero.

**Data.** A new table records pauses, one row per pause, keyed to the session:

```
focus_session_pauses
  session_id  uuid         not null  FK → focus_sessions.id (on delete cascade)
  paused_at   timestamptz  not null
  primary key (session_id, paused_at)
```

The 5-minute length is a shared constant (`PAUSE_DURATION_SECONDS = 300` in `@chronostasis/contracts`), not a column, so every pause has the same length. A Drizzle migration adds the table.

**Contracts.**

- New operation `pause_session` with `operationId` and `sessionId`, added to `SyncOperationSchema` and `SyncOperationTypeSchema`.
- The snapshot gains a top-level `sessionPauses: {sessionId, pausedAt}[]` array, in line with how `userChests` and `chestItems` are sent.
- Helper `pausedSecondsBefore(pauses, now)` and `sessionDeadlineMs` both live in or move to shared code so client and server agree: the deadline is `startedAt + plannedDurationSeconds + pauses × 300` seconds.

**Server (`packages/db/src/sync.ts`).** `pause_session` locks the user's session row and:

- rejects with `session_not_running` if the session is not running or belongs to someone else,
- rejects with `session_already_paused` if the latest pause ends after `clock_timestamp()`,
- rejects with `session_finished` if `clock_timestamp()` is at or past the current deadline,
- otherwise inserts a pause at `clock_timestamp()` and accepts.

None of these rejections is retryable. Rejection codes are plain strings in the existing outcome `code` field, so the outcome schema does not change. Replaying the same `operationId` returns `already_processed`, as with the other operations. `claim_reward` readiness becomes `clock_timestamp() >= started_at + planned_duration_seconds + (pause count × 5 minutes)`.

**Online pauses need a connection.** The server stamps the pause with its own time, so a pause queued offline would land late. The Pause button for an online session is disabled while offline, with the reason shown next to it.

**Offline sessions.** The local `OfflineSession` gains `pauses: string[]` (ISO times), and the engine gains `pauseOfflineSession()`. The offline timer uses the same deadline helper. The resulting `offline_session_claim` carries a later `endedAt`, so the server needs no change for offline pauses and they are not sent.

**Timer view while paused.** The countdown freezes at the time remaining when the pause began. Under it, a status line reads `Paused, resumes in 4:32` and counts down. The Pause button is disabled and reads `Paused`. When the pause ends, the countdown continues on its own. For an online session the paused state comes from the snapshot's `sessionPauses`; while a `pause_session` operation is still queued, the button is disabled and reads `Pausing…`, and the countdown keeps running until the server's pause arrives.

### 5. Claim popup (criterion 6)

When the timer reaches zero, the **Claim reward** button stays where it is. After a claim produces a reward (the accepted online claim's item, or the provisional offline item), a modal `<dialog>` opens showing:

- the item sprite at scale 8,
- the item name and rarity,
- the existing `Verified` / `Unverified` and `Pending sync` badges,
- a **Collect** button that closes the dialog.

The dialog is labelled by the item name, traps focus while open (native `showModal`), closes on Escape, and returns focus to the Focus page heading. It opens once per reward: the shown reward ID is kept in component state so a re-render or sync does not reopen it. The inline "Latest reward" section below the form is removed because the popup replaces it. The `Reward pending` button text and the `Online session` / `Offline session` labels stay unchanged; the E2E steps that read the reward's `Pending sync` / `Verified` badges from the page read them from the popup instead.

## Testing

- **Unit (Vitest):** dial maths and keyboard steps; `Sprite` background size and position; pause deadline helper (no pauses, one pause, several pauses, a pause in progress); snapshot and operation schemas accept `pause_session` and `sessionPauses`.
- **Integration (Docker Postgres):** `pause_session` accepted, already paused, not running, finished, replayed; `claim_reward` too early by exactly the pause length, then ready; pauses cascade when a user is deleted.
- **Component:** the dial changes the planned duration sent in `start_session`; the timer shows the paused state; the popup opens once and closes with Collect and with Escape.
- **E2E (Playwright):** existing tests that choose a duration from the `<select>` switch to the slider (keyboard). New flows: start, pause, check the paused state, cancel; start, let the clock pass the deadline, claim, see the popup, collect. Offline pause is covered with the existing offline clock helpers.

## Documentation

- `ARCHITECTURE.md`: the new table, operation, snapshot field, deadline rule, and sprite assets.
- `README.md` / `docs/DEVELOPMENT.md`: where the sprites live and how to replace them, if those files describe UI assets.
- `apps/web/src/assets/sprites/CREDITS.md`: sources and licences.

## Approaches considered

- **Sprites: downloaded CC0 sheets (chosen)** versus drawing an original sheet in the repo. The user asked for downloaded sprites; the downloaded sheets look better and already match the catalogue's grid model. Using the items sheet as published, with seed cells remapped, was chosen over repacking the five items into a new sheet, so the full sheet stays available for future items.
- **Pause storage: a `focus_session_pauses` table (chosen)** versus a `paused_seconds` counter or a `paused_at` column on `focus_sessions`. A counter loses when each pause started, so the server could not tell whether a session is paused right now. A single column only keeps the latest pause. A child table keeps every pause and follows the project's rule of modelling relationships with foreign keys.
- **Pause timing: server clock (chosen)** versus trusting a client timestamp. Server time matches how starts and claims are already validated and stops a client from back-dating pauses; the cost is that online pauses need a connection.
- **Dial: custom SVG (chosen)** versus a library. The project uses no component library, and the dial is a small, testable piece.

## Non-goals

- Sprites on the Chests, Inventory, or History pages.
- Chest-opening animation (the chest pack has no open frames).
- Resuming a pause early, or pauses of other lengths.
- Final art.

## Left to the builder

- Exact colours and sizes of the dial ring, arc, and handle within the existing Tailwind tokens.
- Where the pause-related rejection codes are rendered (the existing rejected-outcome notices are expected to cover them).
- Splitting `focus-gameplay.tsx` into smaller components if it grows too large.

## Addendum: chest picker popup

Requested after the first review: choosing a chest should feel like part of the game and show what a chest can drop, instead of a plain dropdown.

- **Opening:** clicking the chest in the centre of the duration dial, or a visible **Change chest** button under the dial (the keyboard and screen-reader path), opens a modal "Choose a chest". The dropdown is removed.
- **Cards:** one per catalogue chest: large chest sprite, name, status (Unlocked, Free, price with a lock, or Purchase pending), and small sprites of the items it can drop, each framed in its rarity colour. The selected chest is highlighted and marked `aria-pressed`. Chests the user cannot afford are dimmed but still selectable.
- **Choosing:** clicking a card selects it and closes the popup; Escape closes without a change. Focus returns to the Change chest button.
- **Unlocking:** stays on the main form as before; the popup is only a picker.
- **Approaches:** a modal card grid (chosen) versus an inline horizontal carousel (takes room above the dial and hides drop previews on mobile) versus keeping the dropdown with sprites (native `<select>` options cannot show images).
