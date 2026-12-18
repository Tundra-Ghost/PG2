import { lazy, Suspense, useEffect, useRef, useState, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { Projector } from 'lucide-react';
import { trapTab } from '../../a11y/useModalSheet';
import { playClick } from '../../sound';
import s from './Door.module.css';

const Matinee = lazy(() => import('./Matinee'));

type Props = {
  letters?: number[];
  anchor?: RefObject<HTMLButtonElement>;
  cover?: (value: boolean) => void;
  className?: string;
  flat?: boolean;
};

export function Door({ letters, anchor, cover, className, flat }: Props) {
  const entry = useRef<HTMLButtonElement>(null);
  const trigger = anchor ?? entry;
  const dialog = useRef<HTMLDialogElement>(null);
  const [active, set] = useState(false);
  const pushed = useRef(false);
  const closing = useRef(false);
  function enter() {
    if (active) return;
    playClick();
    try {
      if (!history.state?.matinee) history.pushState({ ...history.state, matinee: true }, '', location.href);
      pushed.current = true;
    } catch {
      /* Some local-file browsers block history. */
    }
    cover?.(true);
    set(true);
  }
  function restore() {
    dialog.current?.close();
    pushed.current = closing.current = false;
    set(false);
    cover?.(false);
    trigger.current?.focus({ preventScroll: true });
  }
  function close() {
    if (closing.current) return;
    if (pushed.current && history.state?.matinee) {
      closing.current = true;
      history.back();
    } else restore();
  }
  useEffect(() => {
    if (!active) return;
    const panel = dialog.current!;
    const address = location.href;
    panel.showModal();
    const pop = (e: PopStateEvent) => {
      if (pushed.current && location.href === address) e.stopImmediatePropagation();
      restore();
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        close();
      } else if (e.key === 'Tab') {
        e.stopImmediatePropagation();
        trapTab(e, panel);
      }
    };
    window.addEventListener('popstate', pop, true);
    window.addEventListener('keydown', key, true);
    return () => {
      window.removeEventListener('popstate', pop, true);
      window.removeEventListener('keydown', key, true);
      panel.close();
    };
  }, [active]);
  return (
    <>
      <button
        type="button"
        className={className ?? s.stub}
        ref={trigger}
        aria-label="Inspect the projector"
        data-flat={flat || undefined}
        aria-haspopup="dialog"
        onClick={enter}
      >
        {(flat || letters) && <Projector aria-hidden />}
        {letters && 'A film ticket in the envelope'}
      </button>
      {active &&
        createPortal(
          <dialog
            aria-label="The lantern cinema"
            className={s.curtain}
            ref={dialog}
            onCancel={(e) => {
              e.preventDefault();
              close();
            }}
            onClick={(e) => e.stopPropagation()}
            onPointerDown={(e) => e.stopPropagation()}
          >
            <Suspense
              fallback={
                <button className={s.stub} onClick={close}>
                  Opening the cinema… · Cancel
                </button>
              }
            >
              <Matinee letters={letters} close={close} />
            </Suspense>
          </dialog>,
          document.body,
        )}
    </>
  );
}
