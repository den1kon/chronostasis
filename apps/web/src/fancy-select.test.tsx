// @vitest-environment jsdom
import {cleanup, fireEvent, render, screen} from '@testing-library/react';
import {useState} from 'react';
import {afterEach, describe, expect, it} from 'vitest';
import {FancySelect} from './fancy-select';

afterEach(cleanup);

const options = [
  {value: 'newest', label: 'Newest', icon: '🕒'},
  {value: 'rarity', label: 'Rarity', icon: '💎'},
  {value: 'name', label: 'Name', icon: '🔤'},
] as const;
type Sort = (typeof options)[number]['value'];

function Harness() {
  const [value, setValue] = useState<Sort>('newest');
  return (
    <>
      <FancySelect<Sort>
        label="Sort"
        value={value}
        options={options}
        onChange={setValue}
      />
      <p data-testid="value">{value}</p>
      <button type="button">Elsewhere</button>
    </>
  );
}

const combobox = () => screen.getByRole('combobox', {name: 'Sort'});
const value = () => screen.getByTestId('value').textContent;

describe('FancySelect', () => {
  it('shows the current option and opens a listbox on click', () => {
    render(<Harness />);
    expect(combobox().textContent).toContain('Newest');
    expect(combobox().getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByRole('listbox')).toBeNull();
    fireEvent.click(combobox());
    expect(combobox().getAttribute('aria-expanded')).toBe('true');
    expect(
      screen
        .getByRole('option', {name: 'Newest'})
        .getAttribute('aria-selected'),
    ).toBe('true');
  });

  it('selects an option by click and closes', () => {
    render(<Harness />);
    fireEvent.click(combobox());
    fireEvent.click(screen.getByRole('option', {name: 'Name'}));
    expect(value()).toBe('name');
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(document.activeElement).toBe(combobox());
  });

  it('works with the keyboard', () => {
    render(<Harness />);
    const box = combobox();
    fireEvent.keyDown(box, {key: 'ArrowDown'});
    expect(screen.getByRole('listbox')).toBeTruthy();
    fireEvent.keyDown(box, {key: 'ArrowDown'});
    expect(box.getAttribute('aria-activedescendant')).toBe(
      screen.getByRole('option', {name: 'Rarity'}).id,
    );
    fireEvent.keyDown(box, {key: 'Enter'});
    expect(value()).toBe('rarity');
    expect(screen.queryByRole('listbox')).toBeNull();

    fireEvent.keyDown(box, {key: 'Enter'});
    fireEvent.keyDown(box, {key: 'End'});
    fireEvent.keyDown(box, {key: 'Escape'});
    expect(value()).toBe('rarity');
    expect(screen.queryByRole('listbox')).toBeNull();

    fireEvent.keyDown(box, {key: ' '});
    fireEvent.keyDown(box, {key: 'Home'});
    fireEvent.keyDown(box, {key: ' '});
    expect(value()).toBe('newest');
  });

  it('closes on a press outside without changing the value', () => {
    render(<Harness />);
    fireEvent.click(combobox());
    fireEvent.pointerDown(screen.getByRole('button', {name: 'Elsewhere'}));
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(value()).toBe('newest');
  });
});
