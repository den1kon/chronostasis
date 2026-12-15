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

export type InventoryEntry = {
  copy: ProjectedItem;
  name: string;
  // Null when the copy's item is missing from the cached catalogue.
  rarity: ItemRarity | null;
  catalogueItem: CatalogueItem | undefined;
  // How many copies of this item the user owns, regardless of the filters.
  ownedCopies: number;
};

const rarityRank = (rarity: ItemRarity | null) =>
  rarity === null ? -1 : ItemRaritySchema.options.indexOf(rarity);

// Applies the search, rarity and source filters and the sort. Every copy
// stays its own entry: duplicates are shown as separate inventory slots.
export function inventoryEntries(
  items: readonly ProjectedItem[],
  catalogueItems: readonly CatalogueItem[],
  filter: InventoryFilter,
): InventoryEntry[] {
  const catalogue = new Map(catalogueItems.map(item => [item.id, item]));
  const owned = new Map<string, number>();
  for (const copy of items)
    owned.set(copy.itemId, (owned.get(copy.itemId) ?? 0) + 1);
  const query = filter.query.trim().toLowerCase();

  const entries = items.flatMap(copy => {
    const catalogueItem = catalogue.get(copy.itemId);
    const name = catalogueItem?.name ?? 'Unknown item';
    const rarity = catalogueItem?.rarity ?? null;
    if (query && !name.toLowerCase().includes(query)) return [];
    if (filter.rarity !== 'all' && rarity !== filter.rarity) return [];
    if (filter.source !== 'all' && copy.acquisitionSource !== filter.source)
      return [];
    return [
      {
        copy,
        name,
        rarity,
        catalogueItem,
        ownedCopies: owned.get(copy.itemId) ?? 1,
      },
    ];
  });

  const newest = (a: InventoryEntry, b: InventoryEntry) =>
    b.copy.receivedAt.localeCompare(a.copy.receivedAt);
  const byName = (a: InventoryEntry, b: InventoryEntry) =>
    a.name.localeCompare(b.name);
  return entries.sort((a, b) => {
    if (filter.sort === 'name') return byName(a, b) || newest(a, b);
    if (filter.sort === 'rarity')
      return (
        rarityRank(b.rarity) - rarityRank(a.rarity) ||
        byName(a, b) ||
        newest(a, b)
      );
    return newest(a, b) || byName(a, b);
  });
}
