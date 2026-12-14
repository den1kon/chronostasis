import {useState} from 'react';
import type {ProjectedItem} from './sync-model';

// Returns the latest reward only if it arrived after this component mounted
// and has not been dismissed, plus a dismiss callback. Rewards already in the
// inventory when the page opens never pop up, and each reward pops up once.
export function useNewReward(
  lastReward: ProjectedItem | undefined,
): [ProjectedItem | null, () => void] {
  const [seenId, setSeenId] = useState(() => lastReward?.id ?? null);
  const fresh = lastReward && lastReward.id !== seenId ? lastReward : null;
  return [
    fresh,
    () => {
      setSeenId(lastReward?.id ?? null);
    },
  ];
}
