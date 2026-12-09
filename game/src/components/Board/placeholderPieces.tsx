import type { CSSProperties } from 'react';
import type { Color } from '@pigeon-chess/game-core';
import { shownLook, type SquareView } from './boardView';
import { pieceSet, sideSkinFor, type BoardSkins } from '../../skins/packs';
import { pieceSvgMarkup } from '../../skins/pieceSvg';
import { hasPigeonSprite, pigeonStill } from '../../skins/pigeonSprites';
import { pieceSetFor } from '../../gameCoreLite';
import styles from './Board.module.css';

/** Pixel size of a placeholder piece's SVG (the board texture's size, so both look the same). */
const SVG_PX = 128;

const urls = new Map<string, string | null>();

/** The image a piece set draws for a piece, as a URL, or null when it has none. */
function pieceUrl(set: string, type: string, color: Color): string | null {
  const key = `${set}:${type}:${color}`;
  const known = urls.get(key);
  if (known !== undefined) return known;
  let url: string | null = null;
  if (pieceSet(set).sprites === true && hasPigeonSprite(type)) url = pigeonStill(type, color);
  if (!url) {
    const svg = pieceSvgMarkup(set, type, color, SVG_PX);
    url = svg ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}` : null;
  }
  urls.set(key, url);
  return url;
}

/**
 * What the board draws on a square before its Phaser picture is ready (#967): the same piece the
 * scene will draw, in the same look and skin, or null. It goes by the square's view, as the scene
 * does, so a piece the viewer may not see (fog, a cup, a mask) is never given away.
 */
export function placeholderPiece(view: SquareView, skins: BoardSkins): { src: string; alpha: number } | null {
  const shown = shownLook(view);
  if (!shown || !view.piece) return null;
  const { color } = view.piece;
  const set = pieceSetFor(sideSkinFor(skins, color, view.piece.seat), shown);
  const src = pieceUrl(set, shown, color) ?? pieceUrl('classic', shown, color);
  if (!src) return null;
  return { src, alpha: view.ghost ? 0.55 : view.frozenPiece ? 0.7 : 1 };
}

/**
 * The starting pieces as plain images over the board's CSS squares, while the Phaser picture
 * loads. The board swaps to Phaser in one frame once its first picture is drawn, so a new board
 * never shows empty squares, with or without motion.
 */
export function PlaceholderPieces({ views, skins }: { views: SquareView[]; skins: BoardSkins }) {
  return (
    <div className={styles.placeholderPieces} aria-hidden="true" data-board-placeholder="">
      {views.map(view => {
        const piece = placeholderPiece(view, skins);
        return (
          <span key={view.square}>
            {piece && <img src={piece.src} alt="" draggable={false} style={piece.alpha < 1 ? ({ opacity: piece.alpha } as CSSProperties) : undefined} />}
          </span>
        );
      })}
    </div>
  );
}
