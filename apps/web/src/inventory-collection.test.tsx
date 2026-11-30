// @vitest-environment jsdom
import {cleanup, screen, within} from '@testing-library/react';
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

describe('InventoryCollection', () => {
  it('summarizes copies without reusing the item badge texts', () => {
    renderPage(<InventoryCollection />, {
      snapshot: snapshotFixture({items}),
      pending: [offlineClaim],
    });
    expect(summaryValue('Total copies')).toBe('3');
    expect(summaryValue('Verified copies')).toBe('2');
    expect(summaryValue('Unverified copies')).toBe('1');
    expect(summaryValue('Waiting to sync')).toBe('1');
    expect(summaryValue('Different items')).toBe('3');
    // Browser tests count these exact badge texts per item.
    expect(screen.getAllByText('Verified', {exact: true})).toHaveLength(2);
    expect(screen.getAllByText('Unverified', {exact: true})).toHaveLength(1);
    expect(screen.getAllByText('Pending sync', {exact: true})).toHaveLength(1);
  });

  it('lists one item per owned copy with source, time and description', () => {
    renderPage(<InventoryCollection />, {
      snapshot: snapshotFixture({items}),
      pending: [offlineClaim],
    });
    const entries = screen.getAllByRole('listitem');
    expect(entries).toHaveLength(3);
    const token = entries[0];
    expect(token).toBeDefined();
    if (!token) return;
    expect(within(token).getByText('Token of Creation')).toBeTruthy();
    expect(
      within(token).getByText('Granted when the account was created.'),
    ).toBeTruthy();
    expect(within(token).getByText('Account creation')).toBeTruthy();
    expect(token.querySelector('time')?.getAttribute('datetime')).toBe(
      '2026-01-01T00:00:00.000Z',
    );
    expect(
      within(entries[1] as HTMLElement).getByText('Focus reward'),
    ).toBeTruthy();
    expect(
      within(entries[2] as HTMLElement).getByText('Offline claim'),
    ).toBeTruthy();
  });

  it('shows an empty state', () => {
    renderPage(<InventoryCollection />);
    expect(summaryValue('Total copies')).toBe('0');
    expect(screen.queryAllByRole('listitem')).toHaveLength(0);
    expect(screen.getByText('Your rewards will appear here.')).toBeTruthy();
  });
});
