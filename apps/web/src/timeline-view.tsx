import {PAUSE_DURATION_SECONDS} from '@chronostasis/contracts';
import {useEffect, useState} from 'react';
import {Link} from 'react-router';
import {returnFocus} from './focus-return';
import {InventoryItemDialog} from './inventory-item-dialog';
import {defaultInventoryFilter, inventoryEntries} from './inventory-model';
import {rarityFrame, rarityGlow, rarityNode} from './rarity-style';
import {Sprite} from './sprite';
import {useAccountSync} from './sync-context';
import {timelineDays, type TimelineEntry} from './timeline-model';
import {formatDuration} from './ui-model';

const clockFormat = new Intl.DateTimeFormat(undefined, {timeStyle: 'short'});

function Clock({iso}: {iso: string}) {
  return <time dateTime={iso}>{clockFormat.format(Date.parse(iso))}</time>;
}

const minutes = (seconds: number) => Math.round(seconds / 60);

// One plain sentence per entry, like a diary line.
function sentence(entry: TimelineEntry) {
  const chest = `${String(minutes(entry.plannedSeconds))}-minute ${entry.chestName}`;
  if (entry.kind === 'completed')
    return `Opened a ${chest}${entry.origin === 'offline' ? ' offline' : ''}`;
  if (entry.kind === 'cancelled') {
    const focused = minutes(entry.focusedSeconds ?? 0);
    return focused === 0
      ? `Stopped a ${chest} within a minute`
      : `Stopped a ${chest} after ${String(focused)} min`;
  }
  if (entry.startedAt === null) return `Started a ${chest}`;
  return `Focusing on a ${chest}`;
}

// The time shown beside a node: when it ended, or when it started if running.
function headlineTime(entry: TimelineEntry) {
  return entry.endedAt ?? entry.startedAt;
}

const chip =
  'rounded-full border px-2 py-0.5 text-[0.7rem] font-semibold tracking-wide';

function Icon({path}: {path: string}) {
  return (
    <svg
      viewBox="0 0 16 16"
      aria-hidden="true"
      className="size-4"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={path} />
    </svg>
  );
}

const icons = {
  completed: 'M3.5 8.5l3 3 6-6.5',
  cancelled: 'M4.5 4.5l7 7M11.5 4.5l-7 7',
  running: 'M8 4v4l2.5 2.5M8 1.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13',
  clock: 'M8 4.5V8l2 2M8 2a6 6 0 1 0 0 12A6 6 0 0 0 8 2',
  pause: 'M6 4v8M10 4v8',
  arrow: 'M2.5 8h10M9 4.5L12.5 8 9 11.5',
};

// Round marker on the rail. Completed sessions take the reward's rarity
// colour, cancelled ones are hollow, a running one pulses, and work waiting
// to sync gets a dashed ring.
function Node({entry}: {entry: TimelineEntry}) {
  const rarity = entry.reward?.rarity;
  const look =
    entry.kind === 'completed'
      ? `${rarity ? rarityNode[rarity] : 'bg-leaf'} text-forest`
      : entry.kind === 'cancelled'
        ? 'border-2 border-outline bg-forest text-parchment/60'
        : 'bg-leaf text-forest';
  return (
    <span aria-hidden="true" className="absolute top-0 left-0 size-10">
      {entry.kind === 'running' && (
        <span className="absolute inset-0 animate-ping rounded-full bg-leaf/40" />
      )}
      <span
        className={`relative grid size-10 place-items-center rounded-full ring-4 ring-forest ${look}`}
      >
        <Icon path={icons[entry.kind]} />
      </span>
      {entry.pendingSync && (
        <span className="absolute -inset-1.5 rounded-full border-2 border-dashed border-leaf/80" />
      )}
    </span>
  );
}

function Meta({entry}: {entry: TimelineEntry}) {
  return (
    <p className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs text-parchment/70">
      {entry.startedAt && (
        <span className="tabular-nums">
          <Clock iso={entry.startedAt} />
          {entry.endedAt && (
            <>
              {' – '}
              <Clock iso={entry.endedAt} />
            </>
          )}
        </span>
      )}
      <span className="flex items-center gap-1">
        <Icon path={icons.clock} />
        {formatDuration(entry.plannedSeconds)}
      </span>
      {entry.pauses > 0 && (
        <span className="flex items-center gap-1">
          <Icon path={icons.pause} />
          {entry.pauses === 1 ? '1 pause' : `${String(entry.pauses)} pauses`}
        </span>
      )}
    </p>
  );
}

