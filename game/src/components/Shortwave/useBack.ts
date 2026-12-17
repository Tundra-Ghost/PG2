import { useLayoutEffect, useRef } from 'react';

// This native dialog sits above an already open receiver. Own precisely
// one history entry for the whole broadcast, including its pause overlays.
export function useBack(exit: () => void, back: () => void) {
  const dialog = useRef<HTMLDialogElement>(null);
  const callbacks = useRef({ exit, back });
  callbacks.current = { exit, back };
  const leave = useRef(() => {});
  useLayoutEffect(() => {
    const root = dialog.current!;
    const own = 'rooftop';
    let closing = false;
    const push = () => {
      try {
        if (history.state?.shortwave !== own)
          history.pushState({ ...history.state, shortwave: own }, '', location.href);
      } catch {
        // The hardware Back key is not available in some embedded clients.
      }
    };
    root.showModal();
    push();
    const request = () => {
      if (!closing) callbacks.current.back();
    };
    const onPop = (e: PopStateEvent) => {
      e.stopImmediatePropagation();
      if (closing) {
        callbacks.current.exit();
        return;
      }
      push();
      request();
    };
    const cancel = (e: Event) => {
      e.preventDefault();
      e.stopPropagation();
      request();
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (!e.repeat) request();
    };
    leave.current = () => {
      if (closing) return;
      closing = true;
      if (history.state?.shortwave === own) history.back();
      else callbacks.current.exit();
    };
    window.addEventListener('keydown', escape, true);
    window.addEventListener('popstate', onPop, true);
    root.addEventListener('cancel', cancel);
    return () => {
      window.removeEventListener('keydown', escape, true);
      window.removeEventListener('popstate', onPop, true);
      root.removeEventListener('cancel', cancel);
      root.close();
    };
  }, []);
  return { dialog, leave: () => leave.current() };
}
