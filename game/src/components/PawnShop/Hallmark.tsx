import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useCabinet } from './counter';
import { Relic } from './Relic';
import { stock, type Curio } from './stock';
import s from './Hallmark.module.css';

const Shop = lazy(() => import('./Shop'));

export function Hallmark({ id }: { id: Curio }) {
  const found = useCabinet();
  const [open, show] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const pushed = useRef(false);
  const closing = useRef(false);
  useEffect(() => {
    if (!open) return;
    function popped() {
      pushed.current = false;
      closing.current = false;
      show(false);
      trigger.current?.focus({ preventScroll: true });
    }
    window.addEventListener('popstate', popped);
    return () => window.removeEventListener('popstate', popped);
  }, [open]);
  function inspect() {
    if (open) return;
    try {
      history.pushState({ ...history.state, shop: id }, '', location.href);
      pushed.current = true;
    } catch {
      /* Some standalone browsers only support local close. */
    }
    show(true);
  }
  function close() {
    if (closing.current) return;
    if (pushed.current && history.state?.shop === id) {
      closing.current = true;
      history.back();
      return;
    }
    show(false);
    trigger.current?.focus({ preventScroll: true });
  }
  return (
    <>
      <button
        type="button"
        className={s.mark}
        aria-label={'Inspect ' + id + ' hallmark'}
        ref={trigger}
        aria-haspopup="dialog"
        data-wound={found.has(id) || undefined}
        onClick={inspect}
      >
        <Relic id={id} small />
      </button>
      {open &&
        createPortal(
          <Suspense
            fallback={
              <div className={s.loading}>
                <button type="button" onClick={close}>
                  Close {stock[id].name}
                </button>
              </div>
            }
          >
            <Shop id={id} exit={close} />
          </Suspense>,
          document.body,
        )}
    </>
  );
}
