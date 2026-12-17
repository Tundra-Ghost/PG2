import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useClippings } from './ledger';
import { Seal } from './Seal';
import s from './Dispatch.module.css';

export default function Newsstand() {
  const issues = useClippings();
  const [open, show] = useState(false);
  const [edition, deliver] = useState<typeof import('./Paper')>();
  const [waiting, wait] = useState<'fetching' | 'unavailable'>();
  const Paper = edition?.default;
  const button = useRef<HTMLButtonElement>(null);
  const pushed = useRef(false);
  const closing = useRef(false);
  function finish() {
    closing.current = false;
    pushed.current = false;
    show(false);
    button.current?.focus({ preventScroll: true });
  }
  useEffect(() => {
    if (!open) return;
    window.addEventListener('popstate', finish);
    return () => window.removeEventListener('popstate', finish);
  }, [open]);
  async function enter() {
    if (open || waiting === 'fetching') return;
    if (!Paper) {
      // Late delivery must not cover a different screen or steal focus.
      const origin = document.activeElement;
      wait('fetching');
      try {
        deliver(await import('./Paper'));
        wait(undefined);
      } catch {
        wait('unavailable');
        return;
      }
      if (!button.current?.isConnected || origin !== document.activeElement) return;
    }
    try {
      history.pushState({ ...history.state, post: true }, '', location.href);
      pushed.current = true;
    } catch {
      /* Local files may not support history. */
    }
    show(true);
  }
  function close() {
    if (closing.current) return;
    if (pushed.current && history.state?.post) {
      closing.current = true;
      history.back();
    } else finish();
  }
  if (!issues.length) return null;
  return (
    <>
      <button
        type="button"
        className={s.stand}
        ref={button}
        aria-haspopup="dialog"
        onClick={open ? close : enter}
      >
        <Seal />
        <span>
          <small>The Pigeon Post</small>
          <strong aria-live="polite">
            {waiting === 'fetching'
              ? 'Fetching the paper…'
              : waiting === 'unavailable'
                ? 'Out of print · try again'
                : issues.length === 1
                  ? 'One clipping'
                  : issues.length + ' clippings'}
          </strong>
        </span>
        <b aria-hidden="true">›</b>
      </button>
      {open && Paper && createPortal(<Paper issues={issues} exit={close} />, document.body)}
    </>
  );
}
