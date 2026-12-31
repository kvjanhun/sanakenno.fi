import { useEffect, useRef, type MouseEvent, type SyntheticEvent } from 'react';

function isWithin(element: Element, { clientX, clientY }: MouseEvent): boolean {
  const { left, right, top, bottom } = element.getBoundingClientRect();
  return clientX > left && clientX < right && clientY > top && clientY < bottom;
}

/**
 * Show a native `<dialog>` as a modal while `open` is truthy, restore focus to the opener on
 * close, and call `onClose` on a backdrop click. A new `open` value reopens the dialog.
 */
export function useModalDialog(open: unknown, onClose: () => void) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const pointerDownTargetRef = useRef<EventTarget | null>(null);

  // `onClose` stays out of the dependencies: parents re-render every second, which would
  // reopen the dialog and steal focus.
  useEffect(() => {
    if (!open) return;
    const dialog = dialogRef.current;
    if (!dialog) return;

    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    if (!dialog.open) {
      dialog.showModal();
    }
    dialog.focus({ preventScroll: true });

    return () => {
      if (dialog.open) {
        dialog.close();
      }
      if (opener && document.contains(opener)) {
        opener.focus({ preventScroll: true });
      }
    };
  }, [open]);

  const rememberPressTarget = (e: SyntheticEvent) => {
    pointerDownTargetRef.current = e.target;
  };

  // A drag that starts inside the dialog and ends on the backdrop must not close it, nor a press on
  // the dialog's own padding, which has the same target as the backdrop.
  const backdropProps = {
    onPointerDown: rememberPressTarget,
    onMouseDown: rememberPressTarget,
    onClick: (e: MouseEvent) => {
      const startedInside =
        pointerDownTargetRef.current !== null && pointerDownTargetRef.current !== e.currentTarget;
      pointerDownTargetRef.current = null;
      if (e.target === e.currentTarget && !startedInside && !isWithin(e.currentTarget, e)) {
        onClose();
      }
    },
  };

  return { dialogRef, backdropProps };
}
