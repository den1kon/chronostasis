// Round × button for popups. The cross is a centred SVG rather than a text
// glyph, so it sits exactly in the middle of the button and its focus ring.
export function CloseButton({onClick}: {onClick: () => void}) {
  return (
    <button
      type="button"
      aria-label="Close"
      onClick={onClick}
      className="grid size-9 shrink-0 place-items-center rounded-full text-parchment/70 transition hover:bg-parchment/10 hover:text-parchment focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-leaf"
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
