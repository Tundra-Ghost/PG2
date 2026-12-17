import { useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { Bell, Check, LockKeyhole, Music2, X, ChevronDown } from 'lucide-react';
import { webglAvailable } from '../Board3D/webgl';
import { prefersCalm } from '../../settings';
import { board, type Score } from './score';
import { nameOf, type Kind, size, beats } from './movement';
import type { mount, Snapshot } from './stage';
import s from './Board.module.css';

const figure: Record<Kind, string> = { rook: '♜', bishop: '♝', knight: '♞' };
type Props = { score: Score; three: boolean; hint?: number; beat?: number; choose: (n: number) => void };
const ids = Array.from({ length: size * size }, (_, i) => i);
function keyboard(e: KeyboardEvent<HTMLButtonElement>, i: number, focus: (n: number) => void) {
  const directions: Record<string, number> = {
    ArrowDown: size,
    ArrowUp: -size,
    ArrowLeft: -1,
    ArrowRight: 1,
    Home: -(i % size),
    End: size - 1 - (i % size),
  };
  const jump = directions[e.key];
  if (jump === undefined || e.altKey || e.ctrlKey || e.metaKey) return;
  e.preventDefault();
  const next = i + jump;
  if (
    next < 0 ||
    next >= size * size ||
    (e.key === 'ArrowLeft' && i % size === 0) ||
    (e.key === 'ArrowRight' && next % size === 0)
  )
    return;
  focus(next);
  e.currentTarget.parentElement?.querySelector<HTMLButtonElement>('[data-note="' + next + '"]')?.focus();
}
function snapshot(score: Score, n: number): Snapshot {
  const { study, voice, echoes } = board(score);
  const others = echoes.map((line, i) => ({
    kind: study.parts[i].kind,
    at: n ? line[n - 1] : study.parts[i].start,
    echo: true,
  }));
  return {
    actors: [...others, { kind: voice.kind, at: n ? score.path[n - 1] : voice.start }],
    walls: study.walls,
    reduced: prefersCalm(),
  };
}

export function Board({ score, three, beat, choose, hint }: Props) {
  const stage = useRef<ReturnType<typeof mount>>();
  const canvas = useRef<HTMLCanvasElement>(null);
  const [live, show] = useState(false);
  const [cursor, focus] = useState(() => board(score).position);
  const n = beat ?? score.path.length;
  const frame = useMemo(() => snapshot(score, n), [score, n]);
  const latest = useRef(frame);
  useLayoutEffect(() => {
    latest.current = frame;
    stage.current?.setBoard(frame);
  }, [frame]);
  useEffect(() => {
    let gone = false;
    if (!canvas.current || !three || !webglAvailable()) return;
    const fail = () => {
      if (!gone) show(false);
    };
    import('./stage')
      .then(({ mount }) => {
        if (gone || !canvas.current) return;
        stage.current = mount(canvas.current, latest.current, fail);
        show(true);
      })
      .catch(fail);
    return () => {
      gone = true;
      stage.current?.dispose();
      stage.current = undefined;
    };
  }, [three]);
  const b = board(score);
  const { voice, study, echoes, lift, channel } = b;
  const at = frame.actors[channel].at;
  const prompt = hint ?? (score.reels.length === 0 && n === 0 ? voice.pins[0] : undefined);
  return (
    <div className={s.base} data-box={live ? 'three' : 'wood'}>
      <canvas ref={canvas} aria-hidden />
      <div className={s.tiles} role="group" aria-label="Music box. Use arrow keys to explore squares.">
        {ids.map((id) => {
          const white = (Math.floor(id / size) + (id % size)) % 2 === 0;
          const legal = beat === undefined && b.moves.includes(id);
          const own = id === at;
          const mark = voice.pins.includes(id);
          const pressed = mark && score.path.slice(0, n).includes(id);
          const lock = voice.latch?.at === id && lift > n + 1;
          const end = voice.bell === id;
          const open = end && n === beats - 1;
          const wall = study.walls.includes(id);
          const echo = frame.actors.find((actor) => actor.echo && actor.at === id);
          const guide = beat === undefined && prompt === id;
          const future = beat === undefined && echoes.length > 0 && voice.latch?.key === id && n < lift;
          const desc = [
            nameOf(id),
            wall && 'wall',
            own && 'your ' + voice.kind,
            echo && echo.kind + ' echo',
            future && 'echo unlocks gate here on beat ' + lift,
            lock && 'gate until beat ' + lift,
            mark && (pressed ? 'lit pin' : 'pin'),
            end && (open ? 'ring now' : 'bell on beat four'),
            legal && 'can move',
            guide && 'suggested move',
          ]
            .filter(Boolean)
            .join(', ');
          return (
            <button
              type="button"
              key={id}
              aria-label={desc}
              aria-disabled={beat !== undefined}
              data-note={id}
              data-stone={white ? 'light' : 'dark'}
              data-owned={own || undefined}
              data-move={legal || undefined}
              data-tip={guide || undefined}
              data-wall={wall || undefined}
              data-echo={echo?.kind}
              className={s.tile}
              tabIndex={cursor === id ? 0 : -1}
              onClick={() => {
                if (beat === undefined) {
                  focus(id);
                  choose(id);
                }
              }}
              onKeyDown={(e) => keyboard(e, id, focus)}
            >
              {!live && <span className={s.coord}>{nameOf(id)}</span>}
              {!live && own && <span className={s.man}>{figure[voice.kind]}</span>}
              {!live && echo && !own && <span className={s.ghost}>{figure[echo.kind]}</span>}
              {wall && <X className={s.wall} strokeWidth={1} />}
              {echo && !own && <span className={s.echoRing} />}
              {own && <span className={s.halo} />}
              {legal && !mark && !end && <span className={s.pip} />}
              {(mark || end) && (
                <span
                  className={s.token}
                  data-lit={pressed || undefined}
                  data-small={own || echo ? true : undefined}
                  data-sealed={lock || undefined}
                  data-bell={end || undefined}
                  data-pull={open || undefined}
                >
                  {lock ? (
                    <>
                      <LockKeyhole />
                      <b>{lift}</b>
                    </>
                  ) : end ? (
                    <Bell />
                  ) : pressed ? (
                    <Check />
                  ) : (
                    <Music2 />
                  )}
                </span>
              )}
              {future && !own && <span className={s.key}>{lift}</span>}
              {guide && <ChevronDown strokeWidth={3} className={s.tip} />}
            </button>
          );
        })}
      </div>
    </div>
  );
}
