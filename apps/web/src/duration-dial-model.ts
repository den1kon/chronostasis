export const MIN_MINUTES = 15;
export const MAX_MINUTES = 180;
export const STEP_MINUTES = 5;
const PAGE_MINUTES = 30;
export const MYTHIC_MINUTES = 60;
const RANGE = MAX_MINUTES - MIN_MINUTES;

function clamp(minutes: number) {
  return Math.min(MAX_MINUTES, Math.max(MIN_MINUTES, minutes));
}

// Degrees clockwise from 12 o'clock: 15 minutes is the top, 180 a full turn.
export function minutesToAngle(minutes: number): number {
  return ((minutes - MIN_MINUTES) / RANGE) * 360;
}

// Converts a pointer angle to a 5-minute value. While dragging, pass the
// current value as `previous`: a jump of more than half the range means the
// pointer crossed the top seam, so the value stays at the nearer end instead
// of wrapping. Omit `previous` for a direct click anywhere on the ring.
export function angleToMinutes(angle: number, previous?: number): number {
  const normalised = ((angle % 360) + 360) % 360;
  const raw = MIN_MINUTES + (normalised / 360) * RANGE;
  const minutes = clamp(Math.round(raw / STEP_MINUTES) * STEP_MINUTES);
  if (previous !== undefined && Math.abs(minutes - previous) > RANGE / 2)
    return previous >= MIN_MINUTES + RANGE / 2 ? MAX_MINUTES : MIN_MINUTES;
  return minutes;
}

// Slider keyboard steps from the WAI-ARIA slider pattern; null for other keys.
export function stepMinutes(minutes: number, key: string): number | null {
  switch (key) {
    case 'ArrowRight':
    case 'ArrowUp':
      return clamp(minutes + STEP_MINUTES);
    case 'ArrowLeft':
    case 'ArrowDown':
      return clamp(minutes - STEP_MINUTES);
    case 'PageUp':
      return clamp(minutes + PAGE_MINUTES);
    case 'PageDown':
      return clamp(minutes - PAGE_MINUTES);
    case 'Home':
      return MIN_MINUTES;
    case 'End':
      return MAX_MINUTES;
    default:
      return null;
  }
}