function ChestMedallion({entry}: {entry: TimelineEntry}) {
  return (
    <span className="grid size-24 shrink-0 place-items-center rounded-full bg-radial from-leaf/50 via-leaf/15 to-transparent ring-2 ring-leaf/40">
      <Sprite
        sheet="chests"
        x={entry.chestSprite?.x ?? -1}
        y={entry.chestSprite?.y ?? -1}
        label={entry.chestName}
        scale={4}
      />
    </span>
  );
}

// Card under a completed session: the chest that was opened leading to the
// item it dropped. The item opens the same popup as Inventory.
function RewardCard({
  entry,
  onOpen,
}: {
  entry: TimelineEntry;
  onOpen: (copyId: string) => void;
}) {
  const {reward} = entry;
  return (
    <div className="mt-3 overflow-hidden rounded-2xl border border-outline/70 bg-gradient-to-br from-leaf/15 via-parchment/5 to-transparent shadow-lg shadow-black/20">
      <div className="px-4 pt-3">
        <Meta entry={entry} />
      </div>
      <div className="flex items-center justify-center gap-3 px-4 py-5 sm:gap-6">
        <ChestMedallion entry={entry} />
        <span className="text-leaf/80 [&_svg]:size-7">
          <Icon path={icons.arrow} />
        </span>
        {reward ? (
          <button
            type="button"
            id={`timeline-reward-${reward.copyId}`}
            aria-label={`${reward.name}, see details`}
            onClick={() => {
              onOpen(reward.copyId);
            }}
            className={`grid size-24 shrink-0 place-items-center rounded-2xl border-2 bg-black/25 transition hover:-translate-y-1 hover:bg-parchment/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-leaf ${
              reward.rarity ? rarityFrame[reward.rarity] : 'border-outline'
            } ${reward.rarity ? rarityGlow[reward.rarity] : ''}`}
          >
            <Sprite
              sheet="items"
              x={reward.sprite?.x ?? -1}
              y={reward.sprite?.y ?? -1}
              label={reward.name}
              scale={4}
            />
          </button>
        ) : (
          <span className="grid size-24 place-items-center rounded-2xl border-2 border-dashed border-outline text-xs text-parchment/60">
            On its way
          </span>
        )}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-outline/50 bg-black/20 px-4 py-2.5 text-sm">
        {reward ? (
          <span className="flex items-baseline gap-2">
            <span className="font-semibold">{reward.name}</span>
            {reward.rarity && (
              <span className="text-xs text-parchment/70 capitalize">
                {reward.rarity}
              </span>
            )}
          </span>
        ) : (
          <span className="text-parchment/70">Reward not synced yet</span>
        )}
        <span className="flex gap-1.5">
          {entry.origin === 'offline' && (
            <span className={`${chip} border-outline text-parchment/80`}>
              Offline
            </span>
          )}
          {entry.pendingSync && (
            <span className={`${chip} border-leaf/60 text-leaf`}>
              Pending sync
            </span>
          )}
        </span>
      </div>
    </div>
  );
}

// Card under a cancelled session: how much of the planned time was focused.
// Sessions stopped within a minute get no card, only their line.
function CancelledCard({entry}: {entry: TimelineEntry}) {
  const focused = minutes(entry.focusedSeconds ?? 0);
  const planned = minutes(entry.plannedSeconds);
  const share = Math.min(100, (focused / Math.max(planned, 1)) * 100);
  return (
    <div className="mt-3 flex items-center gap-4 rounded-2xl border border-outline/50 bg-parchment/5 px-4 py-3">
      <span className="opacity-60 grayscale">
        <Sprite
          sheet="chests"
          x={entry.chestSprite?.x ?? -1}
          y={entry.chestSprite?.y ?? -1}
          label={entry.chestName}
          scale={2}
        />
      </span>
      <div className="min-w-0 flex-1 space-y-2">
        <div className="h-2 overflow-hidden rounded-full bg-parchment/10">
          <div
            className="h-full rounded-full bg-gradient-to-r from-outline to-parchment/50"
            style={{width: `${String(share)}%`}}
          />
        </div>
        <p className="text-xs text-parchment/70">
          {focused} of {planned} min focused
        </p>
      </div>
    </div>
  );
}

// Card under a running session: when the chest will be ready.
function RunningCard({entry}: {entry: TimelineEntry}) {
  const ends =
    entry.startedAt === null
      ? null
      : new Date(
          Date.parse(entry.startedAt) +
            (entry.plannedSeconds + entry.pauses * PAUSE_DURATION_SECONDS) *
              1000,
        ).toISOString();
  return (
    <div className="mt-3 flex items-center gap-4 rounded-2xl border border-leaf/50 bg-leaf/10 px-4 py-3 shadow-[0_0_24px_-8px] shadow-leaf/60">
      <Sprite
        sheet="chests"
        x={entry.chestSprite?.x ?? -1}
        y={entry.chestSprite?.y ?? -1}
        label={entry.chestName}
        scale={2}
      />
      <p className="flex-1 text-sm">
        {ends ? (
          <>
            Ready around <Clock iso={ends} />
          </>
        ) : (
          'Starts when it reaches the server'
        )}
      </p>
      {entry.pendingSync && (
        <span className={`${chip} border-leaf/60 text-leaf`}>Pending sync</span>
      )}
    </div>
  );
}

