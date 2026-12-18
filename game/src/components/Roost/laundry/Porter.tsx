import { useEffect, useRef, useState } from 'react';
import { cast } from '../CastData';
import { dialogue, voiceTrack } from '../CastVoice';
import { prefersCalm } from '../../../settings';
import { webglAvailable } from '../../Board3D/webgl';
import s from './Porter.module.css';

function Fold() {
  return (
    <svg viewBox="0 0 300 300" fill="#ffe6aa" aria-hidden>
      <path d="M102 151L146 33 207 71 189 164Z" fill="#c48468" />
      <path d="M102 151L146 33 158 120Z" />
      <path d="M102 151L180 85 197 148Z" fill="#fff9da" />
      <path d="M65 151L72 121 94 106 115 113 133 144 245 178 269 199 205 196 146 228 83 211Z" />
      <path d="M44 145L71 127 81 143Z" fill="#433257" />
      <path d="M71 151L94 106 115 113 84 144Z" fill="#fff9da" />
      <circle cx="87" cy="129" r="5" fill="#433257" />
      <path d="M81 144L133 144 110 177 88 190Z" fill="#74507e" />
      <path d="M76 157L83 211 146 228 105 208Z" fill="#ca886b" />
      <path d="M117 171L223 92 274 149 183 193Z" fill="#e8ac6d" />
      <path d="M117 171L236 117 269 149 216 154Z" fill="#fffee2" />
      <path d="M117 171L207 56 220 91 255 104Z" fill="#fffee2" />
      <path d="M117 171L207 56 185 107Z" fill="#ffe7aa" />
      <path d="M172 196L217 172 258 185Z" fill="#c27b69" />
      <circle cx="136" cy="192" r="24" fill="#39244b" stroke="#956481" strokeWidth="3" />
      <path d="M125 179H131V184H134V179H139V184H142V179H147V188L143 190V201H146V205H126V201H129V190L125 188Z" />
    </svg>
  );
}
export function Porter({ gl, line }: { gl: boolean; line?: string }) {
  const node = useRef<HTMLCanvasElement>(null);
  const [drawn, show] = useState(false);
  useEffect(() => {
    const canvas = node.current;
    if (!canvas) return;
    let gone = false,
      dispose: (() => void) | undefined;
    const calm = prefersCalm();
    const notes = line
      ? dialogue({ ...cast(5), hz: 337, beat: 0.169 }, line, Math.max(2.3, line.length * 0.05), 'whisper')
      : [];
    const zero = performance.now();
    const stop = notes.length ? voiceTrack(notes, 0, -0.26) : undefined;
    function fallback() {
      gone = true;
      dispose?.();
      dispose = undefined;
      show(false);
    }
    canvas.addEventListener('webglcontextlost', fallback);
    if (gl && webglAvailable()) {
      void import('./paperActor')
        .then(({ porter }) => {
          if (gone) return;
          dispose = porter(canvas, calm, notes, zero);
          show(true);
        })
        .catch(() => {
          if (!gone) fallback();
        });
    }
    return () => {
      gone = true;
      canvas.removeEventListener('webglcontextlost', fallback);
      stop?.();
      dispose?.();
    };
  }, [gl, line]);
  return (
    <div className={s.porter} data-porter={drawn ? 'live' : 'paper'} aria-hidden>
      {!drawn && <Fold />}
      <canvas ref={node} style={{ visibility: drawn ? 'visible' : 'hidden' }} />
    </div>
  );
}
