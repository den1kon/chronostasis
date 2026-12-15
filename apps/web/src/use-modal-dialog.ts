import {
  useEffect,
  useRef,
  type MouseEvent,
  type PointerEvent,
  type SyntheticEvent,
} from 'react';

// Whether a pointer position lies outside the dialog's own box, i.e. on the
// ::backdrop. Backdrop presses target the <dialog> element itself, but so do
// presses on its padding, hence the rectangle check.
function onBackdrop(dialog: HTMLDialogElement, x: number, y: number) {
  const box = dialog.getBoundingClientRect();
  return x < box.left || x > box.right || y < box.top || y > box.bottom;
}

// Shared behaviour for the app's native modal popups. It opens the <dialog>
// with showModal() while `open` is true, focuses the dialog itself, and closes it on Escape, on `close()`,
// or on a press that both starts and ends on the backdrop (a drag that starts
// inside, such as selecting text, does not close it). The native dialog is
// closed before onClose runs: while it is open the rest of the page is inert,
// so the caller could not move focus back out of it.
export function useModalDialog(open: boolean, onClose: () => void) {
  const ref = useRef<HTMLDialogElement>(null);
  const pressStartedOnBackdrop = useRef(false);

  useEffect(() => {
    const element = ref.current;
    if (open && element && !element.open) {
      element.showModal();
      // showModal() focuses the first focusable child (the × button), which
      // would show a focus ring as soon as the popup opens. Focus the dialog
      // itself instead: screen readers still announce its title and Tab
      // still reaches the controls.
      element.focus();
    }
  }, [open]);

  const close = () => {
    ref.current?.close();
    onClose();
  };

  const dialogProps = {
    tabIndex: -1,
    onCancel: (event: SyntheticEvent<HTMLDialogElement>) => {
      event.preventDefault();
      close();
    },
    onPointerDown: (event: PointerEvent<HTMLDialogElement>) => {
      pressStartedOnBackdrop.current =
        event.target === event.currentTarget &&
        onBackdrop(event.currentTarget, event.clientX, event.clientY);
    },
    onClick: (event: MouseEvent<HTMLDialogElement>) => {
      const started = pressStartedOnBackdrop.current;
      pressStartedOnBackdrop.current = false;
      if (
        started &&
        event.target === event.currentTarget &&
        onBackdrop(event.currentTarget, event.clientX, event.clientY)
      )
        close();
    },
  };

  return {ref, close, dialogProps};
}
