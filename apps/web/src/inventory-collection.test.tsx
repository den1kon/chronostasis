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

function slots(name: string) {
  return screen.getAllByRole('button', {name: new RegExp(`^${name},`)});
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

  it('shows every copy as its own slot, newest first, with picture and status', () => {
    renderInventory();
    expect(slotNames()).toEqual([
      'Rusty key, common, Verified',
      'Red gem, rare, Unverified, Pending sync',
      'Rusty key, common, Verified',
      'Token of Creation, common, Verified',
    ]);
    const [key] = slots('Rusty key');
    if (!key) throw new Error('missing slot');
    expect(within(key).getByRole('img', {name: 'Rusty key'})).toBeTruthy();
    expect(within(key).getByText('Verified', {exact: true})).toBeTruthy();
    const [gem] = slots('Red gem');
    if (!gem) throw new Error('missing slot');
    expect(within(gem).getByText('Unverified', {exact: true})).toBeTruthy();
    expect(within(gem).getByText('Pending sync', {exact: true})).toBeTruthy();
    expect(screen.getByText('Showing 4 of 4 copies')).toBeTruthy();
  });

  it('searches by name', () => {
    renderInventory();
    fireEvent.change(screen.getByRole('searchbox', {name: 'Search items'}), {
      target: {value: 'gem'},
    });
    expect(slotNames()).toEqual(['Red gem, rare, Unverified, Pending sync']);
    expect(screen.getByText('Showing 1 of 4 copies')).toBeTruthy();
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
    expect(slotNames()).toEqual(['Red gem, rare, Unverified, Pending sync']);

    fireEvent.click(within(rarity).getByRole('button', {name: 'All'}));
    fireEvent.click(
      within(screen.getByRole('group', {name: 'Source'})).getByRole('button', {
        name: 'Account creation',
      }),
    );
    expect(slotNames()).toEqual(['Token of Creation, common, Verified']);
  });

  it('sorts by rarity and by name with the sort dropdown', () => {
    renderInventory();
    const sort = screen.getByRole('combobox', {name: 'Sort'});
    expect(sort.textContent).toContain('Newest');
    fireEvent.click(sort);
    fireEvent.click(screen.getByRole('option', {name: 'Rarity'}));
    expect(sort.textContent).toContain('Rarity');
    expect(slotNames()[0]).toBe('Red gem, rare, Unverified, Pending sync');
    fireEvent.click(sort);
    fireEvent.click(screen.getByRole('option', {name: 'Name'}));
    expect(slotNames()).toEqual([
      'Red gem, rare, Unverified, Pending sync',
      'Rusty key, common, Verified',
      'Rusty key, common, Verified',
      'Token of Creation, common, Verified',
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
    expect(slotNames()).toHaveLength(4);
    expect(
      screen.getByRole<HTMLInputElement>('searchbox', {name: 'Search items'})
        .value,
    ).toBe('');
  });

  it('opens a copy with its source, time, status and owned count', () => {
    renderInventory();
    const [newest] = slots('Rusty key');
    if (!newest) throw new Error('missing slot');
    fireEvent.click(newest);
    const dialog = screen.getByRole('dialog', {name: 'Rusty key'});
    expect(within(dialog).getByText('Focus reward')).toBeTruthy();
    expect(within(dialog).getByText('Verified', {exact: true})).toBeTruthy();
    expect(dialog.querySelector('time')?.getAttribute('datetime')).toBe(
      '2026-01-04T00:00:00.000Z',
    );
    expect(within(dialog).getByText('You own 2 copies')).toBeTruthy();
  });

  it('shows the description and sync state, and returns focus on close', () => {
    renderInventory();
    const [tokenSlot] = slots('Token of Creation');
    if (!tokenSlot) throw new Error('missing slot');
    fireEvent.click(tokenSlot);
    const token = screen.getByRole('dialog', {name: 'Token of Creation'});
    expect(
      within(token).getByText('Granted when the account was created.'),
    ).toBeTruthy();
    expect(within(token).getByText('Account creation')).toBeTruthy();
    expect(within(token).getByText('You own 1 copy')).toBeTruthy();
    fireEvent.click(within(token).getByRole('button', {name: 'Close'}));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(tokenSlot);

    const [gem] = slots('Red gem');
    if (!gem) throw new Error('missing slot');
    fireEvent.click(gem);
    const dialog = screen.getByRole('dialog', {name: 'Red gem'});
    expect(within(dialog).getByText('Offline claim')).toBeTruthy();
    expect(within(dialog).getByText('Unverified', {exact: true})).toBeTruthy();
    expect(
      within(dialog).getByText('Pending sync', {exact: true}),
    ).toBeTruthy();
  });

  it('shows an empty state', () => {
    renderPage(<InventoryCollection />);
    expect(summaryValue('Total copies')).toBe('0');
    expect(screen.queryAllByRole('listitem')).toHaveLength(0);
    expect(screen.getByText('Your rewards will appear here.')).toBeTruthy();
    expect(screen.queryByRole('searchbox')).toBeNull();
  });
});
