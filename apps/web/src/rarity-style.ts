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

// Soft glow behind rarer items in inventory slots; common and rare stay flat.
export const rarityGlow: Record<ItemRarity, string> = {
  common: '',
  rare: '',
  epic: 'shadow-[0_0_18px_-4px] shadow-purple-400/70',
  legendary: 'shadow-[0_0_20px_-3px] shadow-amber-400/80',
  mythic: 'shadow-[0_0_24px_-2px] shadow-rose-400/90',
};

// Solid fill for a timeline node, so a finished session shows what it dropped.
export const rarityNode: Record<ItemRarity, string> = {
  common: 'bg-leaf',
  rare: 'bg-sky-400',
  epic: 'bg-purple-400',
  legendary: 'bg-amber-400',
  mythic: 'bg-rose-400',
};
