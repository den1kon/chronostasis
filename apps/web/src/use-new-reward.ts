import {useState} from 'react';
import type {ProjectedItem} from './sync-model';

// Returns the latest reward only if it came from a claim made on this page
// (`claimedSessionIds`) and has not been dismissed, plus a dismiss callback.
// Rewards already cached when the page opens, or synced in from another
// device, never pop up, and each reward pops up once.
export function useNewReward(
  lastReward: ProjectedItem | undefined,
  claimedSessionIds: ReadonlySet<string>,
): [ProjectedItem | null, () => void] {
  const [seenId, setSeenId] = useState(() => lastReward?.id ?? null);
  const fresh =
    lastReward &&
    lastReward.id !== seenId &&
    lastReward.sessionId !== null &&
    claimedSessionIds.has(lastReward.sessionId)
      ? lastReward
      : null;
  return [
    fresh,
    () => {
      setSeenId(lastReward?.id ?? null);
    },
  ];
}
