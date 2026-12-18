import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { trapTab } from '../../a11y/useModalSheet';
import { playPageTurn } from '../../sound';
import { useWall } from './wallStore';
import { tint, type Print } from './prints';
import s from './Trace.module.css';

const Studio = lazy(() => import('./Studio'));
type Start = Print | 'wall';
type Props = { id: Start; label: string; flip?: Print };

export function Trace({ id, label, flip }: Props) {
  const wall = useWall();
  const trigger = useRef<HTMLButtonElement>(null);
  const [active, open] = useState(false);
  const closing = useRef(false);
  const pushed = useRef(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const done = id !== 'wall' && wall.ink.has(id) && (!flip || wall.ink.has(flip));
  const restore = () => {
    pushed.current = closing.current = false;
    open(false);
    trigger.current?.focus({ preventScroll: true });
  };
  useEffect(() => {
    if (!active) return;
    const sheet = dialog.current;
    // A native sheet keeps the original editor, card scroll and unsaved
    // selections intact. Back belongs to this sheet before any outer sheet.
    const popped = (e: PopStateEvent) => {
      if (pushed.current && location.href === address) e.stopImmediatePropagation();
      sheet?.close();
      restore();
    };
    const address = location.href;
    sheet?.showModal();
    // A selected answer or scene control may unmount after a click.
    // Escape still belongs to this sheet even if focus fell back to body.
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        close();
      } else if (e.key === 'Tab' && sheet) {
        e.stopImmediatePropagation();
        trapTab(e, sheet);
      }
    };
    window.addEventListener('keydown', key, true);
    window.addEventListener('popstate', popped, true);
    return () => {
      window.removeEventListener('keydown', key, true);
      window.removeEventListener('popstate', popped, true);
      sheet?.close();
    };
  }, [active]);

  function inspect() {
    if (active) return;
    playPageTurn();
    try {
      if (history.state?.inkPrint !== id)
        history.pushState({ ...history.state, inkPrint: id }, '', location.href);
      pushed.current = true;
    } catch {
      /* file and embedded browsers can restrict history. */
    }
    open(true);
  }
  function close() {
    if (closing.current) return;
    if (pushed.current && history.state?.inkPrint === id) {
      closing.current = true;
      history.back();
      return;
    }
    dialog.current?.close();
    restore();
  }
  if (id === 'wall' && !wall.ink.size) return null;
  return (
    <>
      <button
        type="button"
        className={s.trace}
        data-ink={id === 'wall' ? 'wall' : tint(id)}
        aria-haspopup="dialog"
        ref={trigger}
        onClick={inspect}
      >
        <svg viewBox="0 0 52 36" aria-hidden="true" width="42" height="30">
          <path
            fill="currentColor"
            d="M4 13q5 3 11 3l-5-4 10 4q6 1 14-3c-6-17 13-12 10-6l6 3-7 2q1 3-1 7l5 4-10-1-2 3-3-1-2 10-2-9-10-1-3 5 1-6-6-4zM6 28l7-1-3 1zM2 5l4 3-3 2zM43 24l2 4-4 1z"
          />
          <circle cx="40" cy="7" r="1.4" fill="#16172c" />
          <path d="M16 18q10 7 18-2" stroke="#241d34" strokeWidth="1.7" fill="none" />
        </svg>
        {label}
        {done && <span aria-label="Printed">✓</span>}
      </button>
      {active &&
        createPortal(
          <dialog
            aria-label="The painters’ workshop"
            aria-modal="true"
            ref={dialog}
            className={s.dialog}
            onClick={(e) => e.stopPropagation()}
            onPointerDown={(e) => e.stopPropagation()}
            onCancel={(e) => {
              e.preventDefault();
              close();
            }}
            onKeyDown={(e) => e.stopPropagation()}
          >
            <Suspense
              fallback={
                <button type="button" className={s.back} onClick={close}>
                  Loading the print · Back
                </button>
              }
            >
              <Studio id={id} flip={flip} close={close} />
            </Suspense>
          </dialog>,
          document.body,
        )}
    </>
  );
}

const stains: Record<string, Print> = {
  'MOD-A011': 'portal',
  'MOD-A016': 'gerald',
  'MOD-A003': 'vent',
  'MOD-A009': 'birds',
};
export function InkRun({ card }: { card: string }) {
  const id = stains[card];
  return id ? <Trace id={id} label="Inspect the ink" /> : null;
}
