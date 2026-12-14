import type {
  ItemRarity,
  OperationOutcome,
  SyncOperation,
  UserSnapshot,
} from '@chronostasis/contracts';
import type {ProjectedItem} from './sync-model';
import type {OfflineSession} from './sync-store';

// Pure display helpers. Components read these rows and stay presentational,
// so the logic is unit-testable without React or the DOM.

type Catalogue = UserSnapshot['catalogue'];

export const operationLabels: Record<SyncOperation['type'], string> = {
  buy_chest: 'Chest purchase',
  start_session: 'Session start',
  claim_reward: 'Reward claim',
  cancel_session: 'Session cancellation',
  offline_session_claim: 'Offline reward',
  pause_session: 'Session pause',
};

// Mirrors the rarity brackets in the shared reward selector (rolls out of 10,000).
export const rarityOdds: {rarity: ItemRarity; percent: number}[] = [
  {rarity: 'mythic', percent: 0.5},
  {rarity: 'legendary', percent: 1},
  {rarity: 'epic', percent: 5},
  {rarity: 'rare', percent: 20},
  {rarity: 'common', percent: 73.5},
];

const rarityRank = rarityOdds.map(({rarity}) => rarity);

export function shortId(id: string) {
  return id.slice(0, 8);
}

// Planned durations are whole multiples of five minutes.
export function formatDuration(seconds: number) {
  const minutes = Math.round(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${String(rest)} min`;
  return rest === 0
    ? `${String(hours)} h`
    : `${String(hours)} h ${String(rest)} min`;
}

// Locale and zone are parameters so tests are deterministic; the UI uses the browser defaults.
export function formatTimestamp(
  iso: string,
  locale?: string,
  timeZone?: string,
) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat(locale, {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone,
  }).format(date);
}

// Catalogue descriptions are arbitrary JSON; only plain text is displayed.
export function descriptionText(value: unknown) {
  return typeof value === 'string' ? value : '';
}

export function describeSource(source: ProjectedItem['acquisitionSource']) {
  switch (source) {
    case 'account_creation':
      return 'Account creation';
    case 'session_reward':
      return 'Focus reward';
    case 'offline_claim':
      return 'Offline claim';
  }
}

export function summarizeInventory(items: readonly ProjectedItem[]) {
  return {
    total: items.length,
    verified: items.filter(item => item.isVerified).length,
    unverified: items.filter(item => !item.isVerified).length,
    pending: items.filter(item => item.pending).length,
    distinct: new Set(items.map(item => item.itemId)).size,
  };
}

// Weights only compete inside the rarity tier that the selector rolled first,
// so each share is relative to that tier, never to the whole chest.
export function chestDropTable(catalogue: Catalogue, chestId: string) {
  const entries = catalogue.chestItems
    .filter(entry => entry.chestId === chestId)
    .flatMap(entry => {
      const item = catalogue.items.find(
        candidate => candidate.id === entry.itemId,
      );
      return item ? [{item, weight: entry.weight}] : [];
    });
  const tierWeight = new Map<ItemRarity, number>();
  for (const {item, weight} of entries)
    tierWeight.set(item.rarity, (tierWeight.get(item.rarity) ?? 0) + weight);
  return entries
    .map(({item, weight}) => ({
      itemId: item.id,
      name: item.name,
      rarity: item.rarity,
      sharePercent:
        Math.round((weight / (tierWeight.get(item.rarity) ?? weight)) * 1000) /
        10,
    }))
    .sort(
      (a, b) =>
        rarityRank.indexOf(a.rarity) - rarityRank.indexOf(b.rarity) ||
        b.sharePercent - a.sharePercent ||
        a.name.localeCompare(b.name),
    );
}

export type SessionRow = {
  key: string;
  chestName: string;
  origin: 'Online' | 'Offline';
  status: 'Running' | 'Completed' | 'Cancelled' | 'Pending sync';
  durationLabel: string;
  // Null for an online start still queued: the server records the start time.
  startedAt: string | null;
  endedAt: string | null;
};

const sessionStatusLabels = {
  running: 'Running',
  completed: 'Completed',
  cancelled: 'Cancelled',
} as const;

// Combines canonical sessions, the active local timer, and work still queued for
// upload (offline claims and online starts). Queued rows disappear once their
// session is canonical.
export function sessionRows({
  catalogue,
  sessions,
  pending,
  localSession,
}: {
  catalogue: Catalogue;
  sessions: readonly UserSnapshot['sessions'][number][];
  pending: readonly SyncOperation[];
  localSession: OfflineSession | null;
}): SessionRow[] {
  const chestName = (chestId: string) =>
    catalogue.chests.find(chest => chest.id === chestId)?.name ?? chestId;
  const rows: SessionRow[] = sessions.map(session => ({
    key: session.id,
    chestName: chestName(session.chestId),
    origin: session.origin === 'online' ? 'Online' : 'Offline',
    status: sessionStatusLabels[session.status],
    durationLabel: formatDuration(session.plannedDurationSeconds),
    startedAt: session.startedAt,
    endedAt: session.endedAt,
  }));
  const known = new Set(sessions.map(session => session.id));
  if (localSession)
    rows.push({
      key: localSession.sessionId,
      chestName: chestName(localSession.chestId),
      origin: 'Offline',
      status: 'Running',
      durationLabel: formatDuration(localSession.plannedDurationSeconds),
      startedAt: localSession.startedAt,
      endedAt: null,
    });
  for (const op of pending) {
    if (op.type === 'start_session' && !known.has(op.sessionId))
      rows.push({
        key: op.sessionId,
        chestName: chestName(op.chestId),
        origin: 'Online',
        status: 'Pending sync',
        durationLabel: formatDuration(op.plannedDurationSeconds),
        startedAt: null,
        endedAt: null,
      });
    if (op.type === 'offline_session_claim' && !known.has(op.sessionId))
      rows.push({
        key: op.sessionId,
        chestName: chestName(op.chestId),
        origin: 'Offline',
        status: 'Pending sync',
        durationLabel: formatDuration(op.plannedDurationSeconds),
        startedAt: op.startedAt,
        endedAt: op.endedAt,
      });
  }
  // Rows without a start time are the newest work, so they sort first.
  const time = (row: SessionRow) =>
    row.startedAt === null ? Infinity : Date.parse(row.startedAt);
  return rows.sort((a, b) => time(b) - time(a));
}

export type QueueRow = {
  position: number;
  operationId: string;
  label: string;
  detail: string;
};

function describeOperation(op: SyncOperation) {
  switch (op.type) {
    case 'buy_chest':
      return `Chest ${op.chestId}`;
    case 'start_session':
      return `Session ${shortId(op.sessionId)} · ${op.chestId} · ${formatDuration(op.plannedDurationSeconds)}`;
    case 'claim_reward':
    case 'cancel_session':
    case 'pause_session':
      return `Session ${shortId(op.sessionId)}`;
    case 'offline_session_claim':
      return `Session ${shortId(op.sessionId)} · item ${op.itemId}`;
  }
}

export function queueRows(pending: readonly SyncOperation[]): QueueRow[] {
  return pending.map((op, index) => ({
    position: index + 1,
    operationId: op.operationId,
    label: operationLabels[op.type],
    detail: describeOperation(op),
  }));
}

export type OutcomeRow = {
  operationId: string;
  label: string;
  status: string;
  code?: string;
  message?: string;
  retryable: boolean;
};

const outcomeStatusLabels: Record<OperationOutcome['status'], string> = {
  accepted: 'Accepted',
  accepted_unverified: 'Accepted (unverified)',
  already_processed: 'Already processed',
  rejected: 'Rejected',
};

export function outcomeRows(
  outcomes: readonly OperationOutcome[],
): OutcomeRow[] {
  return outcomes.map(outcome => ({
    operationId: outcome.operationId,
    label: operationLabels[outcome.type],
    status: outcomeStatusLabels[outcome.status],
    ...(outcome.code === undefined ? {} : {code: outcome.code}),
    ...(outcome.message === undefined ? {} : {message: outcome.message}),
    retryable: outcome.retryable,
  }));
}
