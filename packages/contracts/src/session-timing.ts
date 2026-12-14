// Every pause has the same fixed length; it is not stored per pause.
export const PAUSE_DURATION_SECONDS = 300;

export type SessionPause = {pausedAt: string};

// A session finishes after its planned duration plus one full pause length per
// pause. Client and server both use this rule, so a paused session's reward
// becomes ready at the same moment on both sides.
export function sessionDeadlineMs(
  session: {startedAt: string; plannedDurationSeconds: number},
  pauses: readonly SessionPause[],
): number {
  return (
    Date.parse(session.startedAt) +
    (session.plannedDurationSeconds + pauses.length * PAUSE_DURATION_SECONDS) *
      1000
  );
}

// End of the pause running at `nowMs`, or null when the session is not paused.
export function activePauseEndMs(
  pauses: readonly SessionPause[],
  nowMs: number,
): number | null {
  let latest = Number.NEGATIVE_INFINITY;
  for (const {pausedAt} of pauses)
    latest = Math.max(latest, Date.parse(pausedAt));
  const end = latest + PAUSE_DURATION_SECONDS * 1000;
  return end > nowMs ? end : null;
}

// Time left to focus. During a pause the clock is measured from the pause's
// end, so the countdown stays frozen until the pause is over.
export function remainingMs(
  deadlineMs: number,
  nowMs: number,
  pauseEndMs: number | null,
): number {
  return Math.max(0, deadlineMs - Math.max(nowMs, pauseEndMs ?? nowMs));
}
