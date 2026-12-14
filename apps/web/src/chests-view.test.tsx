// @vitest-environment jsdom
import {cleanup, fireEvent, screen, within} from '@testing-library/react';
import {afterEach, describe, expect, it} from 'vitest';
import {ChestsView} from './chests-view';
import {flush, renderPage, snapshotFixture} from './ui-test-fixtures';

afterEach(cleanup);

function clickOutside(dialog: HTMLElement) {
  dialog.getBoundingClientRect = () =>
    ({left: 100, top: 100, right: 300, bottom: 300}) as DOMRect;
  fireEvent.pointerDown(dialog, {clientX: 20, clientY: 20});
  fireEvent.click(dialog, {clientX: 20, clientY: 20});
}

const unlockedBasic = {
  chestId: 'basic-chest',
  unlockedAt: '2026-01-01T00:00:00.000Z',
};
const richUser = {id: '5e15220e-96eb-4123-8cd1-3fc37b06446a', coins: 10};

function card(name: string) {
  return screen.getByRole('button', {name: new RegExp(`^${name},`)});
}

function openChest(name: string) {
  fireEvent.click(card(name));
  return screen.getByRole('dialog', {name});
}

describe('ChestsView', () => {
  it('shows a card per chest with its picture, price and status', () => {
    renderPage(<ChestsView />, {
      snapshot: snapshotFixture({userChests: [unlockedBasic]}),
    });
    const basic = card('Basic chest');
    expect(basic.getAttribute('aria-label')).toBe(
      'Basic chest, Free, Unlocked',
    );
    expect(within(basic).getByRole('img', {name: 'Basic chest'})).toBeTruthy();
    const gold = card('Gold chest');
    expect(gold.getAttribute('aria-label')).toBe(
      'Gold chest, 10 coins, Locked',
    );
    expect(within(gold).getByText('10 coins')).toBeTruthy();
    expect(
      within(gold).getByRole('img', {name: 'Gold chest'}).closest('.grayscale'),
    ).toBeTruthy();
    expect(
      within(basic)
        .getByRole('img', {name: 'Basic chest'})
        .closest('.grayscale'),
    ).toBeNull();
  });

  it('opens a chest to show its description and the items it can drop', () => {
    renderPage(<ChestsView />);
    const dialog = openChest('Basic chest');
    expect(dialog.hasAttribute('open')).toBe(true);
    expect(within(dialog).getByText('A plain wooden chest.')).toBeTruthy();
    const drops = within(dialog)
      .getByRole('list', {name: 'You can get'})
      .querySelectorAll('li');
    expect([...drops].map(drop => drop.textContent)).toEqual([
      'Red gemrare',
      'Rusty keycommon',
      'Old coincommon',
    ]);
    expect(
      within(dialog).getByRole('img', {name: 'Red gem (rare)'}),
    ).toBeTruthy();
  });

  it('keeps the drop rates in a closed accordion', () => {
    renderPage(<ChestsView />);
    const dialog = openChest('Basic chest');
    const rates = within(dialog).getByText('Drop rates').closest('details');
    if (!rates) throw new Error('missing drop rates');
    expect(rates.open).toBe(false);
    expect(within(rates).getByText(/Mythic 0\.5%/)).toBeTruthy();
    expect(within(rates).getByText(/at least one hour/)).toBeTruthy();
    const rows = within(within(rates).getByRole('table'))
      .getAllByRole('row')
      .slice(1)
      .map(row =>
        within(row)
          .getAllByRole('cell')
          .map(cell => cell.textContent),
      );
    expect(rows).toEqual([
      ['Red gem', 'rare', '100%'],
      ['Rusty key', 'common', '75%'],
      ['Old coin', 'common', '25%'],
    ]);
  });

  it('disables buying while coins are short and buys when affordable', async () => {
    const poor = renderPage(<ChestsView />);
    expect(
      within(openChest('Gold chest'))
        .getByRole('button', {name: 'Buy for 10 coins'})
        .hasAttribute('disabled'),
    ).toBe(true);
    expect(screen.getByText('Not enough coins')).toBeTruthy();
    poor.unmount();

    const rich = renderPage(<ChestsView />, {
      snapshot: snapshotFixture({user: richUser}),
    });
    fireEvent.click(
      within(openChest('Gold chest')).getByRole('button', {
        name: 'Buy for 10 coins',
      }),
    );
    await flush();
    expect(rich.engine.submitOperation).toHaveBeenCalledOnce();
    expect(rich.engine.submitOperation).toHaveBeenCalledWith(
      expect.objectContaining({type: 'buy_chest', chestId: 'gold-chest'}),
    );
  });

  it('marks a queued purchase as pending and hides its buy button', () => {
    renderPage(<ChestsView />, {
      pending: [
        {
          type: 'buy_chest',
          operationId: '33333333-3333-4333-8333-333333333333',
          chestId: 'basic-chest',
        },
      ],
    });
    expect(card('Basic chest').getAttribute('aria-label')).toBe(
      'Basic chest, Free, Purchase pending',
    );
    const dialog = openChest('Basic chest');
    expect(within(dialog).getByText('Purchase pending')).toBeTruthy();
    expect(within(dialog).queryByRole('button', {name: /Buy/})).toBeNull();
  });

  it('shows Unlocked in the popup for an owned chest', () => {
    renderPage(<ChestsView />, {
      snapshot: snapshotFixture({userChests: [unlockedBasic]}),
    });
    const dialog = openChest('Basic chest');
    expect(within(dialog).getByText('Unlocked')).toBeTruthy();
    expect(within(dialog).queryByRole('button', {name: /Buy/})).toBeNull();
  });

  it('reports a failed purchase inside the popup', async () => {
    const view = renderPage(<ChestsView />, {
      snapshot: snapshotFixture({user: richUser}),
    });
    view.engine.submitOperation.mockRejectedValueOnce(new Error('Disk full'));
    const dialog = openChest('Gold chest');
    fireEvent.click(
      within(dialog).getByRole('button', {name: 'Buy for 10 coins'}),
    );
    await flush();
    expect(within(dialog).getByRole('alert').textContent).toBe('Disk full');
  });

  it('says when a chest has no items', () => {
    const base = snapshotFixture();
    renderPage(<ChestsView />, {
      snapshot: snapshotFixture({
        catalogue: {
          ...base.catalogue,
          chestItems: base.catalogue.chestItems.filter(
            entry => entry.chestId !== 'gold-chest',
          ),
        },
      }),
    });
    const dialog = openChest('Gold chest');
    expect(within(dialog).getByText('This chest has no items.')).toBeTruthy();
    expect(within(dialog).queryByText('Drop rates')).toBeNull();
  });

  it('closes with Escape and returns focus to the card', () => {
    renderPage(<ChestsView />);
    const dialog = openChest('Gold chest');
    fireEvent(dialog, new Event('cancel', {cancelable: true}));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(card('Gold chest'));
  });

  it('closes when clicking outside and returns focus to the card', () => {
    renderPage(<ChestsView />);
    clickOutside(openChest('Gold chest'));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(card('Gold chest'));
  });

  it('closes with the close button', () => {
    renderPage(<ChestsView />);
    const dialog = openChest('Gold chest');
    fireEvent.click(within(dialog).getByRole('button', {name: 'Close'}));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('explains an empty catalogue', () => {
    renderPage(<ChestsView />, {
      snapshot: snapshotFixture({
        catalogue: {chests: [], items: [], chestItems: []},
      }),
    });
    expect(screen.getByText('No chests are available.')).toBeTruthy();
  });
});
