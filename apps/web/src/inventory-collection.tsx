import {ItemRaritySchema} from '@chronostasis/contracts';
import {useState} from 'react';
import {panelStyle, secondaryButtonStyle} from './gameplay-styles';
import {InventoryItemDialog} from './inventory-item-dialog';
import {
  defaultInventoryFilter,
  inventoryStacks,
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
const copies = (count: number) =>
  count === 1 ? '1 copy' : `${String(count)} copies`;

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
// sort) and one slot per item with its copy count and status. A slot opens a
// popup listing every copy. Badge texts "Verified", "Unverified" and
// "Pending sync" are kept exact because browser tests look for them.
export function InventoryCollection() {
  const {state} = useAccountSync();
  const {snapshot, view} = state;
  const [filter, setFilter] = useState<InventoryFilter>(defaultInventoryFilter);
  const [openItemId, setOpenItemId] = useState<string | null>(null);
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
  const stacks = inventoryStacks(view.items, snapshot.catalogue.items, filter);
  const shownCopies = stacks.reduce(
    (sum, stack) => sum + stack.copies.length,
    0,
  );
  // The popup always lists every copy of the item, whatever the filters.
  const openStack =
    inventoryStacks(
      view.items,
      snapshot.catalogue.items,
      defaultInventoryFilter,
    ).find(stack => stack.itemId === openItemId) ?? null;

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
              <label className="flex items-center gap-2 text-sm">
                <span className="text-parchment/70">Sort</span>
                <select
                  aria-label="Sort"
                  value={filter.sort}
                  onChange={event => {
                    update({
                      sort: event.target.value as InventoryFilter['sort'],
                    });
                  }}
                  className="rounded-lg border border-outline bg-forest px-2 py-2 text-parchment focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-leaf"
                >
                  <option value="newest">Newest</option>
                  <option value="rarity">Rarity</option>
                  <option value="name">Name</option>
                </select>
              </label>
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
            Showing {stacks.length} of {summary.distinct} items ·{' '}
            {copies(shownCopies)}
          </p>

          {stacks.length === 0 ? (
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
              {stacks.map(stack => {
                const count = stack.copies.length;
                return (
                  <li key={stack.itemId}>
                    <button
                      type="button"
                      id={`inventory-slot-${stack.itemId}`}
                      aria-haspopup="dialog"
                      aria-label={`${stack.name}, ${stack.rarity ?? 'unknown rarity'}, ${copies(count)}`}
                      onClick={() => {
                        setOpenItemId(stack.itemId);
                      }}
                      className={`group relative flex h-full w-full flex-col items-center gap-2 rounded-2xl border-2 bg-black/15 p-3 text-center transition hover:-translate-y-1 hover:bg-parchment/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-leaf ${
                        stack.rarity
                          ? rarityFrame[stack.rarity]
                          : 'border-outline'
                      } ${stack.rarity ? rarityGlow[stack.rarity] : ''} ${
                        stack.unverified > 0 ? 'border-dashed' : ''
                      }`}
                    >
                      {count > 1 && (
                        <span className="absolute top-1.5 right-2 rounded-full bg-parchment px-1.5 text-xs font-bold text-forest">
                          ×{count}
                        </span>
                      )}
                      <span className="mt-1 transition group-hover:scale-110">
                        <Sprite
                          sheet="items"
                          x={stack.catalogueItem?.spriteX ?? -1}
                          y={stack.catalogueItem?.spriteY ?? -1}
                          label={stack.name}
                          scale={4}
                        />
                      </span>
                      <span className="text-sm leading-tight font-semibold">
                        {stack.name}
                      </span>
                      <span className="flex flex-wrap justify-center gap-1">
                        <span
                          className={`${badge} ${
                            stack.unverified > 0
                              ? 'border-outline text-parchment'
                              : 'border-leaf/60 text-leaf'
                          }`}
                        >
                          {stack.unverified > 0 ? 'Unverified' : 'Verified'}
                        </span>
                        {stack.pending > 0 && (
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
        stack={openStack}
        onClose={() => {
          const id = openItemId;
          setOpenItemId(null);
          if (id) document.getElementById(`inventory-slot-${id}`)?.focus();
        }}
      />
    </section>
  );
}
