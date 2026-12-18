import { useEffect, useMemo, useRef, useState } from 'react';
import { webglAvailable } from '../Board3D/webgl';
import { Portrait } from '../Roost/Cast';
import { cast } from '../Roost/CastData';
import { chirp } from '../Roost/CastVoice';
import type { Neck } from './prints';
import { woodcut } from './woodcut';
import s from './Wall.module.css';

export type Direction = { speaker?: number; focus: number; index: number; zoom: boolean; since: number };
type Props = Omit<Direction, 'since'> & { layers: number[]; duck: Neck | null };
export default function Backdrop({ layers, duck, speaker, focus, index, zoom }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [live, set] = useState('');
  const signature = layers.join(',') + '-' + duck;
  const url = useMemo(
    () => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(woodcut(layers, !!duck, duck === 'long')),
    [signature],
  );
  const action = useRef<Direction>({ speaker, focus, index, zoom, since: performance.now() });
  useEffect(() => {
    action.current = { speaker, focus, index, zoom, since: performance.now() };
    if (speaker === undefined) return;
    let cut: (() => void) | undefined;
    const voice = window.setTimeout(() => {
      if (!document.hidden) cut = chirp(cast(speaker));
    }, 80);
    return () => {
      window.clearTimeout(voice);
      cut?.();
    };
  }, [speaker, index, focus, zoom]);
  useEffect(() => {
    const host = canvas.current;
    if (!host || !webglAvailable()) return;
    let destroyed = false;
    let close: (() => void) | undefined;
    import('./underpass')
      .then(({ stage }) => {
        if (destroyed) return;
        close = stage(
          host,
          url,
          () => action.current,
          (on) => {
            if (!destroyed) set(on ? signature : '');
          },
        );
      })
      .catch(() => {
        if (!destroyed) set('');
      });
    return () => {
      destroyed = true;
      close?.();
    };
  }, [signature, url]);

  // Never composite a photographed performer with their 3D mount.
  const rendered = live === signature;
  return (
    <div
      role="img"
      aria-label={
        'A rain-dark viaduct under the park. ' +
        (duck ? 'Three small ducks shelter beneath the pigeon.' : 'Two chalk ducks stand under the arch.')
      }
    >
      {!rendered && (
        <>
          <img
            alt=""
            className={s.photo}
            draggable={false}
            src={url}
            onPointerMove={(event) => {
              if (!zoom) return;
              const el = event.currentTarget,
                box = el.getBoundingClientRect();
              el.style.setProperty('--x', (100 * (event.clientX - box.left)) / box.width + '%');
              el.style.setProperty('--y', (100 * (event.clientY - box.top)) / box.height + '%');
            }}
          />
          {speaker !== undefined && (
            <div className={s.actor} data-side={speaker}>
              <Portrait id={speaker} />
            </div>
          )}
        </>
      )}
      <canvas
        ref={canvas}
        data-ink-stage={rendered ? 'live' : 'paper'}
        style={{ visibility: rendered ? 'visible' : 'hidden' }}
      />
    </div>
  );
}
