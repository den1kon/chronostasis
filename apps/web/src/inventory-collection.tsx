import {ItemRaritySchema} from '@chronostasis/contracts';
import {useState} from 'react';
import {panelStyle, secondaryButtonStyle} from './gameplay-styles';
import {InventoryItemDialog} from './inventory-item-dialog';
import {FancySelect} from './fancy-select';
import {returnFocus} from './focus-return';
import {
  defaultInventoryFilter,
  inventoryEntries,
  type InventoryFilter,
  type InventorySource,
} from './inventory-model';
import {rarityFrame, rarityGlow} from './rarity-style';
import {Sprite} from './sprite';
import {useAccountSync} from './sync-context';
import {describeSource, summarizeInventory} from './ui-model';

const sources: InventorySource[] = [
  'session_reward',
  'offline_claim',
  'account_creation',
];
const capitalize = (text: string) =>
  `${text.charAt(0).toUpperCase()}${text.slice(1)}`;
const sortOptions = [
  {value: 'newest', label: 'Newest', icon: '🕒'},
  {value: 'rarity', label: 'Rarity', icon: '💎'},
  {value: 'name', label: 'Name', icon: '🔤'},
] as const;

const chipStyle =
  'rounded-full border px-3 py-1 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-leaf';
const chipState = (pressed: boolean) =>
  pressed
    ? 'border-leaf bg-leaf text-forest'
    : 'border-outline text-parchment/85 hover:bg-parchment/10';
const badge = 'rounded-full border px-2 py-0.5 text-[0.7rem] font-semibold';

