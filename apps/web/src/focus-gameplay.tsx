import {
  isRarityEligibleForDuration,
  sessionDeadlineMs,
} from '@chronostasis/contracts';
import {useState} from 'react';
import {DurationDial} from './duration-dial';
import {returnFocus} from './focus-return';
import {FocusTimer} from './focus-timer';
import {ChestPicker, type ChestStatus} from './chest-picker';
import {buttonStyle, panelStyle, secondaryButtonStyle} from './gameplay-styles';
import {RewardDialog} from './reward-dialog';
import {Sprite} from './sprite';
import {useAccountSync} from './sync-context';
import {localPauses} from './sync-model';
import {useNewReward} from './use-new-reward';

// Shown when a session's chest is missing from the cached catalogue; the
// out-of-range cell renders an empty sprite frame.
const unknownChest = {name: 'Focus chest', spriteX: -1, spriteY: -1};

export function FocusGameplay() {
  const {engine, state} = useAccountSync();
  const {snapshot, pending, localSession, view, online} = state;
  const {catalogue} = snapshot;
  const [selectedChestId, setSelectedChestId] = useState('');
  const [pickerOpen, setPickerOpen] = useState(false);
  const [duration, setDuration] = useState(25);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const chest =
    catalogue.chests.find(entry => entry.id === selectedChestId) ??
    catalogue.chests.find(entry => view.unlockedChestIds.includes(entry.id)) ??
    catalogue.chests[0];
  const plannedDurationSeconds = duration * 60;
  const chestItems = catalogue.items.filter(item =>
    catalogue.chestItems.some(
      entry => entry.chestId === chest?.id && entry.itemId === item.id,
    ),
  );
  const hasEligibleRewards = chestItems.some(({rarity}) =>
    isRarityEligibleForDuration(rarity, plannedDurationSeconds),
  );
  const canonicallyUnlocked = snapshot.userChests.some(
    entry => entry.chestId === chest?.id,
  );
  const purchasePending = pending.some(
    op => op.type === 'buy_chest' && op.chestId === chest?.id,
  );
  // Card status in the chest picker, using the same rules as the form below.
  const chestStatus = (chestId: string): ChestStatus => {
    if (snapshot.userChests.some(entry => entry.chestId === chestId))
      return 'unlocked';
    if (pending.some(op => op.type === 'buy_chest' && op.chestId === chestId))
      return 'pending';
    const price =
      catalogue.chests.find(entry => entry.id === chestId)?.price ?? 0;
    return {price, affordable: view.coins >= price};
  };
  const running = snapshot.sessions.find(
    session => session.origin === 'online' && session.status === 'running',
  );
  const pendingStart = pending.some(op => op.type === 'start_session');
  const pendingFinish = pending.find(
    op =>
      (op.type === 'claim_reward' || op.type === 'cancel_session') &&
      op.sessionId === running?.id,
  );
  const earlyClaim =
    pendingFinish?.type === 'claim_reward' &&
    state.outcomes.some(
      outcome =>
        outcome.operationId === pendingFinish.operationId &&
        outcome.status === 'rejected' &&
        outcome.retryable &&
        outcome.code === 'session_too_early',
    );
  const offlineClaimPending = pending.some(
    op => op.type === 'offline_session_claim',
  );

  // A queued online finish frees the offline timer. New online starts wait for reconciliation.
  const activeOnline =
    !pendingFinish || (earlyClaim && online) ? running : undefined;
  const active = localSession ?? activeOnline;
  const activeId = localSession?.sessionId ?? activeOnline?.id;
  const activePauses = localSession
    ? localPauses(localSession)
    : snapshot.sessionPauses.filter(pause => pause.sessionId === activeId);
  const pausePending = pending.some(
    op => op.type === 'pause_session' && op.sessionId === activeId,
  );
  const startAllowed =
    hasEligibleRewards &&
    (online
      ? canonicallyUnlocked && !pendingFinish && !offlineClaimPending
      : Boolean(chest && view.unlockedChestIds.includes(chest.id)));

  // Provisional items follow durable queue order and carry device timestamps.
  const lastReward =
    view.items.findLast(item => item.pending) ??
    view.items.reduce<(typeof view.items)[number] | undefined>(
      (latest, item) =>
        item.sessionId && (!latest || item.receivedAt >= latest.receivedAt)
          ? item
          : latest,
      undefined,
    );

  // Sessions claimed from this page; only their rewards open the popup.
  const [claimedSessionIds, setClaimedSessionIds] = useState<
    ReadonlySet<string>
  >(() => new Set());
  const [newReward, dismissReward] = useNewReward(
    lastReward,
    claimedSessionIds,
  );

  function perform(action: () => Promise<void>) {
    setActionError(null);
    setBusy(true);
    void action()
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

  function start() {
    if (!chest || !startAllowed) return;
    perform(() =>
      online
        ? engine.submitOperation({
            type: 'start_session',
            operationId: crypto.randomUUID(),
            sessionId: crypto.randomUUID(),
            chestId: chest.id,
            plannedDurationSeconds,
          })
        : engine.startOfflineSession(chest.id, plannedDurationSeconds),
    );
  }

  // Online pauses are stamped by the server, so they need a connection;
  // a queued offline pause would start late.
  function pause(sessionId: string) {
    perform(() =>
      localSession?.sessionId === sessionId
        ? engine.pauseOfflineSession(sessionId)
        : engine.submitOperation({
            type: 'pause_session',
            operationId: crypto.randomUUID(),
            sessionId,
          }),
    );
  }

  function finish(type: 'claim_reward' | 'cancel_session', sessionId: string) {
    if (type === 'claim_reward')
      setClaimedSessionIds(previous => new Set(previous).add(sessionId));
    perform(() => {
      if (localSession?.sessionId !== sessionId) {
        return engine.submitOperation({
          type,
          operationId: crypto.randomUUID(),
          sessionId,
        });
      }
      return type === 'claim_reward'
        ? engine.completeOfflineSession(sessionId)
        : engine.cancelOfflineSession(sessionId);
    });
  }

  return (
    <>
      <section aria-labelledby="focus-heading" className={panelStyle}>
        <h2
          id="focus-heading"
          tabIndex={-1}
          className="text-2xl font-semibold focus:outline-none"
        >
          {active ? 'Your focus session' : 'Your next focus session'}
        </h2>
        {pendingStart && (
          <p role="status" className="mt-4 text-leaf">
            Start pending
          </p>
        )}
        {pendingFinish && (
          <p role="status" className="mt-4 text-leaf">
            {pendingFinish.type === 'claim_reward'
              ? 'Reward pending'
              : 'Cancellation pending'}
          </p>
        )}
        {earlyClaim && running && (localSession || !online) && (
          <button
            type="button"
            className={secondaryButtonStyle}
            disabled={busy}
            onClick={() => {
              finish('cancel_session', running.id);
            }}
          >
            Cancel online session
          </button>
        )}
        {active && activeId ? (
          <FocusTimer
            key={activeId}
            deadline={sessionDeadlineMs(active, activePauses)}
            pauses={activePauses}
            pausePending={pausePending}
            pauseDisabledReason={
              !localSession && !online
                ? 'Connect to pause an online session.'
                : null
            }
            onPause={() => {
              pause(activeId);
            }}
            chest={
              catalogue.chests.find(entry => entry.id === active.chestId) ??
              unknownChest
            }
            offline={Boolean(localSession)}
            busy={busy}
            claimPending={!localSession && earlyClaim}
            onClaim={() => {
              finish('claim_reward', activeId);
            }}
            onCancel={() => {
              finish('cancel_session', activeId);
            }}
          />
        ) : (
          !pendingStart &&
          !(online && pendingFinish) && (
            <div className="mt-5 space-y-5">
              <p className="text-sm font-semibold text-leaf">
                {view.coins} coins
              </p>
              {chest ? (
                <>
                  <div className="flex flex-wrap items-center gap-3">
                    {canonicallyUnlocked ? (
                      <p className="text-sm text-leaf">Unlocked</p>
                    ) : purchasePending ? (
                      <p role="status" className="text-sm text-leaf">
                        Purchase pending
                      </p>
                    ) : (
                      <>
                        <p className="text-sm text-parchment/80">
                          {chest.price === 0
                            ? 'Free'
                            : `${String(chest.price)} coins to unlock`}
                        </p>
                        <button
                          type="button"
                          className={secondaryButtonStyle}
                          disabled={busy || view.coins < chest.price}
                          onClick={() => {
                            perform(() =>
                              engine.submitOperation({
                                type: 'buy_chest',
                                chestId: chest.id,
                                operationId: crypto.randomUUID(),
                              }),
                            );
                          }}
                        >
                          Unlock chest
                        </button>
                      </>
                    )}
                  </div>
                  <DurationDial
                    value={duration}
                    onChange={setDuration}
                    describedBy={
                      hasEligibleRewards
                        ? undefined
                        : 'focus-reward-eligibility'
                    }
                  >
                    {/* Pointer shortcut only; "Change chest" is the accessible path. */}
                    <button
                      type="button"
                      tabIndex={-1}
                      aria-hidden="true"
                      title="Change chest"
                      className="pointer-events-auto cursor-pointer rounded-xl p-1 transition hover:scale-110 hover:drop-shadow-[0_0_10px_rgba(192,215,160,0.7)]"
                      onClick={() => {
                        setPickerOpen(true);
                      }}
                    >
                      <Sprite
                        sheet="chests"
                        x={chest.spriteX}
                        y={chest.spriteY}
                        label={chest.name}
                        scale={5}
                      />
                    </button>
                  </DurationDial>
                  <div className="flex flex-wrap items-center justify-center gap-3">
                    <p className="font-semibold">{chest.name}</p>
                    <button
                      id="change-chest"
                      type="button"
                      className={secondaryButtonStyle}
                      onClick={() => {
                        setPickerOpen(true);
                      }}
                    >
                      Change chest
                    </button>
                  </div>
                  <ChestPicker
                    open={pickerOpen}
                    chests={catalogue.chests}
                    items={catalogue.items}
                    chestItems={catalogue.chestItems}
                    selectedId={chest.id}
                    statusOf={chestStatus}
                    onSelect={setSelectedChestId}
                    onClose={() => {
                      setPickerOpen(false);
                      returnFocus(document.getElementById('change-chest'));
                    }}
                  />
                  {!hasEligibleRewards && (
                    <p
                      id="focus-reward-eligibility"
                      className="text-sm text-leaf"
                    >
                      {chestItems.length
                        ? 'Mythic rewards require at least 1 hour.'
                        : 'This chest has no eligible rewards.'}
                    </p>
                  )}
                  {online && offlineClaimPending && (
                    <p role="status" className="text-sm text-leaf">
                      Sync your offline reward before starting online.
                    </p>
                  )}
                  <button
                    type="button"
                    className={buttonStyle}
                    disabled={busy || !startAllowed}
                    onClick={start}
                  >
                    Start focus
                  </button>
                </>
              ) : (
                <p>No chests are available.</p>
              )}
            </div>
          )
        )}
        {actionError && (
          <p role="alert" className="mt-4 text-parchment/85">
            {actionError}
          </p>
        )}
      </section>
      <RewardDialog
        item={newReward}
        catalogueItem={catalogue.items.find(
          entry => entry.id === newReward?.itemId,
        )}
        onClose={() => {
          dismissReward();
          returnFocus(document.getElementById('focus-heading'));
        }}
      />
    </>
  );
}
