import {panelStyle} from './gameplay-styles';
import {RewardItem} from './reward-item';
import {useAccountSync} from './sync-context';
import {
  describeSource,
  descriptionText,
  formatTimestamp,
  summarizeInventory,
} from './ui-model';

// Summary labels deliberately differ from the per-item badge texts
// ("Verified", "Pending sync"), which browser tests count exactly.
export function InventoryCollection() {
  const {state} = useAccountSync();
  const {snapshot, view} = state;
  const catalogue = new Map(
    snapshot.catalogue.items.map(item => [item.id, item]),
  );
  const summary = summarizeInventory(view.items);
  const totals: [string, number][] = [
    ['Total copies', summary.total],
    ['Verified copies', summary.verified],
    ['Unverified copies', summary.unverified],
    ['Waiting to sync', summary.pending],
    ['Different items', summary.distinct],
  ];
  return (
    <section aria-labelledby="collection-heading" className={panelStyle}>
      <h2 id="collection-heading" className="text-2xl font-semibold">
        Your collection
      </h2>
      <dl
        aria-label="Inventory summary"
        className="mt-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-5"
      >
        {totals.map(([label, value]) => (
          <div key={label} className="rounded-xl border border-outline/70 p-3">
            <dt className="text-parchment/75">{label}</dt>
            <dd className="text-xl font-semibold">{value}</dd>
          </div>
        ))}
      </dl>
      {view.items.length > 0 ? (
        <ul className="mt-4 grid gap-3 sm:grid-cols-2">
          {view.items.map(item => {
            const catalogueItem = catalogue.get(item.itemId);
            const description = descriptionText(catalogueItem?.description);
            return (
              <li
                key={item.id}
                className="rounded-xl border border-outline/70 p-4"
              >
                <RewardItem item={item} catalogueItem={catalogueItem} />
                {description && (
                  <p className="mt-2 text-sm text-parchment/75">
                    {description}
                  </p>
                )}
                <p className="mt-2 text-xs text-parchment/70">
                  <span>{describeSource(item.acquisitionSource)}</span>
                  {' · '}
                  <time dateTime={item.receivedAt}>
                    {formatTimestamp(item.receivedAt)}
                  </time>
                </p>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="mt-3 text-parchment/75">Your rewards will appear here.</p>
      )}
    </section>
  );
}
