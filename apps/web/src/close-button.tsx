// Round × button for popups. The cross is a centred SVG rather than a text
// glyph, so it sits exactly in the middle of the button. Keyboard focus shows
// a soft fill and a thin ring hugging the circle instead of an offset outline.
export function CloseButton({onClick}: {onClick: () => void}) {
  return (
    <button
      type="button"
      aria-label="Close"
      onClick={onClick}
      className="grid size-8 shrink-0 place-items-center rounded-full text-parchment/70 transition hover:bg-parchment/10 hover:text-parchment focus-visible:bg-parchment/15 focus-visible:text-parchment focus-visible:ring-2 focus-visible:ring-leaf/60 focus-visible:outline-none"
    >
      <svg
        viewBox="0 0 16 16"
        className="size-4"
        aria-hidden="true"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      >
        <path d="M3 3l10 10M13 3L3 13" />
      </svg>
    </button>
  );
}
