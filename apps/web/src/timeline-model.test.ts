// @vitest-environment jsdom
import {describe, expect, it} from 'vitest';
import type {ProjectedItem} from './sync-model';
import {timelineDays, type TimelineInput} from './timeline-model';
import {snapshotFixture} from './ui-test-fixtures';

const zone = 'UTC';
const now = Date.parse('2026-12-15T18:00:00.000Z');
const ids = {
  done: '11111111-1111-4111-8111-111111111111',
  cancelled: '22222222-2222-4222-8222-222222222222',
  old: '33333333-3333-4333-8333-333333333333',
  running: '44444444-4444-4444-8444-444444444444',
  claim: '55555555-5555-4555-8555-555555555555',
  start: '66666666-6666-4666-8666-666666666666',
  local: '77777777-7777-4777-8777-777777777777',
};
const catalogue = snapshotFixture().catalogue;

const session = (
  id: string,
  patch: Partial<TimelineInput['sessions'][number]>,
): TimelineInput['sessions'][number] => ({
  id,
  chestId: 'basic-chest',
  origin: 'online',
  status: 'completed',
  plannedDurationSeconds: 1500,
  startedAt: '2026-12-15T10:00:00.000Z',
  endedAt: '2026-12-15T10:25:00.000Z',
  ...patch,
});

const item = (
  sessionId: string,
  itemId: string,
  patch: Partial<ProjectedItem> = {},
): ProjectedItem => ({
  id: `a0000000-0000-4000-8000-${sessionId.slice(-12)}`,
  itemId,
  sessionId,
  acquisitionSource: 'session_reward',
  isVerified: true,
  receivedAt: '2026-12-15T10:25:00.000Z',
  pending: false,
  ...patch,
});

function days(patch: Partial<TimelineInput>) {
  return timelineDays(
    {
      catalogue,
      sessions: [],
      sessionPauses: [],
      items: [],
      pending: [],
      localSession: null,
      ...patch,
    },
    now,
    zone,
  );
}

describe('timelineDays', () => {
  it('groups sessions by day, newest first, with friendly day labels', () => {
    const result = days({
      sessions: [
        session(ids.old, {
          startedAt: '2025-06-01T09:00:00.000Z',
          endedAt: '2025-06-01T09:25:00.000Z',
        }),
        session(ids.done, {}),
        session(ids.cancelled, {
          status: 'cancelled',
          startedAt: '2026-12-14T08:00:00.000Z',
          endedAt: '2026-12-14T08:10:00.000Z',
        }),
        session(ids.running, {
          status: 'running',
          startedAt: '2026-12-15T17:50:00.000Z',
          endedAt: null,
        }),
      ],
    });
    expect(result.map(day => [day.label, day.entries.map(e => e.key)])).toEqual(
      [
        ['Today', [ids.running, ids.done]],
        ['Yesterday', [ids.cancelled]],
        ['Sun, 1 Jun 2025', [ids.old]],
      ],
    );
  });

  it('labels other days of this year without the year', () => {
    const [day] = days({
      sessions: [
        session(ids.done, {
          startedAt: '2026-12-01T10:00:00.000Z',
          endedAt: '2026-12-01T10:25:00.000Z',
        }),
      ],
    });
    expect(day?.label).toBe('Tue, 1 Dec');
  });

  it('describes a completed session with its chest, pauses and reward', () => {
    const [day] = days({
      sessions: [session(ids.done, {origin: 'offline'})],
      sessionPauses: [
        {sessionId: ids.done, pausedAt: '2026-12-15T10:05:00.000Z'},
      ],
      items: [item(ids.done, 'red-gem')],
    });
    expect(day?.entries[0]).toMatchObject({
      kind: 'completed',
      origin: 'offline',
      chestName: 'Basic chest',
      plannedSeconds: 1500,
      pauses: 1,
      pendingSync: false,
      reward: {itemId: 'red-gem', name: 'Red gem', rarity: 'rare'},
    });
  });

  it('measures how long a cancelled session was focused, without pauses', () => {
    const [day] = days({
      sessions: [
        session(ids.cancelled, {
          status: 'cancelled',
          startedAt: '2026-12-15T10:00:00.000Z',
          endedAt: '2026-12-15T10:17:00.000Z',
        }),
      ],
      sessionPauses: [
        {sessionId: ids.cancelled, pausedAt: '2026-12-15T10:02:00.000Z'},
        // Started two minutes before the cancel, so only two minutes count.
        {sessionId: ids.cancelled, pausedAt: '2026-12-15T10:15:00.000Z'},
      ],
    });
    expect(day?.entries[0]).toMatchObject({
      kind: 'cancelled',
      focusedSeconds: 10 * 60,
      reward: null,
    });
  });

  it('shows the local timer as running and queued work as pending sync', () => {
    const result = days({
      localSession: {
        sessionId: ids.local,
        chestId: 'gold-chest',
        plannedDurationSeconds: 1800,
        startedAt: '2026-12-15T17:30:00.000Z',
        pauses: ['2026-12-15T17:35:00.000Z'],
      },
      pending: [
        {
          type: 'offline_session_claim',
          operationId: 'b0000000-0000-4000-8000-000000000001',
          sessionId: ids.claim,
          chestId: 'basic-chest',
          plannedDurationSeconds: 900,
          startedAt: '2026-12-15T12:00:00.000Z',
          endedAt: '2026-12-15T12:15:00.000Z',
          itemInstanceId: 'a0000000-0000-4000-8000-000000000009',
          itemId: 'rusty-key',
        },
        {
          type: 'start_session',
          operationId: 'b0000000-0000-4000-8000-000000000002',
          sessionId: ids.start,
          chestId: 'basic-chest',
          plannedDurationSeconds: 1500,
        },
      ],
      items: [
        item(ids.claim, 'rusty-key', {
          id: 'a0000000-0000-4000-8000-000000000009',
          acquisitionSource: 'offline_claim',
          isVerified: false,
          pending: true,
        }),
      ],
    });
    expect(result).toHaveLength(1);
    expect(
      result[0]?.entries.map(e => [e.key, e.kind, e.origin, e.pendingSync]),
    ).toEqual([
      [ids.start, 'running', 'online', true],
      [ids.local, 'running', 'offline', false],
      [ids.claim, 'completed', 'offline', true],
    ]);
    expect(result[0]?.entries[0]?.startedAt).toBeNull();
    expect(result[0]?.entries[1]?.pauses).toBe(1);
    expect(result[0]?.entries[2]?.reward?.name).toBe('Rusty key');
  });

  it('marks an online session with a queued claim or cancel as pending sync', () => {
    const [day] = days({
      sessions: [
        session(ids.running, {
          status: 'running',
          startedAt: '2026-12-15T17:00:00.000Z',
          endedAt: null,
        }),
      ],
      pending: [
        {
          type: 'claim_reward',
          operationId: 'b0000000-0000-4000-8000-000000000003',
          sessionId: ids.running,
        },
      ],
    });
    expect(day?.entries[0]).toMatchObject({kind: 'running', pendingSync: true});
  });

  it('does not repeat queued work the server already knows', () => {
    const result = days({
      sessions: [session(ids.claim, {})],
      pending: [
        {
          type: 'start_session',
          operationId: 'b0000000-0000-4000-8000-000000000002',
          sessionId: ids.claim,
          chestId: 'basic-chest',
          plannedDurationSeconds: 1500,
        },
      ],
    });
    expect(result.flatMap(day => day.entries)).toHaveLength(1);
  });

  it('returns no days without sessions', () => {
    expect(days({})).toEqual([]);
  });
});
