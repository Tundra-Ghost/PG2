import { useLayoutEffect, useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { ArrowRight, Feather, Shirt, X } from 'lucide-react';
import { playClick } from '../../../sound';
import type { AppSettings } from '../../../settings';
import { freshBook, type Satchel } from './ledger';
import s from './Tag.module.css';

export type BackLayer = { current?: () => boolean };
export type WorkshopProps = {
  back: BackLayer;
  book: Satchel;
  settings: AppSettings;
  mark: (next: Satchel) => void;
  leave: () => void;
};
type TagProps = Omit<WorkshopProps, 'book' | 'leave' | 'back'> & {
  book?: Satchel;
  seed: number;
  pause: () => () => void;
  volatile: boolean;
};

type Play = (typeof import('./Workshop'))['default'];

export function Tag({ book, seed, mark, settings, pause, volatile }: TagProps) {
  const [open, show] = useState(false);
  const [initial] = useState(() => freshBook(seed));
  const [retry, attempt] = useState(0);
  const [error, fail] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const modal = useRef<HTMLDialogElement>(null);
  const closing = useRef(false);
  const id = useRef('');
  const [layer] = useState<BackLayer>(() => ({}));
  const [Scene, setScene] = useState<Play>();
  const freeze = useRef(pause);
  freeze.current = pause;

  function push() {
    // A prior visit can survive reload. Only the entry opened by this
    // instance belongs to the current close request.
    id.current = performance.timeOrigin + '-' + performance.now();
    try {
      history.pushState({ ...history.state, bandstand: id.current }, '', location.href);
    } catch {
      id.current = '';
    }
  }
  function reveal() {
    if (open) return;
    playClick();
    closing.current = false;
    push();
    show(true);
  }
  function leave() {
    if (closing.current) return;
    closing.current = true;
    if (id.current && history.state?.bandstand === id.current) history.back();
    else show(false);
  }
  useLayoutEffect(() => {
    if (!open) return;
    const resume = freeze.current();
    const el = modal.current!;
    const from = button.current;
    el.showModal();
    function back(event: PopStateEvent) {
      event.stopImmediatePropagation();
      if (!closing.current && layer.current?.()) {
        push();
        return;
      }
      show(false);
    }
    window.addEventListener('popstate', back, true);
    return () => {
      window.removeEventListener('popstate', back, true);
      el.close();
      resume();
      from?.focus({ preventScroll: true });
    };
  }, [open, layer]);
  useEffect(() => {
    if (!open || Scene) return;
    let gone = false;
    fail(false);
    import('./Workshop')
      .then((m) => {
        if (!gone) setScene(() => m.default);
      })
      .catch(() => {
        if (!gone) fail(true);
      });
    return () => {
      gone = true;
    };
  }, [open, retry, Scene]);

  return (
    <>
      <button
        type="button"
        className={s.tag}
        ref={button}
        onClick={reveal}
        data-tag=""
        aria-haspopup="dialog"
      >
        <span className={s.flap}>
          {book?.endings.length ? <Feather aria-hidden size={27} /> : <Shirt aria-hidden size={27} />}
        </span>
        <span>
          <b>Night laundry{book?.endings.length ? ' · ' + book.endings.length + ' / 2 endings' : ''}</b>
          <span>
            {book?.solved
              ? `Bandstand · ${book.passed} / 6 crossings`
              : 'A claim ticket. Something’s stitched on the back.'}
          </span>
        </span>
        <ArrowRight size={18} aria-hidden />
      </button>
      {open &&
        createPortal(
          <dialog
            data-workshop=""
            ref={modal}
            className={s.sheet}
            aria-label="Night laundry"
            onCancel={(e) => {
              e.preventDefault();
              e.stopPropagation();
              if (!layer.current?.()) leave();
            }}
            onKeyDown={(e) => e.stopPropagation()}
          >
            <div className={s.bar}>
              <b>
                <Shirt size={16} aria-hidden /> Night laundry
              </b>
              <button type="button" aria-label="Back to journal" onClick={leave}>
                <X size={23} aria-hidden />
              </button>
            </div>
            {volatile && (
              <p role="alert" className={s.warn}>
                Storage unavailable. Progress stays in this window.
              </p>
            )}
            {Scene ? (
              <Scene back={layer} book={book ?? initial} settings={settings} mark={mark} leave={leave} />
            ) : error ? (
              <div className={s.wait}>
                <p>The workshop didn’t load. Reconnect to try again.</p>
                <button type="button" onClick={() => attempt((n) => n + 1)}>
                  Try again
                </button>
              </div>
            ) : (
              <p className={s.wait} role="status">
                Lighting the furnace…
              </p>
            )}
          </dialog>,
          document.body,
        )}
    </>
  );
}
