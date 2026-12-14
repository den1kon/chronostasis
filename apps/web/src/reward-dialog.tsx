import type {UserSnapshot} from '@chronostasis/contracts';
import {buttonStyle} from './gameplay-styles';
import {RewardItem} from './reward-item';
import {Sprite} from './sprite';
import type {ProjectedItem} from './sync-model';
import {useModalDialog} from './use-modal-dialog';

// Modal shown once a claim produces a reward. It opens as a native modal
// dialog (focus trapped; Escape or a click outside closes it) and is
// labelled by the item name.
export function RewardDialog({
  item,
  catalogueItem,
  onClose,
}: {
  item: ProjectedItem | null;
  catalogueItem: UserSnapshot['catalogue']['items'][number] | undefined;
  onClose: () => void;
}) {
  const {ref, close, dialogProps} = useModalDialog(item !== null, onClose);

  if (!item) return null;
  const name = catalogueItem?.name ?? 'Unknown item';
  return (
    <dialog
      ref={ref}
      {...dialogProps}
      aria-label={name}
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
