import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { trapTab } from '../../a11y/useModalSheet';
import { prefersCalm, type AppSettings } from '../../settings';
import type { Cover } from './Corner';
import s from './Corner.module.css';

type Book = (typeof import('./Book'))['default'];
interface Props {
  cover: Cover;
  pause: () => () => void;
  settings: AppSettings;
  close: () => void;
}

export function Theatre({ cover, pause, settings, close }: Props) {
  const panel = useRef<HTMLDialogElement>(null);
  const [Book, loaded] = useState<Book>();
  const [failed, fail] = useState(false);
  const pushed = useRef(false);
  const leaving = useRef(false);
  function leave() {
    if (leaving.current) return;
    if (pushed.current && history.state?.arcana) {
      leaving.current = true;
      history.back();
    } else close();
  }
  useLayoutEffect(() => {
    const dialog = panel.current!;
    const resume = pause();
    const address = location.href;
    try {
      if (!history.state?.arcana) history.pushState({ ...history.state, arcana: true }, '', address);
      pushed.current = true;
    } catch {
      /* Local games may lack history support. */
    }
    dialog.showModal();
    function pop(e: PopStateEvent) {
      if (pushed.current && location.href === address) e.stopImmediatePropagation();
      close();
    }
    function key(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        e.stopImmediatePropagation();
        e.preventDefault();
        leave();
      } else if (e.key === 'Tab') {
        e.stopImmediatePropagation();
        trapTab(e, dialog);
      }
    }
    window.addEventListener('popstate', pop, true);
    window.addEventListener('keydown', key, true);
    return () => {
      resume();
      window.removeEventListener('popstate', pop, true);
      window.removeEventListener('keydown', key, true);
      dialog.close();
      cover.trigger.focus({ preventScroll: true });
    };
  }, []);
  useEffect(() => {
    let alive = true;
    import('./Book')
      .then((m) => {
        if (alive) loaded(() => m.default);
      })
      .catch(() => {
        if (alive) fail(true);
      });
    return () => {
      alive = false;
    };
  }, []);
  return createPortal(
    <dialog
      aria-label="The Ninth Suit"
      ref={panel}
      className={s.window}
      onCancel={(e) => {
        e.preventDefault();
        e.stopPropagation();
        leave();
      }}
    >
      {Book ? (
        <Book first={cover.combo} calm={settings.reduceMotion || prefersCalm()} close={leave} />
      ) : (
        <div className={s.loading}>
          <p role="status">
            {failed ? 'The engravings couldn’t load. Try again when connected.' : 'Turning the page…'}
          </p>
          <button onClick={leave}>Back</button>
        </div>
      )}
    </dialog>,
    document.body,
  );
}
