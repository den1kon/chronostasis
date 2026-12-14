// @vitest-environment jsdom
import {cleanup, fireEvent, render, screen} from '@testing-library/react';
import {afterEach, describe, expect, it, vi} from 'vitest';
import {DurationDial} from './duration-dial';
import {
  angleToMinutes,
  minutesToAngle,
  stepMinutes,
} from './duration-dial-model';

afterEach(cleanup);

describe('dial maths', () => {
  it('maps the range onto a full turn', () => {
    expect(minutesToAngle(15)).toBe(0);
    expect(minutesToAngle(180)).toBe(360);
    expect(minutesToAngle(97.5)).toBe(180);
  });

  it('rounds a dragged angle to the nearest 5 minutes', () => {
    expect(angleToMinutes(minutesToAngle(42), 40)).toBe(40);
    expect(angleToMinutes(minutesToAngle(43), 40)).toBe(45);
  });

  it('clamps instead of wrapping across the top', () => {
    expect(angleToMinutes(5, 180)).toBe(180);
    expect(angleToMinutes(355, 15)).toBe(15);
  });

  it.each([
    ['ArrowRight', 25, 30],
    ['ArrowUp', 25, 30],
    ['ArrowLeft', 25, 20],
    ['ArrowDown', 25, 20],
    ['PageUp', 25, 55],
    ['PageDown', 25, 15],
    ['Home', 90, 15],
    ['End', 90, 180],
    ['ArrowRight', 180, 180],
    ['ArrowLeft', 15, 15],
  ])('%s from %i gives %i', (key, from, to) => {
    expect(stepMinutes(from, key)).toBe(to);
  });

  it('ignores other keys', () => {
    expect(stepMinutes(25, 'a')).toBeNull();
  });
});

describe('DurationDial', () => {
  it('exposes an accessible slider', () => {
    const onChange = vi.fn();
    render(<DurationDial value={25} onChange={onChange} />);
    const slider = screen.getByRole('slider', {name: 'Duration'});
    expect(slider.getAttribute('aria-valuemin')).toBe('15');
    expect(slider.getAttribute('aria-valuemax')).toBe('180');
    expect(slider.getAttribute('aria-valuenow')).toBe('25');
    expect(slider.getAttribute('aria-valuetext')).toBe('25 minutes');
    fireEvent.keyDown(slider, {key: 'ArrowRight'});
    expect(onChange).toHaveBeenCalledWith(30);
  });

  it('links the description', () => {
    render(
      <DurationDial value={25} onChange={() => {}} describedBy="why-not" />,
    );
    expect(
      screen
        .getByRole('slider', {name: 'Duration'})
        .getAttribute('aria-describedby'),
    ).toBe('why-not');
  });

  it('marks the Mythic threshold', () => {
    render(<DurationDial value={25} onChange={() => {}} />);
    expect(screen.getByText('Mythic')).toBeTruthy();
  });

  it('shows the centre content and the minutes', () => {
    render(
      <DurationDial value={40} onChange={() => {}}>
        <span>Chest art</span>
      </DurationDial>,
    );
    expect(screen.getByText('Chest art')).toBeTruthy();
    expect(screen.getByText('40 min')).toBeTruthy();
  });

  it('sets the duration from a pointer on the ring', () => {
    const onChange = vi.fn();
    const {container} = render(<DurationDial value={25} onChange={onChange} />);
    const svg = container.querySelector('svg');
    if (!svg) throw new Error('missing dial');
    svg.setPointerCapture = () => {};
    svg.getBoundingClientRect = () =>
      ({left: 0, top: 0, width: 200, height: 200}) as DOMRect;
    // Right-hand side of the ring is a quarter turn: 15 + 165 / 4 ≈ 56 → 55.
    fireEvent.pointerDown(svg, {clientX: 200, clientY: 100, pointerId: 1});
    expect(onChange).toHaveBeenLastCalledWith(55);
  });

  it('ignores presses on the chest in the centre', () => {
    const onChange = vi.fn();
    const {container} = render(<DurationDial value={25} onChange={onChange} />);
    const svg = container.querySelector('svg');
    if (!svg) throw new Error('missing dial');
    svg.setPointerCapture = () => {};
    svg.getBoundingClientRect = () =>
      ({left: 0, top: 0, width: 200, height: 200}) as DOMRect;
    fireEvent.pointerDown(svg, {clientX: 110, clientY: 120, pointerId: 1});
    fireEvent.pointerMove(svg, {clientX: 150, clientY: 100, pointerId: 1});
    expect(onChange).not.toHaveBeenCalled();
  });
});
