import {
  ItemRaritySchema,
  type ItemRarity,
  type UserSnapshot,
} from '@chronostasis/contracts';
import type {ProjectedItem} from './sync-model';

type CatalogueItem = UserSnapshot['catalogue']['items'][number];
export type InventorySource = ProjectedItem['acquisitionSource'];

export type InventoryFilter = {
  query: string;
  rarity: ItemRarity | 'all';
  source: InventorySource | 'all';
  sort: 'newest' | 'rarity' | 'name';
};

export const defaultInventoryFilter: InventoryFilter = {
  query: '',
  rarity: 'all',
  source: 'all',
  sort: 'newest',
};

export type InventoryStack = {
  itemId: string;
  name: string;
  // Null when the copy's item is missing from the cached catalogue.
  rarity: ItemRarity | null;
  catalogueItem: CatalogueItem | undefined;
  // Newest first.
  copies: ProjectedItem[];
  latestReceivedAt: string;
  verified: number;
  unverified: number;
  pending: number;
};

const rarityRank = (rarity: ItemRarity | null) =>
  rarity === null ? -1 : ItemRaritySchema.options.indexOf(rarity);

// Filters copies (search, rarity, source), then groups the survivors into one
// stack per item and sorts the stacks. Filtering before grouping makes a
// source filter count only the copies from that source.
export function inventoryStacks(
  items: readonly ProjectedItem[],
  catalogueItems: readonly CatalogueItem[],
  filter: InventoryFilter,
): InventoryStack[] {
  const catalogue = new Map(catalogueItems.map(item => [item.id, item]));
  const query = filter.query.trim().toLowerCase();
  const stacks = new Map<string, InventoryStack>();

  for (const copy of items) {
    const catalogueItem = catalogue.get(copy.itemId);
    const name = catalogueItem?.name ?? 'Unknown item';
    const rarity = catalogueItem?.rarity ?? null;
    if (query && !name.toLowerCase().includes(query)) continue;
    if (filter.rarity !== 'all' && rarity !== filter.rarity) continue;
    if (filter.source !== 'all' && copy.acquisitionSource !== filter.source)
      continue;

    const stack = stacks.get(copy.itemId) ?? {
      itemId: copy.itemId,
      name,
      rarity,
      catalogueItem,
      copies: [],
      latestReceivedAt: copy.receivedAt,
      verified: 0,
      unverified: 0,
      pending: 0,
    };
    stack.copies.push(copy);
    if (copy.receivedAt > stack.latestReceivedAt)
      stack.latestReceivedAt = copy.receivedAt;
    if (copy.isVerified) stack.verified += 1;
    else stack.unverified += 1;
    if (copy.pending) stack.pending += 1;
    stacks.set(copy.itemId, stack);
  }

  const result = [...stacks.values()];
  for (const stack of result)
    stack.copies.sort((a, b) => b.receivedAt.localeCompare(a.receivedAt));
  const byName = (a: InventoryStack, b: InventoryStack) =>
    a.name.localeCompare(b.name);
  return result.sort((a, b) => {
    if (filter.sort === 'name') return byName(a, b);
    if (filter.sort === 'rarity')
      return rarityRank(b.rarity) - rarityRank(a.rarity) || byName(a, b);
    return b.latestReceivedAt.localeCompare(a.latestReceivedAt) || byName(a, b);
  });
}
