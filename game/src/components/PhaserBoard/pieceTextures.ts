import type { Color } from '@pigeon-chess/game-core';
import { pieceSvgMarkup } from '../../skins/pieceSvg';

export { PIECE_TYPES } from '../../skins/pieceSvg';

export function pieceTextureKey(type: string, color: Color, set = 'classic'): string {
  return `piece-${set}-${color}-${type}`;
}

/**
 * One piece drawn onto a canvas, ready to become a texture. Resolves null
 * when the browser cannot draw the SVG, so the board can fall back to a glyph.
 */
export function renderPieceCanvas(type: string, color: Color, size: number, set = 'classic'): Promise<HTMLCanvasElement | null> {
  const svg = pieceSvgMarkup(set, type, color, size);
  if (!svg) return Promise.resolve(null);
  return new Promise(resolve => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      if (!ctx) return resolve(null);
      // The drop shadow is baked in here rather than added as a WebGL effect.
      ctx.shadowColor = 'rgba(0, 0, 0, 0.5)';
      ctx.shadowBlur = size * 0.05;
      ctx.shadowOffsetY = size * 0.025;
      ctx.drawImage(img, 0, 0, size, size);
      resolve(canvas);
    };
    img.onerror = () => resolve(null);
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  });
}

/** Text stand-ins for when a piece image fails to load. */
export const PIECE_GLYPHS: Record<string, string> = {
  king: '♚', queen: '♛', rook: '♜', bishop: '♝', knight: '♞', pawn: '♟',
  chancellor: 'C', archbishop: 'Ab', elephant: 'E', camel: 'L', nightrider: 'NN', egg: 'O', cup: 'U', mask: 'M', royal_guard: 'G', pigeon: 'P', cannon: 'Cn', grasshopper: 'Gh', bodyguard: 'Bg',
};
