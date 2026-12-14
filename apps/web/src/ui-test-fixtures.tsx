import {act, render, type RenderResult} from '@testing-library/react';
import type {ReactNode} from 'react';
import {MemoryRouter} from 'react-router';
import {vi, type Mock} from 'vitest';
import {SyncContext, type AccountSync} from './sync-context';
import type {SyncEngine, SyncState} from './sync-engine';
import {projectSnapshot} from './sync-model';

// Shared fixtures for the page-level tests: a small catalogue, a fake engine and a
// renderer that mounts a page inside the same context the real account gate provides.

export type Snapshot = NonNullable<SyncState['snapshot']>;

const entity = {description: '', spriteX: 0, spriteY: 0};

export const snapshotFixture = (patch: Partial<Snapshot> = {}): Snapshot => ({
  revision: 3,
  catalogueVersion: 'catalogue-version-abcdef123456',
  user: {id: '5e15220e-96eb-4123-8cd1-3fc37b06446a', coins: 0},
  catalogue: {
    chests: [
      {
        id: 'basic-chest',
        name: 'Basic chest',
        price: 0,
        ...entity,
        description: 'A plain wooden chest.',
      },
      {id: 'gold-chest', name: 'Gold chest', price: 10, ...entity},
    ],
    items: [
      {
        id: 'creation-token',
        name: 'Token of Creation',
        rarity: 'common',
        stats: {},
        ...entity,
        description: 'Granted when the account was created.',
      },
      {
        id: 'rusty-key',
        name: 'Rusty key',
        rarity: 'common',
        stats: {},
        ...entity,
      },
      {
        id: 'old-coin',
        name: 'Old coin',
        rarity: 'common',
        stats: {},
        ...entity,
      },
      {id: 'red-gem', name: 'Red gem', rarity: 'rare', stats: {}, ...entity},
      {id: 'sun-orb', name: 'Sun orb', rarity: 'mythic', stats: {}, ...entity},
    ],
    chestItems: [
      {chestId: 'basic-chest', itemId: 'rusty-key', weight: 3},
      {chestId: 'basic-chest', itemId: 'old-coin', weight: 1},
      {chestId: 'basic-chest', itemId: 'red-gem', weight: 1},
      {chestId: 'gold-chest', itemId: 'sun-orb', weight: 1},
    ],
  },
  userChests: [],
  items: [],
  sessions: [],
  sessionPauses: [],
  ...patch,
});

type MockedMethod =
  | 'initialize'
  | 'dispose'
  | 'sync'
  | 'submitOperation'
  | 'startOfflineSession'
  | 'completeOfflineSession'
  | 'cancelOfflineSession'
  | 'pauseOfflineSession';
export type EngineFixture = SyncEngine & {
  [K in MockedMethod]: Mock<SyncEngine[K]>;
};

export function engineFixture(): EngineFixture {
  const engine = {
    getState: vi.fn(),
    subscribe: vi.fn(() => () => {}),
    initialize: vi.fn(async () => {}),
    dispose: vi.fn(),
    sync: vi.fn(async () => {}),
    submitOperation: vi.fn<SyncEngine['submitOperation']>(async () => {}),
    startOfflineSession: vi.fn<SyncEngine['startOfflineSession']>(
      async () => {},
    ),
    completeOfflineSession: vi.fn<SyncEngine['completeOfflineSession']>(
      async () => {},
    ),
    cancelOfflineSession: vi.fn<SyncEngine['cancelOfflineSession']>(
      async () => {},
    ),
    pauseOfflineSession: vi.fn<SyncEngine['pauseOfflineSession']>(
      async () => {},
    ),
  } satisfies SyncEngine;
  return engine;
}

export function renderPage(
  page: ReactNode,
  patch: Partial<SyncState> & {snapshot?: Snapshot} = {},
): RenderResult & {engine: EngineFixture} {
  const engine = engineFixture();
  const snapshot = patch.snapshot ?? snapshotFixture();
  const pending = patch.pending ?? [];
  const state: AccountSync['state'] = {
    online: true,
    syncing: false,
    initialized: true,
    unauthorized: false,
    error: null,
    outcomes: [],
    localSession: null,
    ...patch,
    pending,
    snapshot,
    view: projectSnapshot(snapshot, pending),
  };
  const result = render(
    <MemoryRouter>
      <SyncContext.Provider value={{engine, state}}>
        {page}
      </SyncContext.Provider>
    </MemoryRouter>,
  );
  return {engine, ...result};
}

export async function flush() {
  await act(() => Promise.resolve());
}
