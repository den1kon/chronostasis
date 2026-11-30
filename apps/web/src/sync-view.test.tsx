// @vitest-environment jsdom
import {cleanup, screen, within} from '@testing-library/react';
import {afterEach, describe, expect, it} from 'vitest';
import {SyncView} from './sync-view';
import {renderPage, snapshotFixture} from './ui-test-fixtures';

afterEach(cleanup);

const opId = '33333333-3333-4333-8333-333333333333';
const sessionId = '11111111-1111-4111-8111-111111111111';

function value(label: string) {
  return screen.getByText(label).nextElementSibling?.textContent;
}

describe('SyncView', () => {
  it('shows connection state and the canonical snapshot', () => {
    renderPage(<SyncView />, {
      online: false,
      error: 'The server could not be reached.',
      snapshot: snapshotFixture({
        revision: 7,
        user: {id: '5e15220e-96eb-4123-8cd1-3fc37b06446a', coins: 4},
      }),
    });
    expect(value('Connection')).toBe('Offline');
    expect(value('Activity')).toBe('Idle');
    expect(value('Authorization')).toBe('Authorized');
    expect(value('Last error')).toBe('The server could not be reached.');
    expect(value('Revision')).toBe('7');
    expect(value('Catalogue version')).toBe('catalogue-ve…');
    expect(value('Account ID')).toBe('5e15220e');
    expect(value('Chests in catalogue')).toBe('2');
    expect(value('Items in catalogue')).toBe('5');
    expect(value('Owned copies')).toBe('0');
    expect(value('Sessions')).toBe('0');
  });

  it('reports syncing and no error', () => {
    renderPage(<SyncView />, {syncing: true});
    expect(value('Connection')).toBe('Online');
    expect(value('Activity')).toBe('Syncing');
    expect(value('Last error')).toBe('None');
  });

  it('reports unauthorized state', () => {
    renderPage(<SyncView />, {unauthorized: true});
    expect(value('Authorization')).toBe('Unauthorized');
  });

  it('compares server coins with coins after queued changes', () => {
    renderPage(<SyncView />, {
      snapshot: snapshotFixture({
        user: {id: '5e15220e-96eb-4123-8cd1-3fc37b06446a', coins: 10},
      }),
      pending: [{type: 'buy_chest', operationId: opId, chestId: 'gold-chest'}],
    });
    expect(value('Coins on server')).toBe('10');
    expect(value('Coins with queued changes')).toBe('0');
  });

  it('lists queued operations in order', () => {
    renderPage(<SyncView />, {
      pending: [
        {type: 'buy_chest', operationId: opId, chestId: 'basic-chest'},
        {type: 'claim_reward', operationId: opId, sessionId},
      ],
    });
    const queue = screen.getByRole('list', {name: 'Queued operations'});
    const entries = within(queue).getAllByRole('listitem');
    expect(entries.map(entry => entry.textContent)).toEqual([
      '1. Chest purchase — Chest basic-chest (33333333)',
      '2. Reward claim — Session 11111111 (33333333)',
    ]);
  });

  it('lists recent outcomes with their codes and explicit retryable values', () => {
    renderPage(<SyncView />, {
      outcomes: [
        {
          operationId: opId,
          type: 'buy_chest',
          status: 'accepted',
          retryable: false,
        },
        {
          operationId: opId,
          type: 'claim_reward',
          status: 'rejected',
          code: 'session_too_early',
          message: 'The session is not finished yet.',
          retryable: true,
        },
      ],
    });
    const list = screen.getByRole('list', {name: 'Recent outcomes'});
    expect(
      within(list)
        .getAllByRole('listitem')
        .map(entry => entry.textContent),
    ).toEqual([
      'Chest purchase — Accepted · Retryable: no',
      'Reward claim — Rejected (session_too_early): The session is not finished yet. · Retryable: yes',
    ]);
  });

  it('explains empty queue and outcomes', () => {
    renderPage(<SyncView />);
    expect(screen.getByText('Nothing is waiting to sync.')).toBeTruthy();
    expect(screen.getByText('No outcomes recorded yet.')).toBeTruthy();
    expect(screen.queryByRole('list')).toBeNull();
  });
});
