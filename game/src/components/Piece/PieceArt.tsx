import { useLayoutEffect, useRef, type CSSProperties } from 'react';
import type { Color, PieceType } from '@pigeon-chess/game-core';
import { hasClassicArt, paletteStyle, piecePalette, pieceSvg } from '../../skins/pieceSvg';
import { pieceSet } from '../../skins/packs';
import { pigeonStill } from '../../skins/pigeonSprites';
import styles from './PieceArt.module.css';

// Piece art lives behind this one component (and the board's textures, which
// use the same skins/pieceSvg). A piece set (#245) swaps the drawing and its
// colours without touching the board.

export function hasPieceArt(type: PieceType): boolean {
  return hasClassicArt(type);
}

interface PieceArtProps {
  type: PieceType;
  color: Color;
  className?: string;
  /** A piece set id (#245). */
  set?: string;
}

/** Styles inside the shadow root, matching `.art svg` in PieceArt.module.css. */
const SHADOW_CSS = 'svg{display:block;width:100%;height:100%;overflow:visible}';

/**
 * Art drawn with text glyphs (the ASCII and Phosphor sets) goes in a shadow root.
 * The span is aria-hidden for screen readers, and the shadow root keeps the glyphs
 * out of the page's text too (copy, reader view, find), so they are never read as
 * a string of symbols. The look is the same: fonts and CSS variables still reach it.
 */
function GlyphArt({ svg, className, style }: { svg: string; className: string; style: CSSProperties }) {
  const host = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const el = host.current;
    if (!el) return;
    const root = el.shadowRoot ?? el.attachShadow({ mode: 'open' });
    root.innerHTML = `<style>${SHADOW_CSS}</style>${svg}`;
  }, [svg]);
  return <span ref={host} className={className} style={style} aria-hidden="true" data-glyph-art="" />;
}

export default function PieceArt({ type, color, className, set = 'classic' }: PieceArtProps) {
  // A sprite set (the Pigeon Set) shows its still pose; the board animates it.
  const still = pieceSet(set).sprites ? pigeonStill(type, color) : null;
  if (still) {
    return (
      <span className={[styles.art, styles.sprite, className].filter(Boolean).join(' ')} aria-hidden="true">
        <img src={still} alt="" draggable={false} />
      </span>
    );
  }
  const svg = pieceSvg(set, type) ?? pieceSvg(set, 'pawn') ?? '';
  const style = paletteStyle(piecePalette(set, color)) as CSSProperties;
  const classes = [styles.art, styles[color], set === 'classic' ? styles.classic : '', className].filter(Boolean).join(' ');
  if (svg.includes('<text')) return <GlyphArt svg={svg} className={classes} style={style} />;
  return (
    <span
      className={classes}
      style={style}
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}
