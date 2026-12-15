// @vitest-environment jsdom
import {cleanup, fireEvent, screen, within} from '@testing-library/react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {TimelineView} from './timeline-view';
import {renderPage, snapshotFixture} from './ui-test-fixtures';

beforeEach(() => {
  vi.useFakeTimers({toFake: ['Date'], now: new Date('2026-01-02T18:00:00Z')});
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const ids = {
  done: '11111111-1111-4111-8111-111111111111',
  cancelled: '22222222-2222-4222-8222-222222222222',
  claim: '44444444-4444-4444-8444-444444444444',
  local: '66666666-6666-4666-8666-666666666666',
};
const copyId = 'a0000000-0000-4000-8000-000000000001';

const snapshot = snapshotFixture({
  sessions: [
    {
      id: ids.done,
      chestId: 'basic-chest',
      origin: 'online',
      status: 'completed',
      plannedDurationSeconds: 1500,
      startedAt: '2026-01-02T10:00:00.000Z',
      endedAt: '2026-01-02T10:30:00.000Z',
    },
    {
      id: ids.cancelled,
      chestId: 'gold-chest',
      origin: 'online',
      status: 'cancelled',
      plannedDurationSeconds: 1500,
      startedAt: '2026-01-01T10:00:00.000Z',
      endedAt: '2026-01-01T10:10:00.000Z',
    },
  ],
  sessionPauses: [{sessionId: ids.done, pausedAt: '2026-01-02T10:05:00.000Z'}],
  items: [
    {
      id: copyId,
      itemId: 'red-gem',
      sessionId: ids.done,
      acquisitionSource: 'session_reward',
      isVerified: true,
      receivedAt: '2026-01-02T10:30:00.000Z',
    },
  ],
});

const days = () =>
  within(screen.getByRole('list', {name: 'Timeline'}))
    .getAllByRole('heading', {level: 3})
    .map(heading => heading.textContent);

describe('TimelineView', () => {
  it('groups sessions under day pills, newest first', () => {
    renderPage(<TimelineView />, {snapshot});
    expect(days()).toEqual(['Today', 'Yesterday']);
    expect(screen.getByText('Opened a 25-minute Basic chest')).toBeTruthy();
    expect(
      screen.getByText('Stopped a 25-minute Gold chest after 10 min'),
    ).toBeTruthy();
  });

  it('shows a completed session card with its time, pauses and reward', () => {
    renderPage(<TimelineView />, {snapshot});
    const entry = screen
      .getByText('Opened a 25-minute Basic chest')
      .closest('li');
    if (!entry) throw new Error('missing entry');
    expect(within(entry).getByText('1 pause')).toBeTruthy();
    expect(within(entry).getByRole('img', {name: 'Basic chest'})).toBeTruthy();
    expect(within(entry).getByText('Red gem')).toBeTruthy();
    expect(within(entry).getByText('rare')).toBeTruthy();
    const times = Array.from(entry.querySelectorAll('time')).map(time =>
      time.getAttribute('datetime'),
    );
    expect(times).toContain('2026-01-02T10:00:00.000Z');
    expect(times).toContain('2026-01-02T10:30:00.000Z');
  });

  it('shows how far a cancelled session got', () => {
    renderPage(<TimelineView />, {snapshot});
    expect(screen.getByText('10 of 25 min focused')).toBeTruthy();
  });

  it('keeps a session stopped within a minute to a single line', () => {
    renderPage(<TimelineView />, {
      snapshot: snapshotFixture({
        sessions: [
          {
            id: ids.cancelled,
            chestId: 'basic-chest',
            origin: 'online',
            status: 'cancelled',
            plannedDurationSeconds: 900,
            startedAt: '2026-01-02T10:00:00.000Z',
            endedAt: '2026-01-02T10:00:20.000Z',
          },
        ],
      }),
    });
    expect(
      screen.getByText('Stopped a 15-minute Basic chest within a minute'),
    ).toBeTruthy();
    expect(screen.queryByText(/min focused/)).toBeNull();
  });

  it('opens the reward in the item popup and returns focus to it', () => {
    renderPage(<TimelineView />, {snapshot});
    const reward = screen.getByRole('button', {name: 'Red gem, see details'});
    fireEvent.click(reward);
    const dialog = screen.getByRole('dialog', {name: 'Red gem'});
    expect(within(dialog).getByText('Focus reward')).toBeTruthy();
    fireEvent.click(within(dialog).getByRole('button', {name: 'Close'}));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(reward);
  });

  it('shows the running timer and queued work waiting to sync', () => {
    renderPage(<TimelineView />, {
      localSession: {
        sessionId: ids.local,
        chestId: 'basic-chest',
        plannedDurationSeconds: 1800,
        startedAt: '2026-01-02T17:50:00.000Z',
        pauses: [],
      },
      pending: [
        {
          type: 'offline_session_claim',
          operationId: '33333333-3333-4333-8333-333333333333',
          sessionId: ids.claim,
          chestId: 'basic-chest',
          plannedDurationSeconds: 900,
          startedAt: '2026-01-02T12:00:00.000Z',
          endedAt: '2026-01-02T12:15:00.000Z',
          itemInstanceId: 'a0000000-0000-4000-8000-000000000003',
          itemId: 'rusty-key',
        },
      ],
    });
    expect(
      screen.getByText('Focusing on a 30-minute Basic chest'),
    ).toBeTruthy();
    expect(
      screen.getByText('Opened a 15-minute Basic chest offline'),
    ).toBeTruthy();
    expect(screen.getByText('Pending sync')).toBeTruthy();
    expect(
      screen.getByRole('button', {name: 'Rusty key, see details'}),
    ).toBeTruthy();
  });

  it('invites the user to focus when there is nothing yet', () => {
    renderPage(<TimelineView />);
    expect(screen.queryByRole('list', {name: 'Timeline'})).toBeNull();
    expect(
      screen.getByText('Your timeline starts with your first focus session.'),
    ).toBeTruthy();
    expect(
      screen.getByRole('link', {name: 'Start focusing'}).getAttribute('href'),
    ).toBe('/');
  });
});
