import type {UserSnapshot} from '@chronostasis/contracts';
import {useEffect, useRef} from 'react';
import {buttonStyle} from './gameplay-styles';
import {rarityFrame} from './rarity-style';
import {Sprite} from './sprite';
import {chestDropTable, descriptionText, rarityOdds} from './ui-model';

type Catalogue = UserSnapshot['catalogue'];
export type StoreChestStatus = 'unlocked' | 'pending' | 'locked';

const capitalize = (text: string) =>
  `${text.charAt(0).toUpperCase()}${text.slice(1)}`;

// Store popup for one chest: price and purchase, the items it can drop, and
// a closed-by-default drop-rates accordion. Escape and the close button call
// onClose after closing the native modal so the caller can restore focus.
export function ChestDetailsDialog({
  chest,
  catalogue,
  status,
  coins,
  busy,
  error,
  onBuy,
  onClose,
}: {
  chest: Catalogue['chests'][number] | null;
  catalogue: Catalogue;
  status: StoreChestStatus;
  coins: number;
  busy: boolean;
  error: string | null;
  onBuy: (chestId: string) => void;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    if (chest && element && !element.open) element.showModal();
  }, [chest]);

  if (!chest) return null;
  // Close the native modal first: while it is open the rest of the page is
  // inert, so the caller could not move focus back out of it.
  const close = () => {
    dialog.current?.close();
    onClose();
  };
  const drops = chestDropTable(catalogue, chest.id);
  const description = descriptionText(chest.description);
  const priceLabel =
    chest.price === 0 ? 'Free' : `${String(chest.price)} coins`;
  const affordable = coins >= chest.price;

  return (
    <dialog
      ref={dialog}
      aria-labelledby="chest-details-heading"
      onCancel={event => {
        event.preventDefault();
        close();
      }}
      className="m-auto max-h-[calc(100%-2rem)] w-[min(34rem,calc(100%-2rem))] overflow-y-auto rounded-2xl border border-outline bg-forest p-6 text-parchment backdrop:bg-black/60"
    >
      <div className="flex items-start justify-between gap-4">
        <h2 id="chest-details-heading" className="text-xl font-semibold">
          {chest.name}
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

      <div className="mt-4 flex flex-wrap items-center gap-5">
        <div className="rounded-2xl bg-black/20 p-3">
          <Sprite
            sheet="chests"
            x={chest.spriteX}
            y={chest.spriteY}
            label={chest.name}
            scale={7}
          />
        </div>
        <div className="min-w-0 flex-1 space-y-2">
          {description && (
            <p className="text-sm text-parchment/80">{description}</p>
          )}
          <p className="font-semibold">
            {status === 'locked' && chest.price > 0 && (
              <span aria-hidden="true">🔒 </span>
            )}
            {priceLabel}
          </p>
          {status === 'unlocked' ? (
            <p className="text-sm font-semibold text-leaf">Unlocked</p>
          ) : status === 'pending' ? (
            <p role="status" className="text-sm font-semibold text-leaf">
              Purchase pending
            </p>
          ) : (
            <div className="space-y-1">
              <button
                type="button"
                className={buttonStyle}
                disabled={busy || !affordable}
                onClick={() => {
                  onBuy(chest.id);
                }}
              >
                {chest.price === 0
                  ? 'Unlock for free'
                  : `Buy for ${String(chest.price)} coins`}
              </button>
              {!affordable && (
                <p className="text-xs text-parchment/70">Not enough coins</p>
              )}
            </div>
          )}
          {error && (
            <p role="alert" className="text-sm text-parchment/85">
              {error}
            </p>
          )}
        </div>
      </div>

      <h3 id="chest-drops-heading" className="mt-6 text-sm font-semibold">
        You can get
      </h3>
      {drops.length > 0 ? (
        <>
          <ul
            aria-labelledby="chest-drops-heading"
            className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3"
          >
            {drops.map(drop => {
              const item = catalogue.items.find(
                entry => entry.id === drop.itemId,
              );
              return (
                <li
                  key={drop.itemId}
                  className="flex items-center gap-2 rounded-lg bg-parchment/5 p-2"
                >
                  <span
                    className={`shrink-0 rounded-md border-2 bg-black/20 p-0.5 ${rarityFrame[drop.rarity]}`}
                  >
                    <Sprite
                      sheet="items"
                      x={item?.spriteX ?? -1}
                      y={item?.spriteY ?? -1}
                      label={`${drop.name} (${drop.rarity})`}
                      scale={2}
                    />
                  </span>
                  <span className="min-w-0 text-sm leading-tight">
                    <span className="block truncate font-semibold">
                      {drop.name}
                    </span>
                    <span className="block text-xs text-parchment/70 capitalize">
                      {drop.rarity}
                    </span>
                  </span>
                </li>
              );
            })}
          </ul>

          <details className="group mt-5 rounded-xl border border-outline/70">
            <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3 font-semibold focus-visible:outline-2 focus-visible:outline-leaf [&::-webkit-details-marker]:hidden">
              Drop rates
              <span
                aria-hidden="true"
                className="transition group-open:rotate-90"
              >
                ▸
              </span>
            </summary>
            <div className="space-y-3 border-t border-outline/50 px-4 py-3 text-sm">
              <p className="text-parchment/80">
                Rarity is rolled first:{' '}
                {rarityOdds
                  .map(
                    ({rarity, percent}) =>
                      `${capitalize(rarity)} ${String(percent)}%`,
                  )
                  .join(', ')}
                . Mythic needs a session of at least one hour; shorter sessions
                roll Common instead. If this chest has no item of the rolled
                rarity, the nearest lower rarity with items is used, or its
                lowest rarity if none is lower.
              </p>
              <table className="w-full text-left">
                <caption className="sr-only">
                  {chest.name} share of each item within its rarity
                </caption>
                <thead>
                  <tr className="text-parchment/70">
                    <th scope="col" className="pb-1 font-semibold">
                      Item
                    </th>
                    <th scope="col" className="pb-1 font-semibold">
                      Rarity
                    </th>
                    <th scope="col" className="pb-1 font-semibold">
                      Share in rarity
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {drops.map(drop => (
                    <tr
                      key={drop.itemId}
                      className="border-t border-outline/40"
                    >
                      <td className="py-1">{drop.name}</td>
                      <td className="py-1 capitalize">{drop.rarity}</td>
                      <td className="py-1">{String(drop.sharePercent)}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </>
      ) : (
        <p className="mt-2 text-sm text-parchment/75">
          This chest has no items.
        </p>
      )}
    </dialog>
  );
}
