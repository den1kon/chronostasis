import {describe, expect, it} from 'vitest';
import {
  defaultInventoryFilter,
  inventoryEntries,
  type InventoryFilter,
} from './inventory-model';
import type {ProjectedItem} from './sync-model';

const entity = {description: null, stats: {}, spriteX: 0, spriteY: 0};
const catalogueItems = [
  {...entity, id: 'rusty-key', name: 'Rusty key', rarity: 'common' as const},
  {...entity, id: 'blue-gem', name: 'Blue gem', rarity: 'epic' as const},
  {...entity, id: 'sun-orb', name: 'Sun orb', rarity: 'mythic' as const},
  {
    ...entity,
    id: 'creation-token',
    name: 'Token of Creation',
    rarity: 'common' as const,
  },
];

let next = 0;
function copy(
  itemId: string,
  receivedAt: string,
  patch: Partial<ProjectedItem> = {},
): ProjectedItem {
  next += 1;
  return {
    id: `copy-${String(next)}`,
    itemId,
    sessionId: null,
    acquisitionSource: 'session_reward',
    isVerified: true,
    receivedAt,
    pending: false,
    ...patch,
  };
}

const token = copy('creation-token', '2026-01-01T00:00:00.000Z', {
  acquisitionSource: 'account_creation',
});
const keyOld = copy('rusty-key', '2026-01-02T00:00:00.000Z');
const keyOffline = copy('rusty-key', '2026-01-05T00:00:00.000Z', {
  acquisitionSource: 'offline_claim',
  isVerified: false,
  pending: true,
});
const gem = copy('blue-gem', '2026-01-04T00:00:00.000Z');
const orb = copy('sun-orb', '2026-01-03T00:00:00.000Z');
const all = [token, keyOld, keyOffline, gem, orb];

const ids = (filter: Partial<InventoryFilter> = {}) =>
  inventoryEntries(all, catalogueItems, {
    ...defaultInventoryFilter,
    ...filter,
  }).map(entry => entry.copy.id);

describe('inventoryEntries', () => {
  it('keeps every copy as its own entry with its catalogue details', () => {
    const entries = inventoryEntries(
      all,
      catalogueItems,
      defaultInventoryFilter,
    );
    expect(entries).toHaveLength(5);
    expect(entries[0]).toMatchObject({
      copy: keyOffline,
      name: 'Rusty key',
      rarity: 'common',
      ownedCopies: 2,
    });
    expect(entries.find(entry => entry.copy === gem)?.ownedCopies).toBe(1);
  });

  it('sorts newest first by default', () => {
    expect(ids()).toEqual([keyOffline.id, gem.id, orb.id, keyOld.id, token.id]);
  });

  it('sorts by rarity, rarest first, then name, then newest', () => {
    expect(ids({sort: 'rarity'})).toEqual([
      orb.id,
      gem.id,
      keyOffline.id,
      keyOld.id,
      token.id,
    ]);
  });

  it('sorts by name, then newest', () => {
    expect(ids({sort: 'name'})).toEqual([
      gem.id,
      keyOffline.id,
      keyOld.id,
      orb.id,
      token.id,
    ]);
  });

  it('searches names case-insensitively, ignoring surrounding spaces', () => {
    expect(ids({query: '  GEM '})).toEqual([gem.id]);
    expect(ids({query: 'nothing'})).toEqual([]);
  });

  it('filters by rarity and by source', () => {
    expect(ids({rarity: 'common'})).toEqual([
      keyOffline.id,
      keyOld.id,
      token.id,
    ]);
    expect(ids({source: 'offline_claim'})).toEqual([keyOffline.id]);
  });

  it('counts owned copies regardless of the filters', () => {
    const [offline] = inventoryEntries(all, catalogueItems, {
      ...defaultInventoryFilter,
      source: 'offline_claim',
    });
    expect(offline?.ownedCopies).toBe(2);
  });

  it('combines filters', () => {
    expect(ids({rarity: 'common', query: 'token'})).toEqual([token.id]);
    expect(ids({rarity: 'epic', source: 'account_creation'})).toEqual([]);
  });

  it('keeps copies of items missing from the catalogue', () => {
    const lost = copy('lost-thing', '2026-02-01T00:00:00.000Z');
    expect(
      inventoryEntries([lost], catalogueItems, defaultInventoryFilter),
    ).toMatchObject([{name: 'Unknown item', rarity: null}]);
    expect(
      inventoryEntries([lost], catalogueItems, {
        ...defaultInventoryFilter,
        rarity: 'common',
      }),
    ).toEqual([]);
  });
});
