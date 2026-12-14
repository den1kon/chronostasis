// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react';
import {afterEach, describe, expect, it, vi} from 'vitest';
import {ChestPicker, type ChestStatus} from './chest-picker';

afterEach(cleanup);

function clickOutside(dialog: HTMLElement) {
  dialog.getBoundingClientRect = () =>
    ({left: 100, top: 100, right: 300, bottom: 300}) as DOMRect;
  fireEvent.pointerDown(dialog, {clientX: 20, clientY: 20});
  fireEvent.click(dialog, {clientX: 20, clientY: 20});
}

const chests = [
  {
    id: 'basic-chest',
    name: 'Basic chest',
    description: null,
    price: 0,
    spriteX: 0,
    spriteY: 0,
  },
  {
    id: 'gold-chest',
    name: 'Gold chest',
    description: null,
    price: 50,
    spriteX: 3,
    spriteY: 0,
  },
];
const items = [
  {
    id: 'rusty-key',
    name: 'Rusty key',
    description: null,
    rarity: 'common' as const,
    stats: {},
    spriteX: 4,
    spriteY: 4,
  },
  {
    id: 'blue-gem',
    name: 'Blue gem',
    description: null,
    rarity: 'epic' as const,
    stats: {},
    spriteX: 2,
    spriteY: 7,
  },
];
const chestItems = [
  {chestId: 'basic-chest', itemId: 'rusty-key', weight: 1},
  {chestId: 'basic-chest', itemId: 'blue-gem', weight: 1},
];

function renderPicker(
  overrides: {
    onSelect?: (id: string) => void;
    onClose?: () => void;
    statusOf?: (id: string) => ChestStatus;
  } = {},
) {
  render(
    <ChestPicker
      open
      chests={chests}
      items={items}
      chestItems={chestItems}
      selectedId="basic-chest"
      statusOf={
        overrides.statusOf ??
        (id =>
          id === 'basic-chest' ? 'unlocked' : {price: 50, affordable: true})
      }
      onSelect={overrides.onSelect ?? (() => {})}
      onClose={overrides.onClose ?? (() => {})}
    />,
  );
  return screen.getByRole('dialog', {name: 'Choose a chest'});
}

describe('ChestPicker', () => {
  it('shows each chest with its status and drops', () => {
    const dialog = renderPicker();
    const basic = within(dialog).getByRole('button', {name: /Basic chest/});
    expect(within(basic).getByText('Unlocked')).toBeTruthy();
    expect(
      within(basic).getByRole('img', {name: 'Rusty key (common)'}),
    ).toBeTruthy();
    expect(
      within(basic).getByRole('img', {name: 'Blue gem (epic)'}),
    ).toBeTruthy();
    const gold = within(dialog).getByRole('button', {name: /Gold chest/});
    expect(within(gold).getByText('50 coins')).toBeTruthy();
    expect(within(gold).getByText('No drops yet')).toBeTruthy();
  });

  it('marks the selected chest', () => {
    const dialog = renderPicker();
    expect(
      within(dialog)
        .getByRole('button', {name: /Basic chest/})
        .getAttribute('aria-pressed'),
    ).toBe('true');
    expect(
      within(dialog)
        .getByRole('button', {name: /Gold chest/})
        .getAttribute('aria-pressed'),
    ).toBe('false');
  });

  it('selects a chest and closes', () => {
    const onSelect = vi.fn();
    const onClose = vi.fn();
    const dialog = renderPicker({onSelect, onClose});
    fireEvent.click(within(dialog).getByRole('button', {name: /Gold chest/}));
    expect(onSelect).toHaveBeenCalledWith('gold-chest');
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('closes with Escape without selecting', () => {
    const onSelect = vi.fn();
    const onClose = vi.fn();
    const dialog = renderPicker({onSelect, onClose});
    fireEvent(dialog, new Event('cancel', {cancelable: true}));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onSelect).not.toHaveBeenCalled();
  });

  it('dims chests the user cannot afford and shows pending purchases', () => {
    const dialog = renderPicker({
      statusOf: id =>
        id === 'basic-chest' ? 'pending' : {price: 50, affordable: false},
    });
    const gold = within(dialog).getByRole('button', {name: /Gold chest/});
    expect(gold.className).toContain('opacity-60');
    expect(within(gold).getByText('Not enough coins')).toBeTruthy();
    const basic = within(dialog).getByRole('button', {name: /Basic chest/});
    expect(within(basic).getByText('Purchase pending')).toBeTruthy();
  });

  it('closes without selecting when clicking outside', () => {
    const onSelect = vi.fn();
    const onClose = vi.fn();
    clickOutside(renderPicker({onSelect, onClose}));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onSelect).not.toHaveBeenCalled();
  });

  it('renders nothing while closed', () => {
    render(
      <ChestPicker
        open={false}
        chests={chests}
        items={items}
        chestItems={chestItems}
        selectedId="basic-chest"
        statusOf={() => 'unlocked'}
        onSelect={() => {}}
        onClose={() => {}}
      />,
    );
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
