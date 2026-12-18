import { useId, useEffect, useRef, useState } from 'react';
import type { AppSettings } from '../../../settings';
import { webglAvailable } from '../../Board3D/webgl';
import s from './Press.module.css';

export type Pull = 'rest' | 'rolling' | 'jam' | 'unfold' | 'open';
type Props = { pull: Pull; pins: number; calm: boolean; settings: AppSettings; clock: number };

/** An engraved front elevation also fills the real machine's space
 * while the WebGL chunk compiles and whenever the context goes away. */
function Print({ pins, pull }: { pins: number; pull: Pull }) {
  const id = useId().replace(/[^\w]/g, '');
  const gold = 'url(#' + id + 'gold)',
    iron = 'url(#' + id + 'iron)',
    glass = 'url(#' + id + 'glass)';
  return (
    <svg viewBox="0 0 600 400" fill="none" aria-hidden="true" className={s.engraving}>
      <defs>
        <linearGradient id={id + 'gold'} x2=".1" y2="1">
          <stop stopColor="#f5cb77" />
          <stop offset=".16" stopColor="#fff0c2" />
          <stop offset=".33" stopColor="#aa6337" />
          <stop offset=".68" stopColor="#d79243" />
          <stop offset=".84" stopColor="#ffe0a4" />
          <stop offset="1" stopColor="#80522d" />
        </linearGradient>
        <linearGradient id={id + 'iron'} x2=".1" y2="1">
          <stop stopColor="#475671" />
          <stop offset=".3" stopColor="#16243c" />
          <stop offset=".7" stopColor="#08152b" />
          <stop offset="1" stopColor="#362337" />
        </linearGradient>
        <linearGradient id={id + 'glass'} x2=".03" y2="1">
          <stop stopColor="#11364c" />
          <stop offset=".26" stopColor="#498ebe" />
          <stop offset=".4" stopColor="#aaeae2" />
          <stop offset=".6" stopColor="#4793b4" />
          <stop offset="1" stopColor="#1a3850" />
        </linearGradient>
      </defs>
      <ellipse cx="298" cy="366" rx="257" ry="17" fill="#02040e" opacity=".65" />
      <path d="M54 321H532L556 345V358H30V345Z" fill={iron} stroke={gold} strokeWidth="6" />
      <path d="M40 350H545" stroke={gold} strokeWidth="6" />
      {[132, 215].map((y) => (
        <g key={y}>
          <rect x="112" y={y} width="366" height="82" fill={glass} stroke={gold} strokeWidth="7" rx="17" />
          <path
            d={`M146 ${y + 25}h295 M155 ${y + 31}h204`}
            stroke="#e6fff6"
            strokeWidth="1.5"
            opacity=".53"
          />
        </g>
      ))}
      {[0, 1].map((i) => (
        <g key={i} transform={i ? 'translate(590 0) scale(-1 1)' : ''}>
          <path d="M110 49V122" stroke={gold} strokeWidth="18" />
          <path d="M79 44h62" stroke={gold} strokeWidth="12" strokeLinecap="round" />
          <path d="M66 316L88 108H134L155 313Z" fill={iron} stroke={gold} strokeWidth="6" />
          <path d="M151 137v154" stroke={gold} strokeWidth="10" />
          {(i
            ? [[483, 198, 62]]
            : [
                [77, 190, 49],
                [63, 273, 31],
              ]
          ).map(([x, y, r]) => (
            <g key={y} transform={`translate(${i ? 590 - x : x} ${y}) scale(${r / 60})`}>
              <circle r="60" fill={iron} stroke={gold} strokeWidth="9" />
              <circle r="51" stroke={gold} strokeWidth="2" />
              {Array.from({ length: 9 }, (_, a) => (
                <path
                  key={a}
                  transform={'rotate(' + a * 40 + ')'}
                  d="M-4 0Q14-24-7-52L6-52Q22-28 5 0Z"
                  fill={gold}
                />
              ))}
              <circle r="20" fill={gold} />
              <circle r="12" fill="#473240" />
            </g>
          ))}
        </g>
      ))}
      <path
        d="M72 80C212 88 225 52 294 27C360 53 375 88 517 80V118H72Z"
        fill={iron}
        stroke={gold}
        strokeWidth="6"
      />
      <path d="M90 99H155Q253 94 295 59Q340 94 435 99H500" stroke={gold} strokeWidth="5" />
      <circle cx="295" cy="74" r="45" fill="#06253b" stroke={gold} strokeWidth="6" />
      <path d="M262 88L283 72L294 68Q298 46 316 59L325 69L313 68Q311 98 286 88L270 98L281 84Z" fill={gold} />
      <circle cx="307" cy="61" r="2.4" fill="#13233d" />
      <path d="M152 314H440V345H152Z" fill={iron} stroke={gold} strokeWidth="5" />
      {[0, 1, 2, 3].map((i) => (
        <circle
          key={i}
          cx={224 + 47 * i}
          cy="330"
          r="8"
          stroke={gold}
          strokeWidth="3"
          fill={pins > i ? '#a1ffea' : '#26184e'}
        />
      ))}
      <g className={s.grip}>
        <circle cx="484" cy="196" r="15" fill={gold} />
        <path d="M484 196L534 170" stroke={gold} strokeWidth="14" />
        <circle cx="534" cy="170" r="18" fill="#b78cdd" stroke={gold} strokeWidth="7" />
      </g>
      {pull !== 'open' ? (
        <g className={s.ink}>
          <path d="M220 211H370V303H220Z" stroke="#c99a57" strokeWidth="5" fill="#f8dfb2" />
          <path d="M226 214V299H364V214" stroke="#712852" strokeDasharray="6 4" strokeWidth="2" />
          <path
            d="M274 282L276 274H314L316 282ZM279 272L284 251H306L311 272ZM276 251V236H283V242H291V236H299V242H307V236H314V251Z"
            fill="#55234e"
          />
        </g>
      ) : (
        <g stroke="#ba8a57" strokeWidth="2">
          <path
            fill="#f3e7d4"
            d="M155 242L246 247L299 137L332 220L400 183L443 225L400 220L320 306L233 284Z"
          />
          <path fill="#fff6df" d="M232 261L190 124L342 254L307 294Z" />
          <path fill="#c2b6c3" d="M155 242L312 275L320 306L233 284Z" />
          <path fill="#9b91ac" d="M290 211L299 137L332 220L263 260Z" />
          <circle cx="402" cy="207" r="5" fill="#21172c" />
        </g>
      )}
    </svg>
  );
}

