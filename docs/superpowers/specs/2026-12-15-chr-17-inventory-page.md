# CHR-17: Inventory page UI

## Intent

The Inventory page should look like a game inventory: item pictures in slots, with filters to find items. Today it is a list of text cards, one per copy.

## Design

- **Summary strip:** the existing five values (total, verified, unverified, waiting to sync, different items) as one compact row above the grid.
- **Filters**, combined with AND:
  - a name search (case-insensitive substring);
  - rarity chips: All, Common, Rare, Epic, Legendary, Mythic;
  - source chips: All, Focus reward, Offline claim, Account creation;
  - sort: Newest (latest copy received), Rarity (rarest first, then name), Name.
  - Chips are toggle buttons with `aria-pressed`. A "Showing N of M items · C copies" line reports the result. When nothing matches, the page says so and offers **Clear filters**.
- **Slots:** one slot per item, holding the copies that pass the filters. Each slot shows:
  - the sprite in a rarity-coloured frame (colours from `rarity-style.ts`), with a glow for epic and above;
  - the name;
  - a `×N` badge when there is more than one copy;
  - status chips: `Verified`, or `Unverified` when any copy is unverified, plus `Pending sync` when any copy is still queued.
- **Item popup:** clicking a slot opens a modal through `use-modal-dialog.ts` (Escape, ×, or a click outside closes it; focus returns to the slot). It shows the large sprite, name, rarity and description, and a "Copies" list with each copy's source, time, verification and sync state, newest first.
- **Empty inventory:** "Your rewards will appear here."

## Approaches

- **One slot per item with a count (chosen)** versus one card per copy (long and repetitive once the same rewards repeat) versus a table (not game-like).
- **Filtering copies before stacking (chosen):** a source filter then shows how many copies came from that source, instead of hiding or showing a whole stack.
- **Client-only filtering:** the snapshot already holds every copy, so no server or contract change is needed.

## Tests

- Unit tests for the pure stacking, filtering and sorting model.
- Component tests for slots, chips, empty and no-match states, and the popup.
- Browser tests that counted one list item per copy switch to the summary values.

## Non-goals

- Using, selling or equipping items; item stats display; persisting filter choices.

## Revision after review

The user asked for these changes after seeing the first version:

- **Separate slots:** every copy is its own slot; duplicates are no longer stacked with a `×N` count. The copy's popup says how many copies the user owns ("You own 2 copies") and shows that copy's source, time and status. `inventory-model.ts` now returns one entry per copy (`inventoryEntries`); filtering and sorting are unchanged and still run entirely in the browser on the synced snapshot.
- **Sort:** the native `<select>` became `fancy-select.tsx`, a styled WAI-ARIA select-only combobox (text labels, no icons) with a check mark on the current choice, keyboard support, and closing on an outside press.
- **Close button:** all popups use `close-button.tsx`, a round button with a centred SVG cross. Its keyboard focus is a soft fill with a thin ring hugging the circle. Popups focus the dialog itself when they open, so no ring appears on × until the user tabs to it.
- **Focus after closing a popup:** `focus-return.ts` returns focus to the control that opened the popup. After a mouse or touch close the ring is hidden (`data-quiet-focus`) until focus moves on; after a keyboard close it stays visible.
