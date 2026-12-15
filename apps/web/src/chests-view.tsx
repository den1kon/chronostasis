import {useState} from 'react';
import {
  ChestDetailsDialog,
  type StoreChestStatus,
} from './chest-details-dialog';
import {returnFocus} from './focus-return';
import {panelStyle} from './gameplay-styles';
import {Sprite} from './sprite';
import {useAccountSync} from './sync-context';

const statusLabel: Record<StoreChestStatus, string> = {
  unlocked: 'Unlocked',
  pending: 'Purchase pending',
  locked: 'Locked',
};

// The chest store: one card per catalogue chest with its picture, price and
// status. A card opens the details popup, which holds purchase and drop rates.
// Purchases use the same queued `buy_chest` operation as the Focus form.
export function ChestsView() {
  const {engine, state} = useAccountSync();
  const {snapshot, pending, view} = state;
  const {catalogue} = snapshot;
  const [openId, setOpenId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const statusOf = (chestId: string): StoreChestStatus =>
    snapshot.userChests.some(entry => entry.chestId === chestId)
      ? 'unlocked'
      : pending.some(op => op.type === 'buy_chest' && op.chestId === chestId)
        ? 'pending'
        : 'locked';
  const openChest = catalogue.chests.find(chest => chest.id === openId) ?? null;

  function buy(chestId: string) {
    setActionError(null);
    setBusy(true);
    void engine
      .submitOperation({
        type: 'buy_chest',
        chestId,
        operationId: crypto.randomUUID(),
      })
      .catch((error: unknown) => {
        setActionError(
          error instanceof Error && !(error instanceof DOMException)
            ? error.message
            : 'Could not save the action. Please try again.',
        );
      })
      .finally(() => {
        setBusy(false);
      });
  }

  return (
    <section aria-labelledby="chests-heading" className={panelStyle}>
      <h2 id="chests-heading" className="text-2xl font-semibold">
        Chest store
      </h2>
      <p className="mt-2 text-sm text-parchment/80">
        {view.coins} coins · Choose a chest to see what it can drop.
      </p>
      {catalogue.chests.length === 0 && (
        <p className="mt-4">No chests are available.</p>
      )}
      <ul className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3">
        {catalogue.chests.map(chest => {
          const status = statusOf(chest.id);
          const price =
            chest.price === 0 ? 'Free' : `${String(chest.price)} coins`;
          const locked = status === 'locked';
          return (
            <li key={chest.id}>
              <button
                type="button"
                id={`chest-card-${chest.id}`}
                aria-haspopup="dialog"
                aria-label={`${chest.name}, ${price}, ${statusLabel[status]}`}
                onClick={() => {
                  setActionError(null);
                  setOpenId(chest.id);
                }}
                className={`group flex h-full w-full flex-col items-center gap-2 rounded-2xl border-2 p-4 text-center transition hover:-translate-y-1 hover:bg-parchment/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-leaf ${
                  status === 'unlocked'
                    ? 'border-leaf/70 bg-leaf/5'
                    : 'border-outline'
                }`}
              >
                <span
                  className={`relative rounded-xl bg-black/20 p-2 transition group-hover:scale-105 ${locked ? 'grayscale' : ''}`}
                >
                  <Sprite
                    sheet="chests"
                    x={chest.spriteX}
                    y={chest.spriteY}
                    label={chest.name}
                    scale={5}
                  />
                  {locked && (
                    <span
                      aria-hidden="true"
                      className="absolute -right-1 -bottom-1 text-lg"
                    >
                      🔒
                    </span>
                  )}
                </span>
                <span className="font-semibold">{chest.name}</span>
                <span className="text-sm text-parchment/80">{price}</span>
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                    status === 'unlocked'
                      ? 'border-leaf text-leaf'
                      : 'border-outline text-parchment/80'
                  }`}
                >
                  {statusLabel[status]}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <ChestDetailsDialog
        chest={openChest}
        catalogue={catalogue}
        status={openChest ? statusOf(openChest.id) : 'locked'}
        coins={view.coins}
        busy={busy}
        error={actionError}
        onBuy={buy}
        onClose={() => {
          const id = openId;
          setOpenId(null);
          if (id) returnFocus(document.getElementById(`chest-card-${id}`));
        }}
      />
    </section>
  );
}
