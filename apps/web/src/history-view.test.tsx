// @vitest-environment jsdom
import {cleanup, screen, within} from '@testing-library/react';
import {afterEach, describe, expect, it} from 'vitest';
import {HistoryView} from './history-view';
import {renderPage, snapshotFixture} from './ui-test-fixtures';

afterEach(cleanup);

const sessions = [
  {
    id: '11111111-1111-4111-8111-111111111111',
    chestId: 'basic-chest',
    origin: 'online' as const,
    status: 'completed' as const,
    plannedDurationSeconds: 1500,
    startedAt: '2026-01-01T10:00:00.000Z',
    endedAt: '2026-01-01T10:25:00.000Z',
  },
  {
    id: '22222222-2222-4222-8222-222222222222',
    chestId: 'gold-chest',
    origin: 'online' as const,
    status: 'cancelled' as const,
    plannedDurationSeconds: 900,
    startedAt: '2026-01-02T10:00:00.000Z',
    endedAt: '2026-01-02T10:03:00.000Z',
  },
];

function bodyRows() {
  return within(screen.getByRole('table'))
    .getAllByRole('row')
    .slice(1)
    .map(row =>
      within(row)
        .getAllByRole('cell')
        .map(cell => cell.textContent),
    );
}

describe('HistoryView', () => {
  it('lists canonical sessions newest first', () => {
    renderPage(<HistoryView />, {snapshot: snapshotFixture({sessions})});
    expect(
      bodyRows().map(([chest, origin, status, planned]) => [
        chest,
        origin,
        status,
        planned,
      ]),
    ).toEqual([
      ['Gold chest', 'Online', 'Cancelled', '15 min'],
      ['Basic chest', 'Online', 'Completed', '25 min'],
    ]);
    const times = Array.from(document.querySelectorAll('time')).map(time =>
      time.getAttribute('datetime'),
    );
    expect(times).toContain('2026-01-01T10:25:00.000Z');
  });

  it('shows the local offline timer and queued offline claims', () => {
    renderPage(<HistoryView />, {
      snapshot: snapshotFixture({sessions}),
      localSession: {
        sessionId: '66666666-6666-4666-8666-666666666666',
        chestId: 'basic-chest',
        plannedDurationSeconds: 1800,
        startedAt: '2026-01-04T10:00:00.000Z',
        pauses: [],
      },
      pending: [
        {
          type: 'offline_session_claim',
          operationId: '33333333-3333-4333-8333-333333333333',
          sessionId: '44444444-4444-4444-8444-444444444444',
          chestId: 'basic-chest',
          plannedDurationSeconds: 900,
          startedAt: '2026-01-03T10:00:00.000Z',
          endedAt: '2026-01-03T10:15:00.000Z',
          itemInstanceId: 'a0000000-0000-4000-8000-000000000003',
          itemId: 'rusty-key',
        },
      ],
    });
    expect(bodyRows().map(row => row.slice(1, 3))).toEqual([
      ['Offline', 'Running'],
      ['Offline', 'Pending sync'],
      ['Online', 'Cancelled'],
      ['Online', 'Completed'],
    ]);
    // A running session has no end time yet.
    expect(bodyRows()[0]?.[5]).toBe('—');
  });

  it('shows a queued online start without a start time', () => {
    renderPage(<HistoryView />, {
      pending: [
        {
          type: 'start_session',
          operationId: '33333333-3333-4333-8333-333333333333',
          sessionId: '77777777-7777-4777-8777-777777777777',
          chestId: 'basic-chest',
          plannedDurationSeconds: 1500,
        },
      ],
    });
    expect(bodyRows()).toEqual([
      ['Basic chest', 'Online', 'Pending sync', '25 min', '—', '—'],
    ]);
  });

  it('shows an empty state', () => {
    renderPage(<HistoryView />);
    expect(screen.queryByRole('table')).toBeNull();
    expect(screen.getByText('No focus sessions yet.')).toBeTruthy();
  });
});
