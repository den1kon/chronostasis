// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  renderHook,
  screen,
} from '@testing-library/react';
import {afterEach, describe, expect, it, vi} from 'vitest';
import {RewardDialog} from './reward-dialog';
import type {ProjectedItem} from './sync-model';
import {useNewReward} from './use-new-reward';

afterEach(cleanup);

function clickOutside(dialog: HTMLElement) {
  dialog.getBoundingClientRect = () =>
    ({left: 100, top: 100, right: 300, bottom: 300}) as DOMRect;
  fireEvent.pointerDown(dialog, {clientX: 20, clientY: 20});
  fireEvent.click(dialog, {clientX: 20, clientY: 20});
}

const reward = (id: string): ProjectedItem => ({
  id,
  itemId: 'blue-gem',
  sessionId: '11111111-1111-4111-8111-111111111111',
  acquisitionSource: 'session_reward',
  isVerified: true,
  receivedAt: '2026-12-14T10:00:00.000Z',
  pending: false,
});
const blueGem = {
  id: 'blue-gem',
  name: 'Blue gem',
  description: null,
  rarity: 'epic' as const,
  stats: {},
  spriteX: 2,
  spriteY: 7,
};

describe('RewardDialog', () => {
  it('shows the item sprite, name, rarity and badges', () => {
    render(
      <RewardDialog
        item={reward('a')}
        catalogueItem={blueGem}
        onClose={() => {}}
      />,
    );
    const dialog = screen.getByRole('dialog', {name: 'Blue gem'});
    expect(dialog.hasAttribute('open')).toBe(true);
    expect(screen.getByRole('img', {name: 'Blue gem'})).toBeTruthy();
    expect(screen.getByText('epic')).toBeTruthy();
    expect(screen.getByText('Verified')).toBeTruthy();
  });

  it('closes with Collect', () => {
    const onClose = vi.fn();
    render(
      <RewardDialog
        item={reward('a')}
        catalogueItem={blueGem}
        onClose={onClose}
      />,
    );
    fireEvent.click(screen.getByRole('button', {name: 'Collect'}));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('closes with Escape', () => {
    const onClose = vi.fn();
    render(
      <RewardDialog
        item={reward('a')}
        catalogueItem={blueGem}
        onClose={onClose}
      />,
    );
    fireEvent(
      screen.getByRole('dialog', {name: 'Blue gem'}),
      new Event('cancel', {cancelable: true}),
    );
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('closes when clicking outside', () => {
    const onClose = vi.fn();
    render(
      <RewardDialog
        item={reward('a')}
        catalogueItem={blueGem}
        onClose={onClose}
      />,
    );
    clickOutside(screen.getByRole('dialog', {name: 'Blue gem'}));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('renders nothing without a reward', () => {
    render(
      <RewardDialog item={null} catalogueItem={undefined} onClose={() => {}} />,
    );
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});

describe('useNewReward', () => {
  const claimedHere: ReadonlySet<string> = new Set([
    '11111111-1111-4111-8111-111111111111',
  ]);

  it('ignores a reward from a session this page did not claim', () => {
    const {result, rerender} = renderHook(
      ({last}: {last: ProjectedItem | undefined}) =>
        useNewReward(last, new Set<string>()),
      {initialProps: {last: reward('old')}},
    );
    rerender({last: reward('synced-from-phone')});
    expect(result.current[0]).toBeNull();
  });

  it('does not open for rewards that existed on load', () => {
    const {result, rerender} = renderHook(
      ({last}: {last: ProjectedItem | undefined}) =>
        useNewReward(last, claimedHere),
      {initialProps: {last: reward('old')}},
    );
    expect(result.current[0]).toBeNull();
    rerender({last: reward('new')});
    expect(result.current[0]?.id).toBe('new');
    result.current[1]();
    rerender({last: reward('new')});
    expect(result.current[0]).toBeNull();
  });

  it('opens for the first reward of a new account', () => {
    const {result, rerender} = renderHook(
      ({last}: {last: ProjectedItem | undefined}) =>
        useNewReward(last, claimedHere),
      {initialProps: {last: undefined as ProjectedItem | undefined}},
    );
    expect(result.current[0]).toBeNull();
    rerender({last: reward('first')});
    expect(result.current[0]?.id).toBe('first');
  });
});
