import type {SyncOperation, UserSnapshot} from '@chronostasis/contracts';
import {describe, expect, it} from 'vitest';
import {
  chestDropTable,
  describeSource,
  descriptionText,
  formatDuration,
  formatTimestamp,
  outcomeRows,
  queueRows,
  rarityOdds,
  shortId,
  summarizeInventory,
} from './ui-model';
import type {ProjectedItem} from './sync-model';

type Catalogue = UserSnapshot['catalogue'];

const entity = {description: '', spriteX: 0, spriteY: 0};
const catalogue: Catalogue = {
  chests: [
    {id: 'basic-chest', name: 'Basic chest', price: 0, ...entity},
    {id: 'empty-chest', name: 'Empty chest', price: 5, ...entity},
  ],
  items: [
    {
      id: 'rusty-key',
      name: 'Rusty key',
      rarity: 'common',
      stats: {},
      ...entity,
    },
    {id: 'old-coin', name: 'Old coin', rarity: 'common', stats: {}, ...entity},
    {id: 'red-gem', name: 'Red gem', rarity: 'rare', stats: {}, ...entity},
    {id: 'sun-orb', name: 'Sun orb', rarity: 'mythic', stats: {}, ...entity},
  ],
  chestItems: [
    {chestId: 'basic-chest', itemId: 'rusty-key', weight: 3},
    {chestId: 'basic-chest', itemId: 'old-coin', weight: 1},
    {chestId: 'basic-chest', itemId: 'red-gem', weight: 2},
    {chestId: 'basic-chest', itemId: 'sun-orb', weight: 1},
    {chestId: 'basic-chest', itemId: 'ghost-item', weight: 1},
  ],
};

const sessionId = '11111111-1111-4111-8111-111111111111';
const otherSessionId = '22222222-2222-4222-8222-222222222222';
const opId = '33333333-3333-4333-8333-333333333333';

function item(overrides: Partial<ProjectedItem>): ProjectedItem {
  return {
    id: crypto.randomUUID(),
    itemId: 'rusty-key',
    sessionId: null,
    acquisitionSource: 'session_reward',
    isVerified: true,
    receivedAt: '2026-01-01T00:00:00.000Z',
    pending: false,
    ...overrides,
  };
}

describe('small formatters', () => {
  it('shortens identifiers to eight characters', () => {
    expect(shortId('abcdef12-3456-7890-abcd-ef1234567890')).toBe('abcdef12');
    expect(shortId('abc')).toBe('abc');
  });

  it('formats planned durations in hours and minutes', () => {
    expect(formatDuration(900)).toBe('15 min');
    expect(formatDuration(1500)).toBe('25 min');
    expect(formatDuration(3600)).toBe('1 h');
    expect(formatDuration(5400)).toBe('1 h 30 min');
    expect(formatDuration(10800)).toBe('3 h');
  });

  it('formats timestamps for a fixed locale and zone, falling back to the input', () => {
    expect(formatTimestamp('2026-03-04T13:05:00.000Z', 'en-GB', 'UTC')).toBe(
      '4 Mar 2026, 13:05',
    );
    expect(formatTimestamp('not a date', 'en-GB', 'UTC')).toBe('not a date');
  });

  it('shows only string descriptions', () => {
    expect(descriptionText('A shiny thing')).toBe('A shiny thing');
    expect(descriptionText(null)).toBe('');
    expect(descriptionText({text: 'x'})).toBe('');
    expect(descriptionText(['x'])).toBe('');
  });

  it('names each acquisition source', () => {
    expect(describeSource('account_creation')).toBe('Account creation');
    expect(describeSource('session_reward')).toBe('Focus reward');
    expect(describeSource('offline_claim')).toBe('Offline claim');
  });
});

describe('summarizeInventory', () => {
  it('counts an empty inventory as zeros', () => {
    expect(summarizeInventory([])).toEqual({
      total: 0,
      verified: 0,
      unverified: 0,
      pending: 0,
      distinct: 0,
    });
  });

  it('counts verification, pending sync and distinct items', () => {
    expect(
      summarizeInventory([
        item({}),
        item({}),
        item({itemId: 'red-gem', isVerified: false}),
        item({itemId: 'red-gem', isVerified: false, pending: true}),
      ]),
    ).toEqual({total: 4, verified: 2, unverified: 2, pending: 1, distinct: 2});
  });
});

