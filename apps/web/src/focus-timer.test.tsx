// @vitest-environment jsdom
import {sessionDeadlineMs} from '@chronostasis/contracts';
import {act, cleanup, render, screen} from '@testing-library/react';
import type {ComponentProps} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {FocusTimer} from './focus-timer';

const NOW = Date.parse('2026-12-14T10:00:00.000Z');
const iso = (offsetSeconds: number) =>
  new Date(NOW + offsetSeconds * 1000).toISOString();

const session = {startedAt: iso(-90), plannedDurationSeconds: 900};

function props(
  overrides: Partial<ComponentProps<typeof FocusTimer>> = {},
): ComponentProps<typeof FocusTimer> {
  const pauses = overrides.pauses ?? [];
  return {
    deadline: sessionDeadlineMs(session, pauses),
    pauses,
    chest: {name: 'Basic chest', spriteX: 0, spriteY: 0},
    offline: false,
    busy: false,
    claimPending: false,
    pausePending: false,
    pauseDisabledReason: null,
    onClaim: () => {},
    onCancel: () => {},
    onPause: () => {},
    ...overrides,
  };
}

const button = (name: string) =>
  screen.getByRole<HTMLButtonElement>('button', {name});
const timerText = () => screen.getByRole('timer').textContent;

beforeEach(() => {
  vi.useFakeTimers({now: NOW});
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('FocusTimer pause', () => {
  it('freezes the countdown and shows the resume time while paused', () => {
    render(<FocusTimer {...props({pauses: [{pausedAt: iso(-30)}]})} />);
    expect(timerText()).toBe('14:00');
    expect(screen.getByText('Paused, resumes in 4:30')).toBeTruthy();
    expect(button('Paused').disabled).toBe(true);
    act(() => {
      vi.advanceTimersByTime(270_000);
    });
    expect(timerText()).toBe('14:00');
    expect(button('Pause').disabled).toBe(false);
    expect(screen.queryByText(/Paused, resumes in/)).toBeNull();
    act(() => {
      vi.advanceTimersByTime(1_000);
    });
    expect(timerText()).toBe('13:59');
  });

  it('restores the paused state from pause timestamps', () => {
    const {unmount} = render(
      <FocusTimer {...props({pauses: [{pausedAt: iso(-30)}]})} />,
    );
    unmount();
    render(<FocusTimer {...props({pauses: [{pausedAt: iso(-30)}]})} />);
    expect(timerText()).toBe('14:00');
    expect(screen.getByText('Paused, resumes in 4:30')).toBeTruthy();
  });

  it('counts down normally without pauses and calls onPause', () => {
    const onPause = vi.fn();
    render(<FocusTimer {...props({onPause})} />);
    expect(timerText()).toBe('13:30');
    button('Pause').click();
    expect(onPause).toHaveBeenCalledTimes(1);
  });

  it('shows Pausing… while a pause is queued', () => {
    render(<FocusTimer {...props({pausePending: true})} />);
    expect(button('Pausing…').disabled).toBe(true);
  });

  it('explains why pause is unavailable', () => {
    render(
      <FocusTimer
        {...props({
          pauseDisabledReason: 'Connect to pause an online session.',
        })}
      />,
    );
    expect(button('Pause').disabled).toBe(true);
    expect(
      screen.getByText('Connect to pause an online session.'),
    ).toBeTruthy();
  });

  it('keeps Cancel enabled while paused', () => {
    render(<FocusTimer {...props({pauses: [{pausedAt: iso(-30)}]})} />);
    expect(button('Cancel session').disabled).toBe(false);
  });

  it('disables Pause at zero', () => {
    render(<FocusTimer {...props({deadline: NOW - 1_000, pauses: []})} />);
    expect(timerText()).toBe('00:00');
    expect(button('Pause').disabled).toBe(true);
    expect(button('Claim reward').disabled).toBe(false);
  });
});
