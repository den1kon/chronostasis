import type {UserSnapshot} from '@chronostasis/contracts';
import {useEffect, useRef} from 'react';
import {buttonStyle} from './gameplay-styles';
import {RewardItem} from './reward-item';
import {Sprite} from './sprite';
import type {ProjectedItem} from './sync-model';

// Modal shown once a claim produces a reward. It opens as a native modal
// dialog (focus trapped, Escape closes) and is labelled by the item name.
export function RewardDialog({
  item,
  catalogueItem,
  onClose,
}: {
  item: ProjectedItem | null;
  catalogueItem: UserSnapshot['catalogue']['items'][number] | undefined;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    if (item && element && !element.open) element.showModal();
  }, [item]);

  // Close the native modal first: while it is open the rest of the page is
  // inert, so the caller could not move focus back out of it.
  const close = () => {
    dialog.current?.close();
    onClose();
  };

  if (!item) return null;
  const name = catalogueItem?.name ?? 'Unknown item';
  return (
    <dialog
      ref={dialog}
      aria-label={name}
      onCancel={event => {
        event.preventDefault();
        close();
      }}
      className="m-auto w-[min(22rem,calc(100%-2rem))] rounded-2xl border border-outline bg-forest p-6 text-parchment backdrop:bg-black/60"
    >
      <p className="text-sm font-semibold text-leaf">Chest opened</p>
      <div className="my-4 flex justify-center">
        <Sprite
          sheet="items"
          x={catalogueItem?.spriteX ?? -1}
          y={catalogueItem?.spriteY ?? -1}
          label={name}
          scale={8}
        />
      </div>
      <RewardItem item={item} catalogueItem={catalogueItem} />
      <button
        type="button"
        className={`${buttonStyle} mt-5 w-full`}
        onClick={close}
      >
        Collect
      </button>
    </dialog>
  );
}
