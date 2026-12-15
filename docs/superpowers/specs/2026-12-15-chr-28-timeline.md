# CHR-28 Timeline — design

## Intent

Replace the History table with a timeline that is pleasant to scroll back through. The user gave Forest's timeline as the reference (day pills, a vertical rail with nodes, a card per finished session) and asked for something that looks better. No statistics yet.

## Approaches

- **Forest's layout as-is (two events per session: "planted" and "finished").** Rejected: the start events double the length of the list without adding anything.
- **One entry per session on a rail, with a reward card (chosen).** Each session is one node; finished sessions show the chest they opened and the item it dropped. This is what Forest cannot show and what makes our timeline worth looking at.
- **A compact table with icons.** Rejected: it is the current page with decoration.

## Design

- The tab is renamed **Timeline**, at `/timeline`; `/history` redirects there, and sign-in may return to `/timeline`.
- Sessions are grouped by local day, newest first. Each day starts with a pill: `Today`, `Yesterday`, or a date such as `Tue, 17 Dec` (with the year when it is not this year).
- Each session is one entry on a vertical rail. The node and sentence depend on the session:
  - **Completed:** "Opened a 45-minute Basic chest". The node shows the reward's rarity colour. Below it, a card shows the time range, planned length, pauses and origin (offline). Inside the card the chest sprite leads to the reward sprite in its rarity frame, and the reward's name and rarity. Clicking the reward opens the same item popup as Inventory.
  - **Cancelled:** "Stopped a 25-minute Basic chest after 12 min", a dimmed node and a short card with a bar showing how far the session got.
  - **Running:** "Focusing on a 30-minute Basic chest", a glowing node and when it ends.
  - **Waiting to sync:** a dashed node with `Pending sync`. A queued offline claim still shows its reward; a queued online start has no start time yet and sits at the top of Today.
- The rail beside completed sessions is bright and beside cancelled ones faint.
- Empty timeline: a friendly line pointing to Focus.
- Everything is computed in the browser from the synced snapshot, queued operations and the local timer (`timeline-model.ts`), as before; no API or database change.

## Left to the builder

Exact colours, icons and spacing within the existing palette and sprite sheets.
