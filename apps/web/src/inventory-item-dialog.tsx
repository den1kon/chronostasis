import type {InventoryStack} from './inventory-model';
import {rarityFrame} from './rarity-style';
import {Sprite} from './sprite';
import {describeSource, descriptionText, formatTimestamp} from './ui-model';
import {useModalDialog} from './use-modal-dialog';

const chip = 'rounded-full border border-outline px-2.5 py-0.5';

// Popup for one inventory slot: the item's picture, rarity and description,
// and every copy (newest first) with its source, time, verification and sync
// state. Closes on Escape, ×, or a click outside.
export function InventoryItemDialog({
  stack,
  onClose,
}: {
  stack: InventoryStack | null;
  onClose: () => void;
}) {
  const {ref, close, dialogProps} = useModalDialog(stack !== null, onClose);
  if (!stack) return null;
  const description = descriptionText(stack.catalogueItem?.description);

  return (
    <dialog
      ref={ref}
      {...dialogProps}
      aria-labelledby="inventory-item-heading"
      className="m-auto max-h-[calc(100%-2rem)] w-[min(30rem,calc(100%-2rem))] overflow-y-auto rounded-2xl border border-outline bg-forest p-6 text-parchment backdrop:bg-black/60"
    >
      <div className="flex items-start justify-between gap-4">
        <h2 id="inventory-item-heading" className="text-xl font-semibold">
          {stack.name}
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
      <div className="mt-4 flex items-center gap-5">
        <span
          className={`rounded-2xl border-2 bg-black/20 p-3 ${stack.rarity ? rarityFrame[stack.rarity] : 'border-outline'}`}
        >
          <Sprite
            sheet="items"
            x={stack.catalogueItem?.spriteX ?? -1}
            y={stack.catalogueItem?.spriteY ?? -1}
            label={stack.name}
            scale={6}
          />
        </span>
        <div className="space-y-1">
          {stack.rarity && (
            <p className="text-sm font-semibold capitalize">{stack.rarity}</p>
          )}
          <p className="text-sm text-parchment/75">
            {stack.copies.length === 1
              ? '1 copy'
              : `${String(stack.copies.length)} copies`}
          </p>
          {description && (
            <p className="text-sm text-parchment/80">{description}</p>
          )}
        </div>
      </div>
      <h3 id="inventory-copies-heading" className="mt-6 text-sm font-semibold">
        Copies
      </h3>
      <ul aria-labelledby="inventory-copies-heading" className="mt-2 space-y-2">
        {stack.copies.map(copy => (
          <li
            key={copy.id}
            className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-parchment/5 px-3 py-2 text-sm"
          >
            <span>
              <span className="font-semibold">
                {describeSource(copy.acquisitionSource)}
              </span>
              <span className="text-parchment/60"> · </span>
              <time dateTime={copy.receivedAt} className="text-parchment/75">
                {formatTimestamp(copy.receivedAt)}
              </time>
            </span>
            <span className="flex flex-wrap gap-1.5 text-xs font-semibold">
              <span
                className={`${chip} ${copy.isVerified ? 'text-leaf' : 'text-parchment'}`}
              >
                {copy.isVerified ? 'Verified' : 'Unverified'}
              </span>
              {copy.pending && <span className={chip}>Pending sync</span>}
            </span>
          </li>
        ))}
      </ul>
    </dialog>
  );
}
