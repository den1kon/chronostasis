// @vitest-environment jsdom
import {cleanup, render, screen} from '@testing-library/react';
import {afterEach, describe, expect, it} from 'vitest';
import {Sprite} from './sprite';

afterEach(cleanup);

describe('Sprite', () => {
  it('crops the requested cell at the given scale', () => {
    render(<Sprite sheet="items" x={2} y={7} label="Blue gem" scale={4} />);
    const img = screen.getByRole('img', {name: 'Blue gem'});
    expect(img.style.width).toBe('64px');
    expect(img.style.height).toBe('64px');
    expect(img.style.backgroundSize).toBe('512px 512px');
    expect(img.style.backgroundPosition).toBe('-128px -448px');
    expect(img.style.backgroundImage).toContain('items');
  });

  it('uses the chest sheet dimensions', () => {
    render(<Sprite sheet="chests" x={0} y={0} label="Basic chest" scale={6} />);
    expect(
      screen.getByRole('img', {name: 'Basic chest'}).style.backgroundSize,
    ).toBe('768px 576px');
  });

  it('defaults to a scale of 4', () => {
    render(<Sprite sheet="chests" x={1} y={0} label="Iron chest" />);
    expect(screen.getByRole('img', {name: 'Iron chest'}).style.width).toBe(
      '64px',
    );
  });

  it('renders an empty labelled frame for a cell outside the sheet', () => {
    render(<Sprite sheet="chests" x={8} y={0} label="Missing" />);
    const img = screen.getByRole('img', {name: 'Missing'});
    expect(img.style.backgroundImage).toBe('');
    expect(img.style.width).toBe('64px');
  });
});
