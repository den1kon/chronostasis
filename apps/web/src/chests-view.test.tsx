// @vitest-environment jsdom
import {cleanup, fireEvent, screen, within} from '@testing-library/react';
import {afterEach, describe, expect, it} from 'vitest';
import {ChestsView} from './chests-view';
import {flush, renderPage, snapshotFixture} from './ui-test-fixtures';

afterEach(cleanup);

const unlockedBasic = {
  chestId: 'basic-chest',
  unlockedAt: '2026-01-01T00:00:00.000Z',
};

function card(name: string) {
  return screen.getByRole('article', {name});
}

describe('ChestsView', () => {
  it('shows a card per chest with price and state', () => {
    renderPage(<ChestsView />, {
      snapshot: snapshotFixture({userChests: [unlockedBasic]}),
    });
    const basic = card('Basic chest');
    expect(within(basic).getByText('A plain wooden chest.')).toBeTruthy();
    expect(within(basic).getByText('Free')).toBeTruthy();
    expect(within(basic).getByText('Unlocked')).toBeTruthy();
    expect(within(basic).queryByRole('button')).toBeNull();
    const gold = card('Gold chest');
    expect(within(gold).getByText('10 coins')).toBeTruthy();
    expect(within(gold).getByText('Locked')).toBeTruthy();
  });

  it('disables buying while coins are short and buys when affordable', async () => {
    const poor = renderPage(<ChestsView />);
    expect(
      within(card('Gold chest'))
        .getByRole('button', {name: 'Buy Gold chest'})
        .hasAttribute('disabled'),
    ).toBe(true);
    poor.unmount();

    const rich = renderPage(<ChestsView />, {
      snapshot: snapshotFixture({
        user: {id: '5e15220e-96eb-4123-8cd1-3fc37b06446a', coins: 10},
      }),
    });
    fireEvent.click(
      within(card('Gold chest')).getByRole('button', {name: 'Buy Gold chest'}),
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
    const basic = card('Basic chest');
    expect(within(basic).getByText('Purchase pending')).toBeTruthy();
    expect(within(basic).queryByRole('button')).toBeNull();
  });

  it('shows per-tier drop shares and the rarity brackets', () => {
    renderPage(<ChestsView />);
    const table = within(card('Basic chest')).getByRole('table');
    const rows = within(table)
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
    expect(screen.getByText(/Rarity is rolled first/)).toBeTruthy();
    expect(screen.getByText(/Mythic 0\.5%/)).toBeTruthy();
  });

  it('reports a failed purchase', async () => {
    const view = renderPage(<ChestsView />, {
      snapshot: snapshotFixture({
        user: {id: '5e15220e-96eb-4123-8cd1-3fc37b06446a', coins: 10},
      }),
    });
    view.engine.submitOperation.mockRejectedValueOnce(new Error('Disk full'));
    fireEvent.click(
      within(card('Gold chest')).getByRole('button', {name: 'Buy Gold chest'}),
    );
    await flush();
    expect((await screen.findByRole('alert')).textContent).toBe('Disk full');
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