// Rail segment beside an entry: bright after a completed session, faint after a
// cancelled one, glowing while one runs.
const railStyle: Record<TimelineEntry['kind'], string> = {
  completed: 'bg-leaf/60',
  cancelled: 'bg-outline/40',
  running: 'bg-gradient-to-b from-leaf to-leaf/20',
};

// The Timeline page: every focus session as a diary of days, newest first.
// Finished sessions show the chest and the item it dropped; everything is
// computed in the browser from the synced data and queued work.
export function TimelineView() {
  const {state} = useAccountSync();
  const {snapshot, view, pending, localSession} = state;
  const [openCopyId, setOpenCopyId] = useState<string | null>(null);
  // Refreshed every minute so "Today" and "Yesterday" roll over at midnight.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => {
      setNow(Date.now());
    }, 60_000);
    return () => {
      clearInterval(timer);
    };
  }, []);
  const days = timelineDays(
    {
      catalogue: snapshot.catalogue,
      sessions: snapshot.sessions,
      sessionPauses: snapshot.sessionPauses,
      items: view.items,
      pending,
      localSession,
    },
    now,
  );
  const openEntry =
    inventoryEntries(
      view.items,
      snapshot.catalogue.items,
      defaultInventoryFilter,
    ).find(entry => entry.copy.id === openCopyId) ?? null;

  if (days.length === 0)
    return (
      <section className="mt-10 grid place-items-center gap-4 rounded-3xl border border-dashed border-outline px-6 py-14 text-center">
        <span className="grid size-20 place-items-center rounded-full bg-radial from-leaf/40 to-transparent text-leaf">
          <Icon path={icons.running} />
        </span>
        <p className="text-lg font-semibold">
          Your timeline starts with your first focus session.
        </p>
        <Link
          to="/"
          className="rounded-full bg-leaf px-5 py-2 text-sm font-semibold text-forest transition hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-leaf"
        >
          Start focusing
        </Link>
      </section>
    );

  return (
    <section className="mt-10">
      <ol aria-label="Timeline" className="space-y-2">
        {days.map((day, dayIndex) => (
          <li key={day.key}>
            <h3 className="mx-auto mb-6 w-fit rounded-full border border-leaf/50 bg-forest/90 px-4 py-1 text-sm font-semibold text-leaf shadow-md shadow-black/30 backdrop-blur">
              {day.label}
            </h3>
            <ol className="space-y-0">
              {day.entries.map((entry, index) => {
                const last =
                  dayIndex === days.length - 1 &&
                  index === day.entries.length - 1;
                const time = headlineTime(entry);
                return (
                  <li key={entry.key} className="relative pb-10 pl-14">
                    {!last && (
                      <span
                        aria-hidden="true"
                        className={`absolute top-11 -bottom-1 left-[19px] w-0.5 rounded-full ${railStyle[entry.kind]}`}
                      />
                    )}
                    <Node entry={entry} />
                    <p className="flex min-h-10 flex-wrap items-center gap-x-3 gap-y-1">
                      <span className="text-lg font-semibold tabular-nums">
                        {time ? <Clock iso={time} /> : 'Just now'}
                      </span>
                      <span
                        className={
                          entry.kind === 'cancelled'
                            ? 'text-parchment/60'
                            : 'text-parchment/90'
                        }
                      >
                        {sentence(entry)}
                      </span>
                    </p>
                    {entry.kind === 'completed' && (
                      <RewardCard entry={entry} onOpen={setOpenCopyId} />
                    )}
                    {entry.kind === 'cancelled' &&
                      minutes(entry.focusedSeconds ?? 0) > 0 && (
                        <CancelledCard entry={entry} />
                      )}
                    {entry.kind === 'running' && <RunningCard entry={entry} />}
                  </li>
                );
              })}
            </ol>
          </li>
        ))}
      </ol>
      <InventoryItemDialog
        entry={openEntry}
        onClose={() => {
          const id = openCopyId;
          setOpenCopyId(null);
          if (id) returnFocus(document.getElementById(`timeline-reward-${id}`));
        }}
      />
    </section>
  );
}
