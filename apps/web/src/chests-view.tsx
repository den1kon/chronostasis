import {useState} from 'react';
import {panelStyle, secondaryButtonStyle} from './gameplay-styles';
import {useAccountSync} from './sync-context';
import {chestDropTable, descriptionText, rarityOdds} from './ui-model';

// Lists every catalogue chest with its price, ownership state and drop table.
// Purchases use the same queued `buy_chest` operation as the Focus start form.
export function ChestsView() {
  const {engine, state} = useAccountSync();
  const {snapshot, pending, view} = state;
  const {catalogue} = snapshot;
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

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
        Available chests
      </h2>
      <p className="mt-3 text-sm text-parchment/80">
        Rarity is rolled first:{' '}
        {rarityOdds
          .map(
            ({rarity, percent}) =>
              `${rarity.charAt(0).toUpperCase()}${rarity.slice(1)} ${String(percent)}%`,
          )
          .join(', ')}
        . Mythic needs a session of at least one hour; shorter sessions roll
        Common instead. If a chest has no item of the rolled rarity, the nearest
        lower rarity with items is used, or the lowest rarity the chest has if
        none is lower. Shares below are relative to the item&apos;s rarity tier,
        not the whole chest, and are rounded to one decimal.
      </p>
      {catalogue.chests.length === 0 && (
        <p className="mt-4">No chests are available.</p>
      )}
      <div className="mt-6 grid gap-5 sm:grid-cols-2">
        {catalogue.chests.map(chest => {
          const owned = snapshot.userChests.some(
            entry => entry.chestId === chest.id,
          );
          const purchasePending =
            !owned &&
            pending.some(
              op => op.type === 'buy_chest' && op.chestId === chest.id,
            );
          const drops = chestDropTable(catalogue, chest.id);
          const description = descriptionText(chest.description);
          return (
            <article
              key={chest.id}
              aria-labelledby={`chest-${chest.id}`}
              className="space-y-3 rounded-xl border border-outline/70 p-4"
            >
              <h3 id={`chest-${chest.id}`} className="text-lg font-semibold">
                {chest.name}
              </h3>
              {description && (
                <p className="text-sm text-parchment/75">{description}</p>
              )}
              <p className="text-sm text-parchment/80">
                {chest.price === 0 ? 'Free' : `${String(chest.price)} coins`}
              </p>
              {owned ? (
                <p className="text-sm font-semibold text-leaf">Unlocked</p>
              ) : purchasePending ? (
                <p role="status" className="text-sm font-semibold text-leaf">
                  Purchase pending
                </p>
              ) : (
                <div className="flex flex-wrap items-center gap-3">
                  <p className="text-sm font-semibold">Locked</p>
                  <button
                    type="button"
                    className={secondaryButtonStyle}
                    aria-label={`Buy ${chest.name}`}
                    disabled={busy || view.coins < chest.price}
                    onClick={() => {
                      buy(chest.id);
                    }}
                  >
                    Buy
                  </button>
                </div>
              )}
              {drops.length > 0 ? (
                <table className="w-full text-left text-sm">
                  <caption className="sr-only">{chest.name} drop table</caption>
                  <thead>
                    <tr className="text-parchment/70">
                      <th scope="col" className="pb-1 font-semibold">
                        Item
                      </th>
                      <th scope="col" className="pb-1 font-semibold">
                        Rarity
                      </th>
                      <th scope="col" className="pb-1 font-semibold">
                        Share in tier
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
              ) : (
                <p className="text-sm text-parchment/75">
                  This chest has no items.
                </p>
              )}
            </article>
          );
        })}
      </div>
      {actionError && (
        <p role="alert" className="mt-4 text-parchment/85">
          {actionError}
        </p>
      )}
    </section>
  );
}
