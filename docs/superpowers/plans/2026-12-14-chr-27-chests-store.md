# CHR-27 Chests Store Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Chest cards with sprite, name and price that open a details popup with drops and a drop-rate accordion, plus a seeded 9999-coin chest.

**Architecture:** `chests-view.tsx` renders card buttons; a new `chest-details-dialog.tsx` renders the native modal. Shared rarity frame colours move to `rarity-style.ts`. The seed adds one chest and four chest-item links.

**Tech Stack:** React, Tailwind, Vitest + Testing Library, Playwright, Drizzle.

**Spec:** `docs/superpowers/specs/2026-12-14-chr-27-chests-store.md`

## Global Constraints

- Commit subjects: `[CHR-27] ` plus a lowercase imperative, at most 36 characters, no body.
- Royal chest: id `royal-chest`, name `Royal chest`, price `9999`, sprite (5,3).

## Review Focus

- A chest with no items still opens and says it has no items.
- A queued purchase shows Purchase pending in both the card and the popup, with no Buy button.
- Focus returns to the card that opened the popup.

---

### Task 1: Seed the Royal chest

- Modify: `packages/db/src/seeding.ts`; Test: `packages/db/tests/catalogue.integration.test.ts`
- [ ] Update the seed test to expect `basic-chest` and `royal-chest`, and the four Royal chest item links. Run `pnpm test:integration`; expected FAIL.
- [ ] Add the chest and links to `seedCatalogue`. Run again; expected PASS.
- [ ] Commit `seed royal chest` → `[CHR-27] seed royal chest`.

### Task 2: Chest cards and details popup

- Create: `apps/web/src/chest-details-dialog.tsx`, `apps/web/src/rarity-style.ts`
- Modify: `apps/web/src/chests-view.tsx`, `apps/web/src/chests-view.test.tsx`, `apps/web/src/chest-picker.tsx`, `tests/e2e/authenticated.spec.ts`, `ARCHITECTURE.md`
- [ ] Rewrite `chests-view.test.tsx`: cards show sprite, price and status; clicking a card opens the dialog named after the chest; the dialog lists drops; Drop rates is closed by default and lists the rarity odds and per-tier shares; Buy disabled without coins and submits `buy_chest` when affordable; pending purchase hides Buy; empty chest says it has no items; Escape closes. Run; expected FAIL.
- [ ] Implement the cards and the dialog. Run unit tests, lint, typecheck; expected PASS.
- [ ] E2E: open Chests, open Royal chest, see Locked and the disabled Buy, open Drop rates.
- [ ] Commit `add chest details popup` → `[CHR-27] add chest details popup`.

### Task 3: Verification (no commit)

- [ ] `pnpm verify:all` passes.
