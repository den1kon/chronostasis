import {CloseButton} from './close-button';
import type {InventoryEntry} from './inventory-model';
import {rarityFrame} from './rarity-style';
import {Sprite} from './sprite';
import {describeSource, descriptionText, formatTimestamp} from './ui-model';
import {useModalDialog} from './use-modal-dialog';

const chip = 'rounded-full border border-outline px-2.5 py-0.5';

// Popup for one inventory copy: the item's picture, rarity and description,
// how many copies the user owns, and this copy's source, time, verification
// and sync state. Closes on Escape, ×, or a click outside.
export function InventoryItemDialog({
  entry,
  onClose,
}: {
  entry: InventoryEntry | null;
  onClose: () => void;
}) {
  const {ref, close, dialogProps} = useModalDialog(entry !== null, onClose);
  if (!entry) return null;
  const {copy} = entry;
  const description = descriptionText(entry.catalogueItem?.description);

  return (
    <dialog
      ref={ref}
      {...dialogProps}
      aria-labelledby="inventory-item-heading"
      className="m-auto max-h-[calc(100%-2rem)] w-[min(28rem,calc(100%-2rem))] overflow-y-auto rounded-2xl border border-outline bg-forest p-6 text-parchment backdrop:bg-black/60"
    >
      <div className="flex items-center justify-between gap-4">
        <h2 id="inventory-item-heading" className="text-xl font-semibold">
          {entry.name}
        </h2>
        <CloseButton onClick={close} />
      </div>
      <div className="mt-4 flex items-center gap-5">
        <span
          className={`rounded-2xl border-2 bg-black/20 p-3 ${entry.rarity ? rarityFrame[entry.rarity] : 'border-outline'}`}
        >
          <Sprite
            sheet="items"
            x={entry.catalogueItem?.spriteX ?? -1}
            y={entry.catalogueItem?.spriteY ?? -1}
            label={entry.name}
            scale={6}
          />
        </span>
        <div className="space-y-1">
          {entry.rarity && (
            <p className="text-sm font-semibold capitalize">{entry.rarity}</p>
          )}
          <p className="text-sm text-parchment/75">
            {entry.ownedCopies === 1
              ? 'You own 1 copy'
              : `You own ${String(entry.ownedCopies)} copies`}
          </p>
          {description && (
            <p className="text-sm text-parchment/80">{description}</p>
          )}
        </div>
      </div>
      <dl className="mt-6 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 rounded-xl bg-parchment/5 px-4 py-3 text-sm">
        <dt className="text-parchment/70">Source</dt>
        <dd className="font-semibold">
          {describeSource(copy.acquisitionSource)}
        </dd>
        <dt className="text-parchment/70">Received</dt>
        <dd>
          <time dateTime={copy.receivedAt}>
            {formatTimestamp(copy.receivedAt)}
          </time>
        </dd>
        <dt className="text-parchment/70">Status</dt>
        <dd className="flex flex-wrap gap-1.5 text-xs font-semibold">
          <span
            className={`${chip} ${copy.isVerified ? 'text-leaf' : 'text-parchment'}`}
          >
            {copy.isVerified ? 'Verified' : 'Unverified'}
          </span>
          {copy.pending && <span className={chip}>Pending sync</span>}
        </dd>
      </dl>
    </dialog>
  );
}
