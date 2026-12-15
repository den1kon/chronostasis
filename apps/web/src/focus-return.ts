// Whether the most recent user input was the keyboard. Updated in the capture
// phase so it is current before any handler that closes a popup runs.
let keyboardLast = false;
if (typeof document !== 'undefined') {
  document.addEventListener(
    'keydown',
    () => {
      keyboardLast = true;
    },
    true,
  );
  document.addEventListener(
    'pointerdown',
    () => {
      keyboardLast = false;
    },
    true,
  );
}

// Moves focus back to the control that opened a popup. After a mouse or touch
// close the focus ring is suppressed (`data-quiet-focus`, see styles.css)
// until focus leaves, so a clicked card does not stay outlined; keyboard users
// keep the ring so they can see where they are.
export function returnFocus(element: HTMLElement | null) {
  if (!element) return;
  if (!keyboardLast) {
    element.setAttribute('data-quiet-focus', '');
    element.addEventListener(
      'blur',
      () => {
        element.removeAttribute('data-quiet-focus');
      },
      {once: true},
    );
  }
  element.focus();
}