// Toggle-chip group for one filter dimension; exactly one chip is pressed.
function ChipGroup<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: {value: T; label: string}[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      <span className="self-center text-xs font-semibold tracking-wide text-parchment/70 uppercase">
        {label}
      </span>
      {options.map(option => (
        <button
          key={option.value}
          type="button"
          aria-pressed={option.value === value}
          className={`${chipStyle} ${chipState(option.value === value)}`}
          onClick={() => {
            onChange(option.value);
          }}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

// Game-style inventory: a summary strip, filters (search, rarity, source,
// sort) and one slot per copy, so duplicates appear side by side. A slot opens
// a popup with that copy's details. Badge texts "Verified", "Unverified" and
// "Pending sync" are kept exact because browser tests look for them.
export function InventoryCollection() {
  const {state} = useAccountSync();
  const {snapshot, view} = state;
  const [filter, setFilter] = useState<InventoryFilter>(defaultInventoryFilter);
  const [openCopyId, setOpenCopyId] = useState<string | null>(null);
  const update = (patch: Partial<InventoryFilter>) => {
    setFilter(current => ({...current, ...patch}));
  };

  const summary = summarizeInventory(view.items);
  const totals: [string, number][] = [
    ['Total copies', summary.total],
    ['Verified copies', summary.verified],
    ['Unverified copies', summary.unverified],
    ['Waiting to sync', summary.pending],
    ['Different items', summary.distinct],
  ];
  const entries = inventoryEntries(
    view.items,
    snapshot.catalogue.items,
    filter,
  );
  // Looked up without filters so an open popup survives a filter change.
  const openEntry =
    inventoryEntries(
      view.items,
      snapshot.catalogue.items,
      defaultInventoryFilter,
    ).find(entry => entry.copy.id === openCopyId) ?? null;

  return (
    <section aria-labelledby="collection-heading" className={panelStyle}>
      <h2 id="collection-heading" className="text-2xl font-semibold">
        Your collection
      </h2>
      <dl
        aria-label="Inventory summary"
        className="mt-4 flex flex-wrap gap-x-5 gap-y-2 rounded-xl border border-outline/70 px-4 py-3 text-sm"
      >
        {totals.map(([label, value]) => (
          <div key={label} className="flex items-baseline gap-1.5">
            <dt className="text-parchment/70">{label}</dt>
            <dd className="font-semibold">{value}</dd>
          </div>
        ))}
      </dl>

      {view.items.length === 0 ? (
        <p className="mt-4 text-parchment/75">Your rewards will appear here.</p>
      ) : (
        <>
          <div className="mt-5 space-y-3">
            <div className="flex flex-wrap items-center gap-3">
              <input
                type="search"
                aria-label="Search items"
                placeholder="Search items"
                value={filter.query}
                onChange={event => {
                  update({query: event.target.value});
                }}
                className="min-w-0 flex-1 rounded-lg border border-outline bg-forest px-3 py-2 text-parchment placeholder:text-parchment/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-leaf"
              />
              <FancySelect<InventoryFilter['sort']>
                label="Sort"
                value={filter.sort}
                options={sortOptions}
                onChange={sort => {
                  update({sort});
                }}
              />
            </div>
            <ChipGroup<InventoryFilter['rarity']>
              label="Rarity"
              value={filter.rarity}
              onChange={rarity => {
                update({rarity});
              }}
              options={[
                {value: 'all', label: 'All'},
                ...ItemRaritySchema.options.map(rarity => ({
                  value: rarity,
                  label: capitalize(rarity),
                })),
              ]}
            />
            <ChipGroup<InventoryFilter['source']>
              label="Source"
              value={filter.source}
              onChange={source => {
                update({source});
              }}
              options={[
                {value: 'all', label: 'All'},
                ...sources.map(source => ({
                  value: source,
                  label: describeSource(source),
                })),
              ]}
            />
          </div>

          <p role="status" className="mt-4 text-sm text-parchment/70">
            Showing {entries.length} of {summary.total}{' '}
            {summary.total === 1 ? 'copy' : 'copies'}
          </p>

          {entries.length === 0 ? (
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <p>No items match these filters.</p>
              <button
                type="button"
                className={secondaryButtonStyle}
                onClick={() => {
                  setFilter(defaultInventoryFilter);
                }}
              >
                Clear filters
              </button>
            </div>
          ) : (
            <ul
              aria-label="Items"
              className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-5"
            >
              {entries.map(entry => {
                const {copy, rarity} = entry;
                const status = [
                  copy.isVerified ? 'Verified' : 'Unverified',
                  ...(copy.pending ? ['Pending sync'] : []),
                ];
                return (
                  <li key={copy.id}>
                    <button
                      type="button"
                      id={`inventory-slot-${copy.id}`}
                      aria-haspopup="dialog"
                      aria-label={[
                        entry.name,
                        rarity ?? 'unknown rarity',
                        ...status,
                      ].join(', ')}
                      onClick={() => {
                        setOpenCopyId(copy.id);
                      }}
                      className={`group flex h-full w-full flex-col items-center gap-2 rounded-2xl border-2 bg-black/15 p-3 text-center transition hover:-translate-y-1 hover:bg-parchment/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-leaf ${
                        rarity ? rarityFrame[rarity] : 'border-outline'
                      } ${rarity ? rarityGlow[rarity] : ''} ${
                        copy.isVerified ? '' : 'border-dashed'
                      }`}
                    >
                      <span className="mt-1 transition group-hover:scale-110">
                        <Sprite
                          sheet="items"
                          x={entry.catalogueItem?.spriteX ?? -1}
                          y={entry.catalogueItem?.spriteY ?? -1}
                          label={entry.name}
                          scale={4}
                        />
                      </span>
                      <span className="text-sm leading-tight font-semibold">
                        {entry.name}
                      </span>
                      <span className="flex flex-wrap justify-center gap-1">
                        <span
                          className={`${badge} ${
                            copy.isVerified
                              ? 'border-leaf/60 text-leaf'
                              : 'border-outline text-parchment'
                          }`}
                        >
                          {status[0]}
                        </span>
                        {copy.pending && (
                          <span className={`${badge} border-outline`}>
                            Pending sync
                          </span>
                        )}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}
      <InventoryItemDialog
        entry={openEntry}
        onClose={() => {
          const id = openCopyId;
          setOpenCopyId(null);
          if (id) returnFocus(document.getElementById(`inventory-slot-${id}`));
        }}
      />
    </section>
  );
}
