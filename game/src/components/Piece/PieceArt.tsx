import type { CSSProperties } from 'react';
import type { Color, PieceType } from '@pigeon-chess/game-core';
import { hasClassicArt, paletteStyle, piecePalette, pieceSvg } from '../../skins/pieceSvg';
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
  /** A piece set id. The classic set keeps its CSS colours, so high-contrast mode still applies. */
  set?: string;
}

export default function PieceArt({ type, color, className, set = 'classic' }: PieceArtProps) {
  const svg = pieceSvg(set, type) ?? pieceSvg(set, 'pawn') ?? '';
  const style = set === 'classic' ? undefined : (paletteStyle(piecePalette(set, color)) as CSSProperties);
  return (
    <span
      className={[styles.art, styles[color], className].filter(Boolean).join(' ')}
      style={style}
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}
