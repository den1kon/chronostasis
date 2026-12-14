import {
  activePauseEndMs,
  remainingMs,
  type SessionPause,
} from '@chronostasis/contracts';
import {useEffect, useState} from 'react';
import {buttonStyle, secondaryButtonStyle} from './gameplay-styles';
import {Sprite} from './sprite';

function clock(totalSeconds: number) {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = String(totalSeconds % 60).padStart(2, '0');
  return {minutes, seconds};
}

// Running session view. All pause state is derived from the pause timestamps
// and the wall clock, so a reload or remount shows the same paused state.
export function FocusTimer({
  deadline,
  pauses,
  chest,
  offline,
  busy,
  claimPending,
  pausePending,
  pauseDisabledReason,
  onClaim,
  onCancel,
  onPause,
}: {
  deadline: number;
  pauses: readonly SessionPause[];
  chest: {name: string; spriteX: number; spriteY: number};
  offline: boolean;
  busy: boolean;
  claimPending: boolean;
  pausePending: boolean;
  pauseDisabledReason: string | null;
  onClaim: () => void;
  onCancel: () => void;
  onPause: () => void;
}) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    // Read the current wall time on each tick so the first tick after waking includes sleep.
    const handle = window.setInterval(() => {
      setNow(Date.now());
    }, 1000);
    return () => {
      window.clearInterval(handle);
    };
  }, []);

  const pauseEnd = activePauseEndMs(pauses, now);
  const remaining = Math.ceil(remainingMs(deadline, now, pauseEnd) / 1000);
  const left = clock(remaining);
  const resume =
    pauseEnd === null ? null : clock(Math.ceil((pauseEnd - now) / 1000));
  const paused = resume !== null;

  return (
    <div className="mt-4">
      <p className="text-sm font-semibold text-leaf">
        {offline ? 'Offline session' : 'Online session'}
      </p>
      <div className="mt-3">
        <Sprite
          sheet="chests"
          x={chest.spriteX}
          y={chest.spriteY}
          label={chest.name}
          scale={6}
        />
      </div>
      <p className="mt-2 text-parchment/80">{chest.name}</p>
      <p
        role="timer"
        aria-label="Focus time remaining"
        className="my-4 text-[clamp(2rem,12vw,4rem)] leading-tight font-bold tabular-nums"
      >
        {String(left.minutes).padStart(2, '0')}:{left.seconds}
      </p>
      {resume && (
        <p className="-mt-2 mb-4 text-sm text-leaf tabular-nums">
          Paused, resumes in {resume.minutes}:{resume.seconds}
        </p>
      )}
      <p className="sr-only" role="status">
        {remaining === 0 && !claimPending
          ? 'Your focus session is ready to claim.'
          : ''}
      </p>
      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          className={buttonStyle}
          disabled={busy || claimPending || remaining > 0}
          onClick={onClaim}
        >
          Claim reward
        </button>
        <button
          type="button"
          className={secondaryButtonStyle}
          disabled={
            busy ||
            pausePending ||
            paused ||
            remaining === 0 ||
            pauseDisabledReason !== null
          }
          onClick={onPause}
        >
          {pausePending ? 'Pausing…' : paused ? 'Paused' : 'Pause'}
        </button>
        <button
          type="button"
          className={secondaryButtonStyle}
          disabled={busy}
          onClick={onCancel}
        >
          Cancel session
        </button>
      </div>
      {pauseDisabledReason && !paused && remaining > 0 && (
        <p className="mt-3 text-sm text-parchment/80">{pauseDisabledReason}</p>
      )}
    </div>
  );
}
