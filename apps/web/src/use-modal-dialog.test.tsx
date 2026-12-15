// @vitest-environment jsdom
import {cleanup, fireEvent, render, screen} from '@testing-library/react';
import {afterEach, describe, expect, it, vi} from 'vitest';
import {useModalDialog} from './use-modal-dialog';

afterEach(cleanup);

function Modal({onClose}: {onClose: () => void}) {
  const {ref, close, dialogProps} = useModalDialog(true, onClose);
  return (
    <dialog ref={ref} aria-label="Test modal" {...dialogProps}>
      <p>Body text</p>
      <button type="button" onClick={close}>
        Done
      </button>
    </dialog>
  );
}

// jsdom lays nothing out, so give the dialog box a real rectangle.
function placeDialog() {
  const dialog = screen.getByRole('dialog', {name: 'Test modal'});
  dialog.getBoundingClientRect = () =>
    ({left: 100, top: 100, right: 300, bottom: 300}) as DOMRect;
  return dialog;
}

const outside = {clientX: 20, clientY: 20};
const inside = {clientX: 150, clientY: 150};

describe('useModalDialog', () => {
  it('opens as a modal with focus on the dialog, not its first button', () => {
    render(<Modal onClose={() => {}} />);
    const dialog = placeDialog();
    expect(dialog.hasAttribute('open')).toBe(true);
    expect(document.activeElement).toBe(dialog);
  });

  it('closes on a press that starts and ends outside the dialog box', () => {
    const onClose = vi.fn();
    render(<Modal onClose={onClose} />);
    const dialog = placeDialog();
    fireEvent.pointerDown(dialog, outside);
    fireEvent.click(dialog, outside);
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(dialog.hasAttribute('open')).toBe(false);
  });

  it('stays open for clicks inside the dialog box, including its padding', () => {
    const onClose = vi.fn();
    render(<Modal onClose={onClose} />);
    const dialog = placeDialog();
    fireEvent.pointerDown(dialog, inside);
    fireEvent.click(dialog, inside);
    fireEvent.pointerDown(screen.getByText('Body text'), inside);
    fireEvent.click(screen.getByText('Body text'), inside);
    expect(onClose).not.toHaveBeenCalled();
  });

  it('stays open when a press starts inside and is released outside', () => {
    const onClose = vi.fn();
    render(<Modal onClose={onClose} />);
    const dialog = placeDialog();
    fireEvent.pointerDown(screen.getByText('Body text'), inside);
    fireEvent.click(dialog, outside);
    expect(onClose).not.toHaveBeenCalled();
  });

  it('closes with Escape and with its own close action', () => {
    const onClose = vi.fn();
    render(<Modal onClose={onClose} />);
    const dialog = placeDialog();
    fireEvent(dialog, new Event('cancel', {cancelable: true}));
    expect(onClose).toHaveBeenCalledTimes(1);
    cleanup();
    render(<Modal onClose={onClose} />);
    fireEvent.click(screen.getByRole('button', {name: 'Done'}));
    expect(onClose).toHaveBeenCalledTimes(2);
  });
});
