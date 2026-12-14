import {describe, expect, it} from 'vitest';
import {
  activePauseEndMs,
  PAUSE_DURATION_SECONDS,
  remainingMs,
  sessionDeadlineMs,
} from './index';

const start = {
  startedAt: '2026-12-14T10:00:00.000Z',
  plannedDurationSeconds: 900,
};
const t = (iso: string) => Date.parse(iso);
const at = (time: string) => t(`2026-12-14T${time}.000Z`);

describe('session timing', () => {
  it('uses five-minute pauses', () => {
    expect(PAUSE_DURATION_SECONDS).toBe(300);
  });

  it('has no extra time without pauses', () => {
    expect(sessionDeadlineMs(start, [])).toBe(at('10:15:00'));
  });

  it('adds five minutes per pause', () => {
    const pauses = [
      {pausedAt: '2026-12-14T10:01:00.000Z'},
      {pausedAt: '2026-12-14T10:10:00.000Z'},
    ];
    expect(sessionDeadlineMs(start, pauses)).toBe(at('10:25:00'));
  });

  it('reports the end of a pause in progress', () => {
    const pauses = [{pausedAt: '2026-12-14T10:01:00.000Z'}];
    expect(activePauseEndMs(pauses, at('10:03:00'))).toBe(at('10:06:00'));
    expect(activePauseEndMs(pauses, at('10:06:00'))).toBeNull();
    expect(activePauseEndMs([], at('10:03:00'))).toBeNull();
  });

  it('uses the latest pause regardless of order', () => {
    const pauses = [
      {pausedAt: '2026-12-14T10:08:00.000Z'},
      {pausedAt: '2026-12-14T10:01:00.000Z'},
    ];
    expect(activePauseEndMs(pauses, at('10:09:00'))).toBe(at('10:13:00'));
  });

  it('freezes the remaining time during a pause', () => {
    const pauses = [{pausedAt: '2026-12-14T10:01:00.000Z'}];
    const deadline = sessionDeadlineMs(start, pauses);
    for (const now of ['10:01:00', '10:04:00', '10:06:00'])
      expect(
        remainingMs(deadline, at(now), activePauseEndMs(pauses, at(now))),
      ).toBe(14 * 60_000);
    expect(remainingMs(deadline, at('10:07:00'), null)).toBe(13 * 60_000);
  });

  it('never reports negative time', () => {
    expect(remainingMs(at('10:15:00'), at('10:20:00'), null)).toBe(0);
  });
});
