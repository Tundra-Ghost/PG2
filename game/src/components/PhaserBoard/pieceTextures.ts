import type { Color } from '@pigeon-chess/game-core';
import { pieceSvgMarkup } from '../../skins/pieceSvg';

import { PIECE_TYPES } from '../../skins/pieceSvg';

export { PIECE_TYPES };

export function pieceTextureKey(type: string, color: Color, set = 'classic'): string {
  return `piece-${set}-${color}-${type}`;
}

/** Pixel size of a piece texture: twice the drawn size, so pieces stay sharp. */
export const PIECE_TEXTURE_PX = 128;

/** Decoded piece images by set, colour, type and size, so a new board does not decode them again. */
const decoded = new Map<string, Promise<HTMLImageElement | null>>();

function pieceImage(type: string, color: Color, size: number, set: string): Promise<HTMLImageElement | null> {
  const key = `${pieceTextureKey(type, color, set)}@${size}`;
  const known = decoded.get(key);
  if (known) return known;
  const svg = pieceSvgMarkup(set, type, color, size);
  if (!svg) return Promise.resolve(null);
  const job = new Promise<HTMLImageElement | null>(resolve => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  });
  decoded.set(key, job);
  // A failed decode is not kept, so the next board tries again.
  void job.then(img => {
    if (!img) decoded.delete(key);
  });
  return job;
}

/**
 * Decodes a set's piece images ahead of time (the draft screen calls this), so the match board
 * has its pieces on its first frame instead of an empty board (#967).
 */
export function warmPieceImages(set: string, size: number): void {
  for (const type of PIECE_TYPES) for (const color of ['white', 'black'] as Color[]) void pieceImage(type, color, size, set);
}

/**
 * One piece drawn onto a canvas, ready to become a texture. Resolves null
 * when the browser cannot draw the SVG, so the board can fall back to a glyph.
 * Each board gets its own canvas (Phaser owns a texture's canvas); the image is shared.
 */
export function renderPieceCanvas(type: string, color: Color, size: number, set = 'classic'): Promise<HTMLCanvasElement | null> {
  return pieceImage(type, color, size, set).then(img => {
    if (!img) return null;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    // The drop shadow is baked in here rather than added as a WebGL effect.
    ctx.shadowColor = 'rgba(0, 0, 0, 0.5)';
    ctx.shadowBlur = size * 0.05;
    ctx.shadowOffsetY = size * 0.025;
    ctx.drawImage(img, 0, 0, size, size);
    return canvas;
  });
}

/** Text stand-ins for when a piece image fails to load. */
export const PIECE_GLYPHS: Record<string, string> = {
  king: '♚', queen: '♛', rook: '♜', bishop: '♝', knight: '♞', pawn: '♟',
  chancellor: 'C', archbishop: 'Ab', elephant: 'E', camel: 'L', nightrider: 'NN', egg: 'O', cup: 'U', mask: 'M', royal_guard: 'G', pigeon: 'P', cannon: 'Cn', grasshopper: 'Gh', bodyguard: 'Bg',
};
