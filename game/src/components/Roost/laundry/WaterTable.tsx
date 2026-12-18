import { useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { ArrowDown, Check, RotateCcw, TriangleAlert, Waves } from 'lucide-react';
import { webglAvailable } from '../../Board3D/webgl';
import { cells, width, incoming, square, crossings, type Tide, type Move, type Passage } from './channel';
import type { TideFrame } from './tideRenderer';
import { Badge } from './Badge';
import { describe } from './guideText';
import s from './WaterTable.module.css';

type Props = {
  state: Tide;
  animate?: Move;
  selection: number | null;
  pinned?: Passage;
  choose: (at: number) => void;
  look: (at: number | null) => void;
  dismiss: () => void;
  still: boolean;
  useGL: boolean;
  locked: boolean;
};

function useWater(frame: TideFrame, useGL: boolean) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const next = useRef(frame);
  const table = useRef<ReturnType<(typeof import('./tideRenderer'))['createTideRenderer']> | undefined>(
    undefined,
  );
  const [live, show] = useState(false);
  useLayoutEffect(() => {
    next.current = frame;
    try {
      table.current?.update(frame);
    } catch {
      table.current?.dispose();
      table.current = undefined;
      show(false);
    }
  }, [frame]);
  useEffect(() => {
    const node = canvas.current;
    if (!node || !useGL || !webglAvailable()) return;
    let done = false;
    const close = () => {
      done = true;
      table.current?.dispose();
      table.current = undefined;
    };
    const lost = () => {
      close();
      show(false);
    };
    node.addEventListener('webglcontextlost', lost);
    void import('./tideRenderer')
      .then(({ createTideRenderer }) => {
        if (done) return;
        table.current = createTideRenderer(node, next.current);
        show(true);
      })
      .catch(() => {
        if (!done) lost();
      });
    return () => {
      node.removeEventListener('webglcontextlost', lost);
      close();
    };
  }, [useGL]);
  return { canvas, live: live && useGL };
}

function targetType(p: Passage) {
  if ((p.next.end && p.next.end !== 'done') || p.swept.length) return 'loss';
  if (p.dry) return 'dry';
  if (p.wash.length || p.catch.length) return 'save';
  return 'move';
}

export function WaterTable({
  state: t,
  selection,
  pinned,
  animate,
  choose,
  look,
  dismiss,
  useGL,
  still,
  locked,
}: Props) {
  const frame = useMemo<TideFrame>(
    () => ({
      helpers: t.helpers,
      coats: t.coats,
      steam: t.steam,
      rags: t.rags,
      selected: selection,
      calm: still,
      move: animate,
    }),
    [t, selection, still, animate],
  );
  const { live, canvas } = useWater(frame, useGL);
  const [cursor, set] = useState(() => t.helpers[0]?.at ?? 0);
  const tiles = useRef<(HTMLButtonElement | null)[]>([]);
  const choices = useMemo(() => (selection === null ? [] : crossings(t, selection)), [t, selection]);
  const now = incoming(t);
  const upcoming = t.currents[(t.turn + 1) % t.currents.length];
  const changedLane = !upcoming.every((at) => t.steam.includes(at)) || upcoming.length !== t.steam.length;
  function travel(event: KeyboardEvent, at: number) {
    if (event.key === 'Escape' && (pinned || selection !== null)) {
      event.preventDefault();
      event.stopPropagation();
      dismiss();
      return;
    }
    const x = at % width;
    const target: Record<string, number> = {
      ArrowUp: at - width,
      ArrowDown: at + width,
      ArrowLeft: x === 0 ? at : at - 1,
      ArrowRight: x === width - 1 ? at : at + 1,
      Home: at - x,
      End: at - x + width - 1,
    };
    const to = target[event.key];
    if (to === undefined) return;
    event.preventDefault();
    tiles.current[to]?.focus();
  }
  return (
    <div className={s.mount} data-water={live ? '3d' : 'ink'} data-still={still}>
      <div className={s.feed}>
        {Array.from({ length: width }, (_, x) => {
          const arrival = now.some((p) => p.at === x);
          return (
            <span
              key={x}
              data-due={arrival || undefined}
              aria-label={arrival ? 'Incoming in column ' + square(x)[0] : undefined}
            >
              {arrival ? <ArrowDown aria-hidden size={16} /> : null}
              {square(x)[0]}
            </span>
          );
        })}
      </div>
      <div className={s.inner}>
        <div className={s.ranks} aria-hidden>
          {Array.from({ length: width }, (_, n) => (
            <span key={n}>{width - n}</span>
          ))}
        </div>
        <canvas ref={canvas} aria-hidden />
        <div
          className={s.board}
          role="group"
          aria-label="Sluice board. Arrow keys move, Enter chooses a square, Escape cancels selection."
        >
          {Array.from({ length: cells }, (_, i) => {
            const h = t.helpers.find((p) => p.at === i),
              c = t.coats.find((p) => p.at === i),
              rag = t.rags.includes(i);
            const steam = t.steam.includes(i);
            const p = choices.find((o) => o.step.to === i);
            const selected = selection === i;
            const icon = p && targetType(p);
            const urgent = c && i >= cells - width;
            const focus = pinned?.step.to === i;
            const kind = h?.kind ?? (c ? 'pawn' : rag ? 'rag' : null);
            const hazard =
              steam && !upcoming.includes(i)
                ? 'closing'
                : !steam && upcoming.includes(i)
                  ? 'opening'
                  : undefined;
            return (
              <button
                type="button"
                key={i}
                data-tile={i}
                data-coat={c ? 'true' : undefined}
                data-ally={h?.kind}
                data-ground={steam ? 'steam' : (Math.floor(i / width) + i) % 2 ? 'dark' : 'light'}
                data-target={icon}
                data-active={selected || undefined}
                data-pin={focus || undefined}
                ref={(el) => {
                  tiles.current[i] = el;
                }}
                aria-label={
                  describe(t, i, p) +
                  (hazard ? ' · Steam ' + hazard + ' next turn' : '') +
                  (focus ? ' · Tap again to play' : '')
                }
                aria-pressed={selected || focus}
                aria-disabled={locked || !!t.end}
                tabIndex={cursor === i ? 0 : -1}
                onClick={() => {
                  if (!locked && !t.end) choose(i);
                }}
                onFocus={(e) => {
                  set(i);
                  if (e.currentTarget.matches(':focus-visible')) look(i);
                }}
                onBlur={() => look(null)}
                onPointerEnter={(e) => {
                  if (e.pointerType === 'mouse') look(i);
                }}
                onPointerLeave={(e) => {
                  if (e.pointerType === 'mouse') look(null);
                }}
                onKeyDown={(e) => travel(e, i)}
              >
                {!live && (
                  <>
                    {steam && !kind && <Waves aria-hidden />}
                    {kind && (
                      <span className={s.figure}>
                        <Badge kind={kind} ink={c?.ink} />
                      </span>
                    )}
                  </>
                )}
                {urgent && (
                  <span aria-hidden className={s.urgent}>
                    !
                  </span>
                )}
                {changedLane && hazard && (
                  <span aria-hidden className={s.shift} data-shift={hazard}>
                    {hazard === 'opening' ? '+' : '−'}
                  </span>
                )}
                {icon && (
                  <span aria-hidden className={s.pick}>
                    {icon === 'save' ? (
                      <Check />
                    ) : icon === 'dry' ? (
                      <RotateCcw />
                    ) : icon === 'loss' ? (
                      <TriangleAlert />
                    ) : null}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
      <div className={s.weir} aria-hidden>
        <span>Spillway</span>
      </div>
    </div>
  );
}