export function Press(props: Props) {
  const { pull, calm, pins, settings } = props;
  const ref = useRef<HTMLCanvasElement>(null);
  const active = useRef(props);
  active.current = props;
  const [live, show] = useState(false);
  const wake = useRef<() => void>(() => {});
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || !settings.board3d || !webglAvailable()) return;
    let cancel = false,
      frame = 0;
    let machine: ReturnType<(typeof import('./pressRenderer'))['pressRenderer']> | undefined;
    let last = -110,
      painted = false;
    const halt = () => {
      cancel = true;
      cancelAnimationFrame(frame);
      machine?.dispose();
      machine = undefined;
      wake.current = () => {};
    };
    const fail = () => {
      show(false);
      halt();
    };
    const refresh = () => {
      if (!cancel && !frame && machine && !document.hidden) frame = requestAnimationFrame(paint);
    };
    function paint(now: number) {
      frame = 0;
      if (!machine || document.hidden) return;
      const { pins, calm, pull, clock } = active.current;
      const ms = Math.max(0, now - clock);
      const moving = !calm && (pull === 'rolling' || pull === 'unfold');
      const p = calm ? 1 : Math.min(1, ms / (pull === 'unfold' ? 2200 : 820));
      const ease = p * p * (3 - 2 * p);
      const travel =
        pull === 'open'
          ? 1
          : pull === 'unfold'
            ? ease
            : pull === 'rolling'
              ? Math.sin(ease * Math.PI) * 0.55
              : 0;
      const spin = moving ? (pull === 'unfold' ? 2 : 1) * ease : 0;
      const due = now - last >= (moving ? 31 : 85) || calm;
      if (due) {
        try {
          machine.paint(calm ? 0 : now * 0.001, spin, travel, calm, pins);
        } catch {
          fail();
          return;
        }
        last = now;
        if (!painted) {
          painted = true;
          show(true);
        }
      }
      if (!calm && (!due || moving || pull === 'open')) refresh();
    }
    const resize = new ResizeObserver(refresh);
    resize.observe(canvas);
    canvas.addEventListener('webglcontextlost', fail);
    document.addEventListener('visibilitychange', refresh);
    void import('./pressRenderer')
      .then(({ pressRenderer }) => {
        if (cancel) return;
        machine = pressRenderer(canvas);
        wake.current = refresh;
        refresh();
      })
      .catch(() => {
        if (!cancel) fail();
      });
    return () => {
      canvas.removeEventListener('webglcontextlost', fail);
      document.removeEventListener('visibilitychange', refresh);
      resize.disconnect();
      halt();
    };
  }, [settings.board3d]);
  useEffect(() => wake.current(), [calm, pins, pull]);
  return (
    <div className={s.stage} data-roller={pull} data-still={calm} data-live={live} aria-hidden>
      {!live && <Print pins={pins} pull={pull} />}
      <canvas ref={ref} />
    </div>
  );
}
