import type {ItemRarity} from '@chronostasis/contracts';

// Border colour framing an item sprite by rarity; shared by the Focus chest
// picker and the Chests store so a rarity always looks the same.
export const rarityFrame: Record<ItemRarity, string> = {
  common: 'border-parchment/40',
  rare: 'border-sky-400',
  epic: 'border-purple-400',
  legendary: 'border-amber-400',
  mythic: 'border-rose-400',
};
