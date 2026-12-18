import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { webglAvailable } from '../../Board3D/webgl';
import { GlassPaper } from './GlassPaper';
import { score, type GlassProps } from './GlassScore';
import type { buildRose } from './GlassRose';
import s from './GlassWindow.module.css';

/** A decorative, square illustration. The controller owns notes and the clock.
 * Panes are clockwise from noon, one third of the width from the centre. */
export function GlassWindow(props: GlassProps) {
  const [still, setStill] = useState(
    () => typeof window === 'object' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches,
  );
  const [ready, setReady] = useState(false);
  const [fallback, setFallback] = useState(false);
  const calm = props.calm || still;
  const { lit, pulse, progress } = props;
  const frame = useMemo(() => score({ lit, pulse, progress, calm }), [lit, pulse, progress, calm]);
  const latest = useRef(frame);
  const request = useRef<() => void>();
  const canvas = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    latest.current = frame;
    request.current?.();
  }, [frame]);
  useEffect(() => {
    const query = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    const update = () => setStill(query?.matches);
    query?.addEventListener?.('change', update);
    return () => query?.removeEventListener?.('change', update);
  }, []);
  useEffect(() => {
    const target = canvas.current;
    if (!target || calm || fallback) return;
    if (!webglAvailable()) {
      setFallback(true);
      return;
    }
    let active = true;
    let rose: ReturnType<typeof buildRose> | undefined;
    let resize: ResizeObserver | undefined;
    let raf = 0;
    let shown = false;
    const lost = () => {
      if (active) setFallback(true);
    };
    function paint() {
      raf = 0;
      if (!active || !rose) return;
      try {
        rose.draw(latest.current);
        if (!shown) {
          shown = true;
          setReady(true);
        }
      } catch {
        lost();
      }
    }
    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(paint);
    };
    target.addEventListener('webglcontextlost', lost);
    import('./GlassRose')
      .then(({ buildRose }) => {
        if (!active) return;
        rose = buildRose(target);
        request.current = schedule;
        resize = new ResizeObserver(schedule);
        resize.observe(target);
        schedule();
      })
      .catch(lost);
    return () => {
      active = false;
      target.removeEventListener('webglcontextlost', lost);
      request.current = undefined;
      cancelAnimationFrame(raf);
      resize?.disconnect();
      rose?.dispose();
      setReady(false);
    };
  }, [calm, fallback]);
  const canShow = !calm && !fallback;
  return (
    <div className={s.window} aria-hidden>
      {(!canShow || !ready) && <GlassPaper frame={frame} />}
      {canShow && <canvas ref={canvas} aria-hidden style={{ opacity: ready ? 1 : 0 }} />}
    </div>
  );
}
