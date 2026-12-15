import {describe, expect, it} from 'vitest';
import {
  defaultInventoryFilter,
  inventoryStacks,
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

const stacks = (filter: Partial<InventoryFilter> = {}) =>
  inventoryStacks(all, catalogueItems, {...defaultInventoryFilter, ...filter});

describe('inventoryStacks', () => {
  it('groups copies per item, newest copy first, with status counts', () => {
    const key = stacks().find(stack => stack.itemId === 'rusty-key');
    expect(key).toMatchObject({
      name: 'Rusty key',
      rarity: 'common',
      verified: 1,
      unverified: 1,
      pending: 1,
      latestReceivedAt: '2026-01-05T00:00:00.000Z',
    });
    expect(key?.copies.map(entry => entry.id)).toEqual([
      keyOffline.id,
      keyOld.id,
    ]);
  });

  it('sorts newest first by default', () => {
    expect(stacks().map(stack => stack.itemId)).toEqual([
      'rusty-key',
      'blue-gem',
      'sun-orb',
      'creation-token',
    ]);
  });

  it('sorts by rarity, rarest first, then by name', () => {
    expect(stacks({sort: 'rarity'}).map(stack => stack.name)).toEqual([
      'Sun orb',
      'Blue gem',
      'Rusty key',
      'Token of Creation',
    ]);
  });

  it('sorts by name', () => {
    expect(stacks({sort: 'name'}).map(stack => stack.name)).toEqual([
      'Blue gem',
      'Rusty key',
      'Sun orb',
      'Token of Creation',
    ]);
  });

  it('searches names case-insensitively, ignoring surrounding spaces', () => {
    expect(stacks({query: '  GEM '}).map(stack => stack.itemId)).toEqual([
      'blue-gem',
    ]);
    expect(stacks({query: 'nothing'})).toEqual([]);
  });

  it('filters by rarity', () => {
    expect(stacks({rarity: 'common'}).map(stack => stack.itemId)).toEqual([
      'rusty-key',
      'creation-token',
    ]);
  });

  it('filters copies by source before stacking', () => {
    const offline = stacks({source: 'offline_claim'});
    expect(offline.map(stack => stack.itemId)).toEqual(['rusty-key']);
    expect(offline[0]?.copies).toEqual([keyOffline]);
    expect(offline[0]).toMatchObject({verified: 0, unverified: 1});
  });

  it('combines filters', () => {
    expect(stacks({rarity: 'common', query: 'token'})).toHaveLength(1);
    expect(stacks({rarity: 'epic', source: 'account_creation'})).toEqual([]);
  });

  it('keeps copies of items missing from the catalogue', () => {
    const lost = copy('lost-thing', '2026-02-01T00:00:00.000Z');
    const result = inventoryStacks([lost], catalogueItems, {
      ...defaultInventoryFilter,
    });
    expect(result).toMatchObject([
      {itemId: 'lost-thing', name: 'Unknown item', rarity: null},
    ]);
    expect(
      inventoryStacks([lost], catalogueItems, {
        ...defaultInventoryFilter,
        rarity: 'common',
      }),
    ).toEqual([]);
  });
});
