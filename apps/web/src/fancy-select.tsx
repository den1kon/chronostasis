import {useEffect, useId, useRef, useState, type KeyboardEvent} from 'react';

export type FancyOption<T extends string> = {
  value: T;
  label: string;
  icon?: string;
};

// Styled single-choice dropdown following the WAI-ARIA "select-only combobox"
// pattern: the trigger keeps focus and points at the active option through
// aria-activedescendant. Click, arrows, Home/End, Enter/Space and Escape work,
// and a press outside closes the list without changing the value.
export function FancySelect<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: readonly FancyOption<T>[];
  onChange: (value: T) => void;
}) {
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const selectedIndex = Math.max(
    0,
    options.findIndex(option => option.value === value),
  );
  const [active, setActive] = useState(selectedIndex);
  const current = options[selectedIndex];

  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', outside);
    return () => {
      document.removeEventListener('pointerdown', outside);
    };
  }, [open]);

  const show = () => {
    setActive(selectedIndex);
    setOpen(true);
  };
  const choose = (index: number) => {
    const option = options[index];
    if (option) onChange(option.value);
    setOpen(false);
    trigger.current?.focus();
  };

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const last = options.length - 1;
    if (!open) {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(event.key)) {
        event.preventDefault();
        show();
      }
      return;
    }
    const moves: Record<string, number> = {
      ArrowDown: Math.min(last, active + 1),
      ArrowUp: Math.max(0, active - 1),
      Home: 0,
      End: last,
    };
    const move = moves[event.key];
    if (move !== undefined) {
      event.preventDefault();
      setActive(move);
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      choose(active);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      setOpen(false);
    } else if (event.key === 'Tab') {
      setOpen(false);
    }
  }

  return (
    <div ref={root} className="relative">
      <div
        ref={trigger}
        role="combobox"
        tabIndex={0}
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={`${id}-list`}
        aria-activedescendant={open ? `${id}-${String(active)}` : undefined}
        onClick={() => {
          if (open) setOpen(false);
          else show();
        }}
        onKeyDown={onKeyDown}
        className="flex min-w-40 cursor-pointer items-center gap-2 rounded-xl border border-outline bg-gradient-to-b from-parchment/10 to-parchment/0 px-3 py-2 text-sm font-semibold text-parchment shadow-sm transition select-none hover:border-leaf/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-leaf"
      >
        <span className="text-parchment/60">{label}:</span>
        {current?.icon && <span aria-hidden="true">{current.icon}</span>}
        <span>{current?.label}</span>
        <svg
          viewBox="0 0 16 16"
          aria-hidden="true"
          className={`ml-auto size-4 transition ${open ? 'rotate-180' : ''}`}
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M4 6l4 4 4-4" />
        </svg>
      </div>
      {open && (
        <ul
          id={`${id}-list`}
          role="listbox"
          aria-label={label}
          className="absolute right-0 z-20 mt-2 min-w-full overflow-hidden rounded-xl border border-outline bg-forest p-1 shadow-xl shadow-black/40"
        >
          {options.map((option, index) => {
            const selected = option.value === value;
            return (
              <li
                key={option.value}
                id={`${id}-${String(index)}`}
                role="option"
                aria-selected={selected}
                onPointerEnter={() => {
                  setActive(index);
                }}
                onClick={() => {
                  choose(index);
                }}
                className={`flex cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-sm ${
                  index === active ? 'bg-parchment/10' : ''
                } ${selected ? 'font-semibold text-leaf' : 'text-parchment'}`}
              >
                {option.icon && <span aria-hidden="true">{option.icon}</span>}
                <span className="flex-1">{option.label}</span>
                {selected && (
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
                    <path d="M3 8.5l3 3 7-7" />
                  </svg>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
