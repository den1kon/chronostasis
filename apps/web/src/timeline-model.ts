import {
  PAUSE_DURATION_SECONDS,
  type ItemRarity,
  type SyncOperation,
  type UserSnapshot,
} from '@chronostasis/contracts';
import type {ProjectedItem} from './sync-model';
import type {OfflineSession} from './sync-store';

type Catalogue = UserSnapshot['catalogue'];

export type TimelineInput = {
  catalogue: Catalogue;
  sessions: readonly UserSnapshot['sessions'][number][];
  sessionPauses: readonly UserSnapshot['sessionPauses'][number][];
  // Projected items, so a queued offline claim already has its reward.
  items: readonly ProjectedItem[];
  pending: readonly SyncOperation[];
  localSession: OfflineSession | null;
};

export type TimelineReward = {
  copyId: string;
  itemId: string;
  name: string;
  rarity: ItemRarity | null;
  sprite: {x: number; y: number} | null;
};

export type TimelineEntry = {
  key: string;
  kind: 'completed' | 'cancelled' | 'running';
  origin: 'online' | 'offline';
  // Queued locally and not yet confirmed by the server.
  pendingSync: boolean;
  chestName: string;
  chestSprite: {x: number; y: number} | null;
  plannedSeconds: number;
  // Null only for an online start still queued: the server sets the time.
  startedAt: string | null;
  endedAt: string | null;
  pauses: number;
  // Focused time before a cancel, not counting pauses; null otherwise.
  focusedSeconds: number | null;
  reward: TimelineReward | null;
};

export type TimelineDay = {
  key: string;
  label: string;
  entries: TimelineEntry[];
};

const PAUSE_MS = PAUSE_DURATION_SECONDS * 1000;

// Calendar day of `ms` in `timeZone` as YYYY-MM-DD, used to group entries.
function dayKey(ms: number, timeZone?: string) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(ms);
}

// "Today", "Yesterday", or a short date; the year only when it differs.
function dayLabel(ms: number, nowMs: number, timeZone?: string) {
  const key = dayKey(ms, timeZone);
  if (key === dayKey(nowMs, timeZone)) return 'Today';
  if (key === dayKey(nowMs - 86_400_000, timeZone)) return 'Yesterday';
  const sameYear = key.slice(0, 4) === dayKey(nowMs, timeZone).slice(0, 4);
  return new Intl.DateTimeFormat('en-GB', {
    timeZone,
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    ...(sameYear ? {} : {year: 'numeric'}),
  })
    .format(ms)
    .replace(/^(\w+) /, '$1, ');
}

// Active time between start and end, minus the part of each pause inside it.
function focusedSeconds(start: string, end: string, pauses: readonly string[]) {
  const startMs = Date.parse(start);
  const endMs = Date.parse(end);
  let paused = 0;
  for (const pausedAt of pauses) {
    const from = Math.max(startMs, Date.parse(pausedAt));
    paused += Math.max(0, Math.min(endMs, from + PAUSE_MS) - from);
  }
  return Math.max(0, Math.round((endMs - startMs - paused) / 1000));
}

// Builds the Timeline: every known session (canonical, the local timer and
// queued work), grouped by local day, newest day and newest session first.
// Rewards are matched to sessions through the items' session links.
export function timelineDays(
  input: TimelineInput,
  nowMs: number,
  timeZone?: string,
): TimelineDay[] {
  const {catalogue, sessions, sessionPauses, items, pending, localSession} =
    input;
  const chest = (chestId: string) => {
    const found = catalogue.chests.find(entry => entry.id === chestId);
    return {
      chestName: found?.name ?? chestId,
      chestSprite: found ? {x: found.spriteX, y: found.spriteY} : null,
    };
  };
  const reward = (sessionId: string): TimelineReward | null => {
    const copy = items.find(entry => entry.sessionId === sessionId);
    if (!copy) return null;
    const info = catalogue.items.find(entry => entry.id === copy.itemId);
    return {
      copyId: copy.id,
      itemId: copy.itemId,
      name: info?.name ?? 'Unknown item',
      rarity: info?.rarity ?? null,
      sprite: info ? {x: info.spriteX, y: info.spriteY} : null,
    };
  };
  const queued = (sessionId: string, type: SyncOperation['type']) =>
    pending.filter(
      op => op.type === type && 'sessionId' in op && op.sessionId === sessionId,
    );

  const entries: TimelineEntry[] = sessions.map(session => {
    const pauses = sessionPauses
      .filter(pause => pause.sessionId === session.id)
      .map(pause => pause.pausedAt);
    const cancelled = session.status === 'cancelled' && session.endedAt;
    return {
      key: session.id,
      kind: session.status,
      origin: session.origin,
      pendingSync:
        session.status === 'running' &&
        (queued(session.id, 'claim_reward').length > 0 ||
          queued(session.id, 'cancel_session').length > 0),
      ...chest(session.chestId),
      plannedSeconds: session.plannedDurationSeconds,
      startedAt: session.startedAt,
      endedAt: session.endedAt,
      pauses: pauses.length + queued(session.id, 'pause_session').length,
      focusedSeconds: cancelled
        ? focusedSeconds(session.startedAt, cancelled, pauses)
        : null,
      reward: session.status === 'completed' ? reward(session.id) : null,
    };
  });
  const known = new Set(entries.map(entry => entry.key));
  if (localSession && !known.has(localSession.sessionId))
    entries.push({
      key: localSession.sessionId,
      kind: 'running',
      origin: 'offline',
      pendingSync: false,
      ...chest(localSession.chestId),
      plannedSeconds: localSession.plannedDurationSeconds,
      startedAt: localSession.startedAt,
      endedAt: null,
      pauses: localSession.pauses.length,
      focusedSeconds: null,
      reward: null,
    });
  for (const op of pending) {
    if (op.type === 'start_session' && !known.has(op.sessionId))
      entries.push({
        key: op.sessionId,
        kind: 'running',
        origin: 'online',
        pendingSync: true,
        ...chest(op.chestId),
        plannedSeconds: op.plannedDurationSeconds,
        startedAt: null,
        endedAt: null,
        pauses: queued(op.sessionId, 'pause_session').length,
        focusedSeconds: null,
        reward: null,
      });
    if (op.type === 'offline_session_claim' && !known.has(op.sessionId))
      entries.push({
        key: op.sessionId,
        kind: 'completed',
        origin: 'offline',
        pendingSync: true,
        ...chest(op.chestId),
        plannedSeconds: op.plannedDurationSeconds,
        startedAt: op.startedAt,
        endedAt: op.endedAt,
        pauses: 0,
        focusedSeconds: null,
        reward: reward(op.sessionId),
      });
  }

  // A queued start has no time yet; it is the newest work, so it counts as now.
  const time = (entry: TimelineEntry) =>
    entry.startedAt === null ? nowMs : Date.parse(entry.startedAt);
  entries.sort((a, b) => time(b) - time(a));
  const days: TimelineDay[] = [];
  for (const entry of entries) {
    const key = dayKey(time(entry), timeZone);
    let day = days.at(-1);
    if (day?.key !== key) {
      day = {key, label: dayLabel(time(entry), nowMs, timeZone), entries: []};
      days.push(day);
    }
    day.entries.push(entry);
  }
  return days;
}
