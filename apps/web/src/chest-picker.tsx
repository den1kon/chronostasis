import type {UserSnapshot} from '@chronostasis/contracts';
import {useEffect, useRef} from 'react';
import {Sprite} from './sprite';

type Catalogue = UserSnapshot['catalogue'];

export type ChestStatus =
  'unlocked' | 'pending' | {price: number; affordable: boolean};

// Frame colour for each item rarity in the drop preview.
const rarityFrame: Record<Catalogue['items'][number]['rarity'], string> = {
  common: 'border-parchment/40',
  rare: 'border-sky-400',
  epic: 'border-purple-400',
  legendary: 'border-amber-400',
  mythic: 'border-rose-400',
};

function statusLabel(status: ChestStatus) {
  if (status === 'unlocked') return 'Unlocked';
  if (status === 'pending') return 'Purchase pending';
  if (status.price === 0) return 'Free';
  return `${String(status.price)} coins`;
}

// Modal grid of chest cards. Picking a card reports the chest and closes;
// Escape closes without a change. Unlocking stays on the Focus form.
export function ChestPicker({
  open,
  chests,
  items,
  chestItems,
  selectedId,
  statusOf,
  onSelect,
  onClose,
}: {
  open: boolean;
  chests: Catalogue['chests'];
  items: Catalogue['items'];
  chestItems: Catalogue['chestItems'];
  selectedId: string | undefined;
  statusOf: (chestId: string) => ChestStatus;
  onSelect: (chestId: string) => void;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    if (open && element && !element.open) element.showModal();
  }, [open]);

  // Close the native modal first: while it is open the rest of the page is
  // inert, so the caller could not move focus back out of it.
  const close = () => {
    dialog.current?.close();
    onClose();
  };

  if (!open) return null;
  return (
    <dialog
      ref={dialog}
      aria-labelledby="chest-picker-heading"
      onCancel={event => {
        event.preventDefault();
        close();
      }}
      className="m-auto w-[min(40rem,calc(100%-2rem))] rounded-2xl border border-outline bg-forest p-6 text-parchment backdrop:bg-black/60"
    >
      <div className="flex items-center justify-between gap-4">
        <h2 id="chest-picker-heading" className="text-xl font-semibold">
          Choose a chest
        </h2>
        <button
          type="button"
          aria-label="Close"
          className="rounded-lg px-2 text-2xl leading-none text-parchment/70 hover:text-parchment focus-visible:outline-2 focus-visible:outline-leaf"
          onClick={close}
        >
          ×
        </button>
      </div>
      <ul className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
        {chests.map(chest => {
          const status = statusOf(chest.id);
          const selected = chest.id === selectedId;
          const unaffordable = typeof status === 'object' && !status.affordable;
          const drops = items.filter(item =>
            chestItems.some(
              entry => entry.chestId === chest.id && entry.itemId === item.id,
            ),
          );
          return (
            <li key={chest.id}>
              <button
                type="button"
                aria-pressed={selected}
                onClick={() => {
                  onSelect(chest.id);
                  close();
                }}
                className={`flex w-full items-center gap-4 rounded-xl border-2 p-4 text-left transition hover:-translate-y-0.5 hover:bg-parchment/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-leaf ${
                  selected
                    ? 'border-leaf bg-leaf/10 shadow-[0_0_24px_-6px] shadow-leaf/60'
                    : 'border-outline'
                } ${unaffordable ? 'opacity-60' : ''}`}
              >
                <Sprite
                  sheet="chests"
                  x={chest.spriteX}
                  y={chest.spriteY}
                  label={chest.name}
                  scale={4}
                />
                <span className="min-w-0 flex-1 space-y-1.5">
                  <span className="block font-semibold">{chest.name}</span>
                  <span
                    className={`block text-sm ${status === 'unlocked' ? 'text-leaf' : 'text-parchment/80'}`}
                  >
                    {typeof status === 'object' && status.price > 0 && (
                      <span aria-hidden="true">🔒 </span>
                    )}
                    {statusLabel(status)}
                  </span>
                  {unaffordable && (
                    <span className="block text-xs text-parchment/70">
                      Not enough coins
                    </span>
                  )}
                  {drops.length ? (
                    <span className="flex flex-wrap gap-1.5">
                      {drops.map(item => (
                        <span
                          key={item.id}
                          className={`rounded-md border-2 bg-black/20 p-0.5 ${rarityFrame[item.rarity]}`}
                        >
                          <Sprite
                            sheet="items"
                            x={item.spriteX}
                            y={item.spriteY}
                            label={`${item.name} (${item.rarity})`}
                            scale={2}
                          />
                        </span>
                      ))}
                    </span>
                  ) : (
                    <span className="block text-xs text-parchment/70">
                      No drops yet
                    </span>
                  )}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </dialog>
  );
}