describe('chestDropTable', () => {
  it('lists shares within each rarity tier from highest rarity to lowest', () => {
    expect(chestDropTable(catalogue, 'basic-chest')).toEqual([
      {itemId: 'sun-orb', name: 'Sun orb', rarity: 'mythic', sharePercent: 100},
      {itemId: 'red-gem', name: 'Red gem', rarity: 'rare', sharePercent: 100},
      {
        itemId: 'rusty-key',
        name: 'Rusty key',
        rarity: 'common',
        sharePercent: 75,
      },
      {
        itemId: 'old-coin',
        name: 'Old coin',
        rarity: 'common',
        sharePercent: 25,
      },
    ]);
  });

  it('rounds shares to one decimal and skips unknown catalogue items', () => {
    const thirds: Catalogue = {
      ...catalogue,
      chestItems: [
        {chestId: 'basic-chest', itemId: 'rusty-key', weight: 1},
        {chestId: 'basic-chest', itemId: 'old-coin', weight: 2},
      ],
    };
    expect(
      chestDropTable(thirds, 'basic-chest').map(row => row.sharePercent),
    ).toEqual([66.7, 33.3]);
  });

  it('returns no rows for a chest without items', () => {
    expect(chestDropTable(catalogue, 'empty-chest')).toEqual([]);
  });
});

describe('rarityOdds', () => {
  it('matches the shared selector brackets and totals 100 percent', () => {
    expect(rarityOdds).toEqual([
      {rarity: 'mythic', percent: 0.5},
      {rarity: 'legendary', percent: 1},
      {rarity: 'epic', percent: 5},
      {rarity: 'rare', percent: 20},
      {rarity: 'common', percent: 73.5},
    ]);
    expect(rarityOdds.reduce((sum, {percent}) => sum + percent, 0)).toBe(100);
  });
});

describe('queueRows and outcomeRows', () => {
  const operations: SyncOperation[] = [
    {type: 'buy_chest', operationId: opId, chestId: 'basic-chest'},
    {
      type: 'start_session',
      operationId: opId,
      sessionId,
      chestId: 'basic-chest',
      plannedDurationSeconds: 1500,
    },
    {type: 'claim_reward', operationId: opId, sessionId},
    {type: 'cancel_session', operationId: opId, sessionId},
    {
      type: 'offline_session_claim',
      operationId: opId,
      sessionId,
      chestId: 'basic-chest',
      plannedDurationSeconds: 900,
      startedAt: '2026-01-03T10:00:00.000Z',
      endedAt: '2026-01-03T10:15:00.000Z',
      itemInstanceId: otherSessionId,
      itemId: 'rusty-key',
    },
    {type: 'pause_session', operationId: opId, sessionId},
  ];

  it('numbers queued operations in order with readable details', () => {
    expect(queueRows(operations)).toEqual([
      {
        position: 1,
        operationId: opId,
        label: 'Chest purchase',
        detail: 'Chest basic-chest',
      },
      {
        position: 2,
        operationId: opId,
        label: 'Session start',
        detail: 'Session 11111111 · basic-chest · 25 min',
      },
      {
        position: 3,
        operationId: opId,
        label: 'Reward claim',
        detail: 'Session 11111111',
      },
      {
        position: 4,
        operationId: opId,
        label: 'Session cancellation',
        detail: 'Session 11111111',
      },
      {
        position: 5,
        operationId: opId,
        label: 'Offline reward',
        detail: 'Session 11111111 · item rusty-key',
      },
      {
        position: 6,
        operationId: opId,
        label: 'Session pause',
        detail: 'Session 11111111',
      },
    ]);
    expect(queueRows([])).toEqual([]);
  });

  it('labels outcome statuses and keeps retry information', () => {
    const base = {operationId: opId, type: 'buy_chest' as const};
    expect(
      outcomeRows([
        {...base, status: 'accepted', retryable: false},
        {...base, status: 'accepted_unverified', retryable: false},
        {...base, status: 'already_processed', retryable: false},
        {
          ...base,
          status: 'rejected',
          code: 'session_too_early',
          message: 'Too early.',
          retryable: true,
        },
      ]),
    ).toEqual([
      {
        operationId: opId,
        label: 'Chest purchase',
        status: 'Accepted',
        retryable: false,
      },
      {
        operationId: opId,
        label: 'Chest purchase',
        status: 'Accepted (unverified)',
        retryable: false,
      },
      {
        operationId: opId,
        label: 'Chest purchase',
        status: 'Already processed',
        retryable: false,
      },
      {
        operationId: opId,
        label: 'Chest purchase',
        status: 'Rejected',
        code: 'session_too_early',
        message: 'Too early.',
        retryable: true,
      },
    ]);
  });
});
