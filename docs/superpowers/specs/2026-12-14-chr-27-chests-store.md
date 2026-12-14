# CHR-27: Chests page (store) UI

## Intent

The Chests page is the store. It should feel like part of the game: each chest is shown as a card with its picture, name and price, and clicking a chest shows what it can drop and the drop rates. The user also wants a very expensive chest in the seed data so a chest that has not been bought can be seen.

## Design

- **Cards:** a grid of chest cards, each a button with a large chest sprite, the name, the price (`Free` or a lock and `N coins`) and a status badge (`Unlocked`, `Purchase pending`, `Locked`). Locked chests show a greyed sprite.
- **Details popup:** clicking a card opens a modal dialog titled with the chest name. It shows:
  - the large sprite, the description and the price;
  - **Buy** when the chest is locked (disabled without enough coins), or the Unlocked / Purchase pending status;
  - "You can get": every item the chest can drop, with its sprite framed by rarity, its name and its rarity;
  - a **Drop rates** accordion (native `<details>`, closed by default) with the rarity roll odds, the rule that Mythic needs a session of at least one hour, the fallback rule, and each item's share within its rarity tier.
- Escape or the close button closes the popup, and focus returns to the card.
- **Seed:** a `royal-chest` named "Royal chest", price 9999, sprite cell (5,3) on the chest sheet, dropping Rusty key, Copper ring, Blue gem and Red gem. The account-creation token is not dropped.

## Approaches

- **Popup per chest (chosen)** versus expanding the card in place (reflows the grid and pushes other chests off screen on mobile) versus a separate chest detail route (more navigation for a quick look).
- **Native `<details>` accordion (chosen)** versus a custom accordion: built-in keyboard and screen-reader support, nothing to maintain.

## Constraints

- The purchase keeps using the queued `buy_chest` operation; no server change beyond the seed.
- Rarity frame colours match the Focus chest picker.
- Reuse `chestDropTable` and `rarityOdds` from `ui-model.ts` for the numbers.

## Non-goals

- Overall per-item probability across tiers (it depends on session length and fallbacks).
- Chest opening animation, real art.
