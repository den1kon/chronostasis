# CHR-17 Inventory Page Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Game-style inventory with item slots, filters and an item popup.

**Architecture:** a pure `inventory-model.ts` turns projected copies and the catalogue into filtered, sorted stacks. `inventory-collection.tsx` renders the summary, filters and slots. `inventory-item-dialog.tsx` renders the popup through `use-modal-dialog.ts`.

**Tech Stack:** React, Tailwind, Vitest + Testing Library, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-15-chr-17-inventory-page.md`

## Global Constraints

- Commit subjects: `[CHR-17] ` plus a lowercase imperative, at most 36 characters, no body.
- Keep the exact badge texts `Verified`, `Unverified` and `Pending sync`.

## Review Focus

- A copy whose catalogue item is missing still shows, as "Unknown item".
- A search with leading or trailing spaces still matches.
- Filters that match nothing show Clear filters, and clearing restores every slot.

---

### Task 1: Inventory model

- Create: `apps/web/src/inventory-model.ts`, `apps/web/src/inventory-model.test.ts`
- Produces: `inventoryStacks(items, catalogueItems, filter): InventoryStack[]`, `defaultInventoryFilter`, and the types `InventoryFilter` and `InventoryStack`.
- [ ] Tests: stacks copies by item, newest copy first; counts verified, unverified and pending; filters by query, rarity and source; sorts by newest, rarity and name; unknown items. Run; expected FAIL.
- [ ] Implement. Run; expected PASS.
- [ ] Commit `add inventory model` → `[CHR-17] add inventory model`.

### Task 2: Inventory UI

- Create: `apps/web/src/inventory-item-dialog.tsx`
- Modify: `inventory-collection.tsx` and its test, `account-gate.test.tsx` (if needed), `tests/e2e/authenticated.spec.ts`, `ARCHITECTURE.md`, `README.md`, `docs/DEVELOPMENT.md`
- [ ] Rewrite the component tests (slots, chips, search, no match and Clear filters, popup copies list, empty state). Run; expected FAIL.
- [ ] Implement. Run unit tests, lint and typecheck; expected PASS.
- [ ] E2E: count copies through the summary; open an item popup and close it by clicking outside.
- [ ] Commit `add inventory grid` → `[CHR-17] add inventory grid`.

### Task 3: Verification (no commit)

- [ ] `pnpm verify:all` passes.
