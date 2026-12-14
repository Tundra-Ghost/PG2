import { CATEGORY_COLORS, type ModifierCard } from '@pigeon-chess/game-core';
import { useEffect, useRef, useState } from 'react';
import { motionScale, prefersCalm } from '../../settings';
import { BEAT_MS } from './draftMotion';
import styles from './PointsMeter.module.css';

type Block = { id: string; pct: number; category: ModifierCard['category'] };

/**
 * The meter's blocks with any just removed put back where they were, so they can shrink away:
 * `gone` are blocks from the last draw that are no longer there.
 */
export function withLeaving(prev: readonly Block[], now: readonly Block[], gone: ReadonlySet<string>): (Block & { leaving?: true })[] {
  const out: (Block & { leaving?: true })[] = [...now];
  prev.forEach((block, i) => {
    if (gone.has(block.id) && !now.some(b => b.id === block.id)) out.splice(Math.min(i, out.length), 0, { ...block, leaving: true });
  });
  return out;
}

interface PointsMeterProps {
  cards: readonly ModifierCard[];
  budget: number;
  /** For the meter's name: "Your points", "Egg's points". */
  label: string;
  className?: string;
}

/**
 * The meter for a draft: one block per card that costs points, each as wide as its cost, out of the budget
 * plus what refund cards (Cursed) give back. The refunded room shows as a striped zone at the meter's end,
 * under the blocks, so the empty space after the blocks is exactly what is left.
 */
export function meterBlocks(cards: readonly ModifierCard[], budget: number): {
  blocks: { id: string; pct: number; category: ModifierCard['category'] }[];
  refundPct: number;
} {
  const spent = cards.reduce((sum, card) => sum + Math.max(0, card.cost), 0);
  const refund = cards.reduce((sum, card) => sum + Math.max(0, -card.cost), 0);
  const scale = Math.max(budget + refund, spent) || 1;
  return {
    blocks: cards.filter(card => card.cost > 0).map(card => ({ id: card.id, pct: (card.cost / scale) * 100, category: card.category })),
    refundPct: (refund / scale) * 100,
  };
}

/**
 * The draft's points as one segmented meter: each drafted card is a block in its category colour,
 * as wide as its cost, with a gap between blocks, so neighbours never run together whatever their
 * colours. Over budget, the meter is outlined in red and says so.
 */
export default function PointsMeter({ cards, budget, label, className }: PointsMeterProps) {
  const used = cards.reduce((sum, card) => sum + card.cost, 0);
  const left = budget - used;
  const { blocks, refundPct } = meterBlocks(cards, budget);
  // A new block grows in from nothing and a removed one shrinks away (one beat, draftMotion.ts).
  // Blocks already there when the meter first draws just show.
  const known = useRef<Set<string> | null>(null);
  const last = useRef<Block[]>(blocks);
  const [fresh, setFresh] = useState<ReadonlySet<string>>(() => new Set());
  const [gone, setGone] = useState<{ ids: ReadonlySet<string>; blocks: Block[] }>({ ids: new Set(), blocks: [] });
  const key = blocks.map(b => b.id).join(',');
  useEffect(() => {
    const before = known.current;
    const prevBlocks = last.current;
    known.current = new Set(blocks.map(b => b.id));
    last.current = blocks;
    const added = before && !prefersCalm() ? blocks.filter(b => !before.has(b.id)).map(b => b.id) : [];
    const removed = before && !prefersCalm() ? prevBlocks.filter(b => !known.current!.has(b.id)).map(b => b.id) : [];
    // Nothing new or gone (a reorder): clear any beat left over from a change cut short.
    if (added.length === 0 && removed.length === 0) {
      setFresh(f => (f.size ? new Set() : f));
      setGone(g => (g.ids.size ? { ids: new Set(), blocks: [] } : g));
      return;
    }
    setFresh(new Set(added));
    setGone({ ids: new Set(removed), blocks: prevBlocks });
    const timer = window.setTimeout(() => {
      setFresh(new Set());
      setGone({ ids: new Set(), blocks: [] });
    }, BEAT_MS * motionScale());
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  const shown = gone.ids.size > 0 ? withLeaving(gone.blocks, blocks, gone.ids) : blocks;
  return (
    <span
      className={`${styles.meter} ${left < 0 ? styles.over : ''} ${className ?? ''}`}
      role="meter"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={budget}
      aria-valuenow={Math.min(budget, Math.max(0, used))}
      aria-valuetext={`${used < 0 ? `${-used} points back` : `${used} of ${budget} points used`}, ${left < 0 ? `${-left} over` : `${left} left`}`}
    >
      {shown.map(block => (
        <span
          key={block.id}
          className={`${styles.block} ${'leaving' in block ? styles.blockGone : fresh.has(block.id) ? styles.blockNew : ''}`}
          style={{ width: `calc(${block.pct}% - 2px)`, background: CATEGORY_COLORS[block.category] }}
        />
      ))}
      {refundPct > 0 && <span className={styles.refund} style={{ width: `${refundPct}%` }} />}
    </span>
  );
}
