import type { CSSProperties } from 'react';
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
  return (
    <span
      className={[styles.art, styles[color], set === 'classic' ? styles.classic : '', className].filter(Boolean).join(' ')}
      style={style}
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}
