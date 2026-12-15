// @vitest-environment jsdom
import {cleanup, fireEvent, screen, within} from '@testing-library/react';
import {afterEach, describe, expect, it} from 'vitest';
import {InventoryCollection} from './inventory-collection';
import {renderPage, snapshotFixture} from './ui-test-fixtures';

afterEach(cleanup);

const sessionId = '11111111-1111-4111-8111-111111111111';
const items = [
  {
    id: 'a0000000-0000-4000-8000-000000000001',
    itemId: 'creation-token',
    sessionId: null,
    acquisitionSource: 'account_creation' as const,
    isVerified: true,
    receivedAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'a0000000-0000-4000-8000-000000000002',
    itemId: 'rusty-key',
    sessionId,
    acquisitionSource: 'session_reward' as const,
    isVerified: true,
    receivedAt: '2026-01-02T00:00:00.000Z',
  },
  {
    id: 'a0000000-0000-4000-8000-000000000004',
    itemId: 'rusty-key',
    sessionId: '55555555-5555-4555-8555-555555555555',
    acquisitionSource: 'session_reward' as const,
    isVerified: true,
    receivedAt: '2026-01-04T00:00:00.000Z',
  },
];
const offlineClaim = {
  type: 'offline_session_claim' as const,
  operationId: '33333333-3333-4333-8333-333333333333',
  sessionId: '44444444-4444-4444-8444-444444444444',
  chestId: 'basic-chest',
  plannedDurationSeconds: 900,
  startedAt: '2026-01-03T00:00:00.000Z',
  endedAt: '2026-01-03T00:15:00.000Z',
  itemInstanceId: 'a0000000-0000-4000-8000-000000000003',
  itemId: 'red-gem',
};

function summaryValue(label: string) {
  return screen.getByText(label).nextElementSibling?.textContent;
}

function renderInventory() {
  return renderPage(<InventoryCollection />, {
    snapshot: snapshotFixture({items}),
    pending: [offlineClaim],
  });
}

function slotNames() {
  return within(screen.getByRole('list', {name: 'Items'}))
    .getAllByRole('button')
    .map(slot => slot.getAttribute('aria-label'));
}

