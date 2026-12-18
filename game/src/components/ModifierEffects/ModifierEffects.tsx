import { InkRun } from '../Mural/Trace';
import { useEffect, useRef, useState, type CSSProperties, type RefObject } from 'react';
import { Play } from 'lucide-react';
import { soundQueue } from '../../sound';
import { motionScale, prefersCalm } from '../../settings';
import { getEventSound, playSynth, type SfxName } from '../../sfx';
import { ModifierIcon } from '../ModifierIcon/ModifierIcon';
import { signature } from './signatures';
import { newCards, type Strike, createEffectsTracker, strikesForUpdate } from './tracker';
import { chime } from './chime';
import { paint } from './paint';
import styles from './ModifierEffects.module.css';

type Surface = 'board' | 'draft' | 'preview';
interface Batch {
  strikes: Strike[];
  samples: SfxName[];
}

function EffectLayer({
  batch,
  surface,
  board,
  clear,
}: {
  batch: Batch;
  surface: Surface;
  board?: RefObject<HTMLDivElement>;
  clear: () => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const clearRef = useRef(clear);
  clearRef.current = clear;
  const { strikes, samples } = batch;
  useEffect(() => {
    const el = canvas.current;
    const ctx = el?.getContext('2d');
    const calm = prefersCalm();
    const length = (surface === 'preview' ? 1430 : surface === 'draft' ? 940 : 870) * (calm ? 1 : motionScale());
    const cells = new Map<string, HTMLElement>();
    board?.current
      ?.querySelectorAll<HTMLElement>(':scope > [data-square]')
      .forEach((node) => cells.set(node.dataset.square!, node));
    const start = performance.now();
    let frame = 0;
    // Measure the projected hit areas rather than guessing a flat square's position.
    function draw(now: number) {
      if (!ctx || !el || !strikes.length) return;
      const elapsed = (now - start) / length;
      if (elapsed > 1) return;
      const bounds = el.getBoundingClientRect();
      const width = bounds.width,
        height = bounds.height,
        dpr = Math.min(1.5, window.devicePixelRatio || 1);
      if (!width || !height) return;
      if (el.width !== Math.round(width * dpr) || el.height !== Math.round(height * dpr)) {
        el.width = Math.round(width * dpr);
        el.height = Math.round(height * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);
      strikes.forEach((strike, i) => {
        const delay = (i / strikes.length) * 0.35;
        const t = calm ? 0.46 : (elapsed - delay) / (1 - delay);
        if (t < 0) return;
        let points = strike.squares.slice(0, 14).flatMap((square) => {
          const b = cells.get(square)?.getBoundingClientRect();
          return b && b.width
            ? [
                {
                  x: b.left + b.width / 2 - bounds.left,
                  y: b.top + b.height / 2 - bounds.top,
                  r: Math.min(b.width, b.height * 1.65) * 0.62,
                },
              ]
            : [];
        });
        if (!points.length) {
          const x = (width * (i + 1)) / (strikes.length + 1);
          const y = height * (surface === 'draft' ? 0.55 : surface === 'board' ? 0.29 : 0.5);
          const r = Math.min(64, width / (2 * (strikes.length + 1)), height * 0.34);
          points =
            surface === 'preview'
              ? [
                  { x: x * 0.47, y, r: r * 0.67 },
                  { x: x * 1.47, y, r },
                ]
              : [{ x, y, r }];
        }
        paint(ctx, strike, points, t);
      });
      if (!calm) frame = requestAnimationFrame(draw);
    }
    frame = requestAnimationFrame(draw);
    // Board audio follows the move, independent of this animation's lifetime.
    const queue = soundQueue();
    if (surface !== 'board') {
      queue.after(12, () => chime(strikes));
      samples.forEach((sound, i) => queue.after(90 + i * 220, () => playSynth(sound)));
    }
    const stop = window.setTimeout(() => clearRef.current(), Math.max(length, 550));
    return () => {
      cancelAnimationFrame(frame);
      queue.clear();
      window.clearTimeout(stop);
    };
  }, [batch, surface, board]);
  if (!strikes.length) return null;
  return (
    <div
      className={styles[surface]}
      aria-hidden="true"
      data-modifier-effects={strikes.map((s) => s.spell.id).join(' ')}
    >
      <canvas ref={canvas} />
      {surface !== 'preview' && (
        <div className={styles.badges}>
          {strikes.map(({ spell, beat }, i) => (
            <div
              key={spell.id + i}
              data-beat={beat}
              className={styles.badge}
              style={{ '--glow': spell.color } as CSSProperties}
            >
              <ModifierIcon id={spell.id} size={22} />
              {strikes.length <= 2 && <span>{spell.name}</span>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function DraftEffects({ cards }: { cards: readonly { id: string }[] }) {
  const ids = cards.map((c) => c.id);
  const prior = useRef(ids);
  const [batch, set] = useState<Batch | null>(null);
  useEffect(() => {
    const added = newCards(prior.current, ids);
    prior.current = ids;
    if (added.length)
      set({ strikes: added.map((spell) => ({ spell, squares: [], sound: true, beat: 'pick' })), samples: [] });
  }, [ids]);
  return batch ? <EffectLayer batch={batch} surface="draft" clear={() => set(null)} /> : null;
}

export function BoardEffects({
  board,
  update,
}: {
  board: RefObject<HTMLDivElement>;
  update: Parameters<typeof strikesForUpdate>[1];
}) {
  const tracker = useRef(createEffectsTracker());
  // Keep scheduled check/impact sounds alive across fast replies, but cancel
  // them on leaving the match or entering a silent replay.
  const [queue] = useState(soundQueue);
  useEffect(() => queue.clear, [update.gameId, update.silent, queue]);
  const [batch, set] = useState<Batch | null>(null);
  useEffect(() => {
    const changed = tracker.current.audio.gameId !== update.gameId;
    const rewind = update.plies < tracker.current.audio.plies;
    if (rewind) queue.clear();
    const next = strikesForUpdate(tracker.current, update);
    if (update.silent || changed || rewind) set(null);
    next.samples.forEach((sound, i) => queue.after(90 + i * 220, () => playSynth(sound)));
    if (next.strikes.length) {
      chime(next.strikes);
      set({ strikes: next.strikes, samples: [] });
    }
  }, [update, queue]);
  return batch ? <EffectLayer batch={batch} board={board} surface="board" clear={() => set(null)} /> : null;
}

/** Inline, so the rules dialog keeps its focus trap and scrolling position. */
export function ModifierPreview({ id }: { id: string }) {
  const [seen, inspect] = useState<string>();
  const [batch, set] = useState<Batch | null>(null);
  const spell = signature(id);
  if (!spell) return null;
  function preview() {
    if (!spell) return;
    const sample = getEventSound(id);
    inspect(id);
    set({ strikes: [{ spell, sound: true, beat: 'ability', squares: [] }], samples: sample ? [sample] : [] });
  }
  return (
    <>
      <div className={styles.stage} style={{ '--glow': spell.color } as CSSProperties}>
        <button type="button" onClick={preview}>
          <Play size={16} fill="currentColor" />
          Preview effect
        </button>
        <div className={styles.show}>
          {batch && batch.strikes[0]?.spell.id === id ? (
            <EffectLayer batch={batch} surface="preview" clear={() => set(null)} />
          ) : (
            <ModifierIcon id={id} size={36} />
          )}
        </div>
      </div>
      {seen === id && <InkRun card={id} />}
    </>
  );
}
