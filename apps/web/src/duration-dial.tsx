import {
  useRef,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from 'react';
import {
  angleToMinutes,
  MAX_MINUTES,
  minutesToAngle,
  MIN_MINUTES,
  MYTHIC_MINUTES,
  stepMinutes,
} from './duration-dial-model';

const SIZE = 200;
const CENTRE = SIZE / 2;
const RADIUS = 84;
const TRACK_WIDTH = 12;
const INNER_HIT_RADIUS = RADIUS - TRACK_WIDTH * 2;

function pointOnRing(angle: number, radius = RADIUS) {
  const radians = (angle * Math.PI) / 180;
  return {
    x: CENTRE + radius * Math.sin(radians),
    y: CENTRE - radius * Math.cos(radians),
  };
}

function arcPath(angle: number) {
  const start = pointOnRing(0);
  const end = pointOnRing(angle);
  const largeArc = angle > 180 ? 1 : 0;
  return `M ${String(start.x)} ${String(start.y)} A ${String(RADIUS)} ${String(RADIUS)} 0 ${String(largeArc)} 1 ${String(end.x)} ${String(end.y)}`;
}

// Circular duration picker. The ring spans 15–180 minutes over one turn and
// the centre shows `children` (the chest) above the chosen minutes.
export function DurationDial({
  value,
  onChange,
  describedBy,
  children,
}: {
  value: number;
  onChange: (minutes: number) => void;
  describedBy?: string | undefined;
  children?: ReactNode;
}) {
  const dragging = useRef(false);
  const angle = minutesToAngle(value);
  const handle = pointOnRing(angle);
  const mythicInner = pointOnRing(minutesToAngle(MYTHIC_MINUTES), RADIUS - 10);
  const mythicOuter = pointOnRing(minutesToAngle(MYTHIC_MINUTES), RADIUS + 10);
  const mythicLabel = pointOnRing(minutesToAngle(MYTHIC_MINUTES), RADIUS - 26);

  function pointerAngle(event: PointerEvent<SVGSVGElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    const dx = event.clientX - (rect.left + rect.width / 2);
    const dy = event.clientY - (rect.top + rect.height / 2);
    return (Math.atan2(dx, -dy) * 180) / Math.PI;
  }

  function onPointerDown(event: PointerEvent<SVGSVGElement>) {
    // Only the ring responds; presses on the chest and minutes in the centre
    // must not change the duration.
    const rect = event.currentTarget.getBoundingClientRect();
    const scale = SIZE / rect.width;
    const distance =
      Math.hypot(
        event.clientX - (rect.left + rect.width / 2),
        event.clientY - (rect.top + rect.height / 2),
      ) * scale;
    if (distance < INNER_HIT_RADIUS) return;
    dragging.current = true;
    event.currentTarget.setPointerCapture(event.pointerId);
    onChange(angleToMinutes(pointerAngle(event)));
  }

  function onPointerMove(event: PointerEvent<SVGSVGElement>) {
    if (!dragging.current) return;
    const next = angleToMinutes(pointerAngle(event), value);
    if (next !== value) onChange(next);
  }

  function onPointerEnd() {
    dragging.current = false;
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const next = stepMinutes(value, event.key);
    if (next === null) return;
    event.preventDefault();
    if (next !== value) onChange(next);
  }

  return (
    <div
      role="slider"
      tabIndex={0}
      aria-label="Duration"
      aria-valuemin={MIN_MINUTES}
      aria-valuemax={MAX_MINUTES}
      aria-valuenow={value}
      aria-valuetext={`${String(value)} minutes`}
      aria-describedby={describedBy}
      onKeyDown={onKeyDown}
      className="relative mx-auto aspect-square w-full max-w-60 rounded-full focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-leaf"
    >
      <svg
        viewBox={`0 0 ${String(SIZE)} ${String(SIZE)}`}
        className="size-full cursor-pointer touch-none select-none"
        aria-hidden="true"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
      >
        <circle
          cx={CENTRE}
          cy={CENTRE}
          r={RADIUS}
          fill="none"
          strokeWidth={TRACK_WIDTH}
          className="stroke-outline/50"
        />
        {angle >= 360 ? (
          <circle
            cx={CENTRE}
            cy={CENTRE}
            r={RADIUS}
            fill="none"
            strokeWidth={TRACK_WIDTH}
            className="stroke-leaf"
          />
        ) : (
          angle > 0 && (
            <path
              d={arcPath(angle)}
              fill="none"
              strokeWidth={TRACK_WIDTH}
              strokeLinecap="round"
              className="stroke-leaf"
            />
          )
        )}
        <line
          x1={mythicInner.x}
          y1={mythicInner.y}
          x2={mythicOuter.x}
          y2={mythicOuter.y}
          strokeWidth={2}
          className="stroke-parchment"
        />
        <text
          x={mythicLabel.x}
          y={mythicLabel.y}
          textAnchor="middle"
          dominantBaseline="middle"
          fontSize={9}
          className="fill-parchment/80"
        >
          Mythic
        </text>
        <circle
          cx={handle.x}
          cy={handle.y}
          r={TRACK_WIDTH - 2}
          strokeWidth={3}
          className="fill-parchment stroke-forest"
        />
      </svg>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-1">
        {children}
        <span className="text-lg font-bold tabular-nums">{value} min</span>
      </div>
    </div>
  );
}
