import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, FlipHorizontal, X } from 'lucide-react';
import { paint, readWall, useWall } from './wallStore';
import { colourNames, tint, type Print, type Proof } from './prints';
import { brushKit } from './ink';
import { Studies } from './Studies';
import { Splice, Understudy, Match } from './Frames';
import { Stencil, Lamps, Registration } from './Cuts';
import type { Table } from './Proof';
import s from './Studio.module.css';

const Wall = lazy(() => import('./Wall'));
type Page = Proof | 'wall' | 'sign';
type Props = { id: Print | 'wall'; flip?: Print; close: () => void };

function Activity({ page, ...props }: Table & { page: Proof }) {
  switch (page) {
    case 'border':
    case 'mask':
      return <Stencil {...props} mask={page === 'mask'} />;
    case 'splice':
      return <Splice {...props} />;
    case 'reverse':
      return <Understudy {...props} />;
    case 'likeness':
      return <Match {...props} />;
    case 'register':
      return <Registration {...props} />;
    case 'lamps':
      return <Lamps {...props} />;
    default:
      return <Studies {...props} id={page} />;
  }
}

export default function Studio({ id, flip, close }: Props) {
  const [page, go] = useState<Page>(id);
  const kit = useMemo(brushKit, []);
  const sound = kit.play;
  const fresh = useRef<Print>();
  const panel = useRef<HTMLDivElement>(null);
  const wall = useWall();
  const side =
    flip && id !== 'wall' && (page === id || page === flip) ? (page === id ? flip : id) : undefined;
  useLayoutEffect(() => {
    const root = panel.current;
    if (root) {
      root.scrollTop = 0;
      (root.querySelector<HTMLElement>('[data-ink-title]') ?? root).focus({ preventScroll: true });
    }
  }, [page]);
  useEffect(() => kit.stop, [kit]);
  const solve = useCallback(() => {
    if (page === 'wall' || page === 'sign') return;
    sound('reveal');
    if (page === 'lamps') return;
    if (!readWall().ink.has(page)) fresh.current = page;
    paint(page);
  }, [page, sound]);

  const opening = page === 'wall' || page === 'sign';
  const title = opening
    ? 'The viaduct'
    : page === 'lamps'
      ? 'Final exposure'
      : colourNames[tint(page)] + ' proof';
  const home = () => {
    sound('paper');
    go('wall');
  };
  return (
    <section className={s.studio} data-layer={opening || page === 'lamps' ? 3 : tint(page)}>
      <header className={s.bar}>
        {opening || !wall.ink.size ? (
          <strong>{title}</strong>
        ) : (
          <button type="button" onClick={home}>
            <ArrowLeft size={17} />
            Wall
          </button>
        )}
        {side && (
          <button
            type="button"
            onClick={() => {
              sound('paper');
              go(side);
            }}
          >
            <FlipHorizontal size={17} />
            Turn over
          </button>
        )}
        <button type="button" aria-label="Leave the workshop" onClick={close}>
          <X size={22} />
        </button>
      </header>
      <div ref={panel} className={s.scroll} tabIndex={-1}>
        {opening ? (
          <Suspense fallback={<p className={s.wait}>Opening the shutters…</p>}>
            <Wall
              wall={wall}
              sound={sound}
              fresh={fresh.current}
              sign={page === 'sign'}
              start={(p) => {
                fresh.current = undefined;
                sound('paper');
                go(p);
              }}
            />
          </Suspense>
        ) : (
          <Activity
            key={page}
            page={page}
            sound={sound}
            solve={solve}
            claim={() => {
              if (page === 'lamps') go('sign');
              else home();
            }}
          />
        )}
      </div>
      {wall.temporary && (
        <div className={s.temporary} role="status">
          Storage blocked · prints last for this visit
        </div>
      )}
    </section>
  );
}