describe('InventoryCollection', () => {
  it('summarizes copies', () => {
    renderInventory();
    expect(summaryValue('Total copies')).toBe('4');
    expect(summaryValue('Verified copies')).toBe('3');
    expect(summaryValue('Unverified copies')).toBe('1');
    expect(summaryValue('Waiting to sync')).toBe('1');
    expect(summaryValue('Different items')).toBe('3');
  });

  it('shows one slot per item, newest first, with picture, count and status', () => {
    renderInventory();
    expect(slotNames()).toEqual([
      'Rusty key, common, 2 copies',
      'Red gem, rare, 1 copy',
      'Token of Creation, common, 1 copy',
    ]);
    const key = screen.getByRole('button', {name: /^Rusty key/});
    expect(within(key).getByRole('img', {name: 'Rusty key'})).toBeTruthy();
    expect(within(key).getByText('×2')).toBeTruthy();
    expect(within(key).getByText('Verified', {exact: true})).toBeTruthy();
    const gem = screen.getByRole('button', {name: /^Red gem/});
    expect(within(gem).queryByText('×1')).toBeNull();
    expect(within(gem).getByText('Unverified', {exact: true})).toBeTruthy();
    expect(within(gem).getByText('Pending sync', {exact: true})).toBeTruthy();
    expect(screen.getByText('Showing 3 of 3 items · 4 copies')).toBeTruthy();
  });

  it('searches by name', () => {
    renderInventory();
    fireEvent.change(screen.getByRole('searchbox', {name: 'Search items'}), {
      target: {value: 'gem'},
    });
    expect(slotNames()).toEqual(['Red gem, rare, 1 copy']);
    expect(screen.getByText('Showing 1 of 3 items · 1 copy')).toBeTruthy();
  });

  it('filters by rarity and by source with toggle chips', () => {
    renderInventory();
    const rarity = screen.getByRole('group', {name: 'Rarity'});
    const rare = within(rarity).getByRole('button', {name: 'Rare'});
    fireEvent.click(rare);
    expect(rare.getAttribute('aria-pressed')).toBe('true');
    expect(
      within(rarity)
        .getByRole('button', {name: 'All'})
        .getAttribute('aria-pressed'),
    ).toBe('false');
    expect(slotNames()).toEqual(['Red gem, rare, 1 copy']);

    fireEvent.click(within(rarity).getByRole('button', {name: 'All'}));
    fireEvent.click(
      within(screen.getByRole('group', {name: 'Source'})).getByRole('button', {
        name: 'Account creation',
      }),
    );
    expect(slotNames()).toEqual(['Token of Creation, common, 1 copy']);
  });

  it('sorts by rarity and by name', () => {
    renderInventory();
    const sort = screen.getByRole('combobox', {name: 'Sort'});
    fireEvent.change(sort, {target: {value: 'rarity'}});
    expect(slotNames()[0]).toBe('Red gem, rare, 1 copy');
    fireEvent.change(sort, {target: {value: 'name'}});
    expect(slotNames()).toEqual([
      'Red gem, rare, 1 copy',
      'Rusty key, common, 2 copies',
      'Token of Creation, common, 1 copy',
    ]);
  });

  it('explains when nothing matches and clears the filters', () => {
    renderInventory();
    fireEvent.change(screen.getByRole('searchbox', {name: 'Search items'}), {
      target: {value: 'dragon'},
    });
    fireEvent.click(
      within(screen.getByRole('group', {name: 'Rarity'})).getByRole('button', {
        name: 'Mythic',
      }),
    );
    expect(screen.getByText('No items match these filters.')).toBeTruthy();
    expect(screen.queryByRole('list', {name: 'Items'})).toBeNull();
    fireEvent.click(screen.getByRole('button', {name: 'Clear filters'}));
    expect(slotNames()).toHaveLength(3);
    expect(
      screen.getByRole<HTMLInputElement>('searchbox', {name: 'Search items'})
        .value,
    ).toBe('');
  });

  it('opens an item to list every copy with source, time and status', () => {
    renderInventory();
    fireEvent.click(screen.getByRole('button', {name: /^Rusty key/}));
    const dialog = screen.getByRole('dialog', {name: 'Rusty key'});
    const copies = within(
      within(dialog).getByRole('list', {name: 'Copies'}),
    ).getAllByRole('listitem');
    expect(copies).toHaveLength(2);
    const [newest, older] = copies as [HTMLElement, HTMLElement];
    expect(newest.querySelector('time')?.getAttribute('datetime')).toBe(
      '2026-01-04T00:00:00.000Z',
    );
    expect(within(older).getByText('Focus reward')).toBeTruthy();
    expect(within(older).getByText('Verified', {exact: true})).toBeTruthy();
    expect(older.querySelector('time')?.getAttribute('datetime')).toBe(
      '2026-01-02T00:00:00.000Z',
    );
  });

  it('shows the description, source and sync state in the popup', () => {
    renderInventory();
    fireEvent.click(screen.getByRole('button', {name: /^Token of Creation/}));
    const token = screen.getByRole('dialog', {name: 'Token of Creation'});
    expect(
      within(token).getByText('Granted when the account was created.'),
    ).toBeTruthy();
    expect(within(token).getByText('Account creation')).toBeTruthy();
    fireEvent(token, new Event('cancel', {cancelable: true}));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(
      screen.getByRole('button', {name: /^Token of Creation/}),
    );

    fireEvent.click(screen.getByRole('button', {name: /^Red gem/}));
    const gem = screen.getByRole('dialog', {name: 'Red gem'});
    expect(within(gem).getByText('Offline claim')).toBeTruthy();
    expect(within(gem).getByText('Unverified', {exact: true})).toBeTruthy();
    expect(within(gem).getByText('Pending sync', {exact: true})).toBeTruthy();
  });

  it('shows an empty state', () => {
    renderPage(<InventoryCollection />);
    expect(summaryValue('Total copies')).toBe('0');
    expect(screen.queryAllByRole('listitem')).toHaveLength(0);
    expect(screen.getByText('Your rewards will appear here.')).toBeTruthy();
    expect(screen.queryByRole('searchbox')).toBeNull();
  });
});
