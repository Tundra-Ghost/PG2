import { useState, useEffect, useRef, useLayoutEffect } from 'react';
import { createPortal } from 'react-dom';
import { RadioTower } from 'lucide-react';
import type { Battle } from '../Roost/types';
import { air, stations } from './frequencies';
import { ledger, useLog } from './ledger';
import s from './Signal.module.css';

type Panel = (typeof import('./Studio'))['default'];
export function Signal({ battle }: { battle?: Battle }) {
  const entries = useLog();
  const [fresh] = useState(() => (battle ? air(battle).filter((item) => !entries.has(item.id)) : []));
  const [open, show] = useState(false);
  const returning = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDialogElement>(null);
  const historyEntry = useRef(false);
  const closing = useRef(false);
  const [Studio, setStudio] = useState<Panel>();
  const [failed, fail] = useState(false);
  useEffect(() => {
    if (fresh.length) ledger.add(...fresh.map((s) => s.id));
  }, [fresh]);
  useEffect(() => {
    if (!open || Studio) return;
    let active = true;
    import('./Studio')
      .then((m) => {
        if (active) setStudio(() => m.default);
      })
      .catch(() => {
        if (active) fail(true);
      });
    return () => {
      active = false;
    };
  }, [open, Studio]);
  useLayoutEffect(() => {
    if (!open) return;
    const dialog = panel.current;
    dialog?.showModal();
    const back = (event: PopStateEvent) => {
      // The game adds one entry above the receiver. A hardware Back aimed
      // at that game can reach this listener before its own popstate hook.
      if (event.state?.receiver || document.querySelector('[data-shortwave][open]')) return;
      historyEntry.current = false;
      show(false);
    };
    window.addEventListener('popstate', back);
    return () => {
      window.removeEventListener('popstate', back);
      dialog?.close();
      returning.current?.focus({ preventScroll: true });
    };
  }, [open]);
  if (battle ? !fresh.length : !stations.some(({ id }) => entries.has(id))) return null;
  function listen() {
    if (open) return;
    try {
      history.pushState({ ...history.state, receiver: true }, '', location.href);
      historyEntry.current = true;
    } catch {
      /* standalone */
    }
    closing.current = false;
    fail(false);
    show(true);
  }
  function close() {
    if (closing.current) return;
    closing.current = true;
    if (historyEntry.current && history.state?.receiver) history.back();
    else show(false);
  }
  return (
    <>
      <button ref={returning} type="button" className={s.signal} onClick={listen} data-signal="">
        <RadioTower size={21} aria-hidden />
        <span>
          <b>
            {battle ? fresh[0].title + (fresh.length > 1 ? ' +' + (fresh.length - 1) : '') : 'Rook Radio'}
          </b>
          <span>{battle ? fresh[0].task : 'Listen to the recordings you found.'}</span>
        </span>
        <strong>{battle ? 'Tune in' : 'Listen'}</strong>
      </button>
      {open &&
        createPortal(
          <dialog
            ref={panel}
            aria-label="Rook Radio"
            className={s.shell}
            onCancel={(e) => {
              e.stopPropagation();
              e.preventDefault();
              close();
            }}
          >
            {Studio ? (
              <Studio close={close} station={fresh[0]} />
            ) : (
              <div className={s.wait}>
                <button onClick={close}>
                  {failed ? 'Off the air. Try again online.' : 'Tuning…'} · Close
                </button>
              </div>
            )}
          </dialog>,
          document.body,
        )}
    </>
  );
}
