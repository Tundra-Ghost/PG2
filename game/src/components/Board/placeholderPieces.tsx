import type { CSSProperties } from 'react';
import type { Color } from '@pigeon-chess/game-core';
import { shownLook, type SquareView } from './boardView';
import { pieceSet, sideSkinFor, type BoardSkins } from '../../skins/packs';
import { pieceSvgMarkup } from '../../skins/pieceSvg';
import { bottomOf, facingFor, hasPigeonSprite, pigeonSheet } from '../../skins/pigeonSprites';
import { pieceSetFor } from '../../gameCoreLite';
import styles from './Board.module.css';

/** Pixel size of a placeholder piece's SVG (the board texture's size, so both look the same). */
const SVG_PX = 128;

const urls = new Map<string, string | null>();

/** The SVG a piece set draws for a piece, as a URL, or null when it has none. */
function pieceUrl(set: string, type: string, color: Color): string | null {
  const key = `${set}:${type}:${color}`;
  const known = urls.get(key);
  if (known !== undefined) return known;
  const svg = pieceSvgMarkup(set, type, color, SVG_PX);
  const url = svg ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}` : null;
  urls.set(key, url);
  return url;
}

/** A Pigeon Set piece: its sheet, cropped to the first idle frame (as the board shows it). */
export interface SheetLook {
  url: string;
  /** The sheet's size and the frame's place on it, in sheet pixels. */
  sheet: { w: number; h: number };
  frame: { x: number; y: number; w: number; h: number };
}

export type PlaceholderLook = { alpha: number } & ({ src: string } | { sprite: SheetLook });

/** The board's first frame for a Pigeon Set piece facing `facing`'s way, or null without a sheet. */
function sheetLook(type: string, color: Color, bottom: Color): SheetLook | null {
  const sheet = pigeonSheet(type, color, facingFor(color, bottom));
  const frame = sheet?.meta.states.idle?.frames[0];
  if (!sheet || !frame) return null;
  const rects = Object.values(sheet.meta.states).flatMap(state => state?.frames ?? []);
  return {
    url: sheet.url,
    sheet: { w: Math.max(...rects.map(r => r.x + r.w)), h: Math.max(...rects.map(r => r.y + r.h)) },
    frame,
  };
}

/**
 * What the board draws on a square before its Phaser picture is ready (#967): the same piece the
 * scene will draw, in the same look and skin, or null. It goes by the square's view, as the scene
 * does, so a piece the viewer may not see (fog, a cup, a mask) is never given away. `bottom` is
 * the colour at the bottom of the screen (Pigeon Set pieces face the other side).
 */
export function placeholderPiece(view: SquareView, skins: BoardSkins, bottom: Color = 'white'): PlaceholderLook | null {
  const shown = shownLook(view);
  if (!shown || !view.piece) return null;
  const { color } = view.piece;
  const set = pieceSetFor(sideSkinFor(skins, color, view.piece.seat), shown);
  const alpha = view.ghost ? 0.55 : view.frozenPiece ? 0.7 : 1;
  if (pieceSet(set).sprites === true && hasPigeonSprite(shown)) {
    const sprite = sheetLook(shown, color, bottom);
    if (sprite) return { sprite, alpha };
  }
  const src = pieceUrl(set, shown, color) ?? pieceUrl('classic', shown, color);
  return src ? { src, alpha } : null;
}

/** CSS that crops a sheet to one frame, filling its box. */
function spriteStyle({ url, sheet, frame }: SheetLook, alpha: number): CSSProperties {
  const px = sheet.w === frame.w ? 0 : (frame.x / (sheet.w - frame.w)) * 100;
  const py = sheet.h === frame.h ? 0 : (frame.y / (sheet.h - frame.h)) * 100;
  return {
    backgroundImage: `url(${url})`,
    backgroundSize: `${(sheet.w / frame.w) * 100}% ${(sheet.h / frame.h) * 100}%`,
    backgroundPosition: `${px}% ${py}%`,
    ...(alpha < 1 ? { opacity: alpha } : {}),
  };
}

/**
 * The starting pieces as plain images over the board's CSS squares, while the Phaser picture
 * loads. The board swaps to Phaser in one frame once its first picture is drawn, so a new board
 * never shows empty squares, with or without motion.
 */
export function PlaceholderPieces({ views, skins }: { views: SquareView[]; skins: BoardSkins }) {
  const bottom = bottomOf(views.map(view => view.square));
  return (
    <div className={styles.placeholderPieces} aria-hidden="true" data-board-placeholder="">
      {views.map(view => {
        const piece = placeholderPiece(view, skins, bottom);
        return (
          <span key={view.square}>
            {piece && 'src' in piece && <img src={piece.src} alt="" draggable={false} style={piece.alpha < 1 ? { opacity: piece.alpha } : undefined} />}
            {piece && 'sprite' in piece && <i className={styles.placeholderSprite} style={spriteStyle(piece.sprite, piece.alpha)} />}
          </span>
        );
      })}
    </div>
  );
}
