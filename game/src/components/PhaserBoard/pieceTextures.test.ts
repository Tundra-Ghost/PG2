import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/** A stand-in Image: loads or fails as told, and counts how many were made. */
let made = 0;
let fail = false;
class FakeImage {
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  constructor() {
    made++;
  }
  set src(_url: string) {
    queueMicrotask(() => (fail ? this.onerror?.() : this.onload?.()));
  }
}

describe('piece image cache', () => {
  beforeEach(() => {
    vi.resetModules();
    made = 0;
    fail = false;
    vi.stubGlobal('Image', FakeImage);
    // No DOM in these tests: a canvas is a plain object with a 2D context that draws nothing.
    vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0, getContext: () => ({ drawImage: () => {} }) }) });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('decodes a piece once and gives each board its own canvas', async () => {
    const { renderPieceCanvas, warmPieceImages, PIECE_TEXTURE_PX, PIECE_TYPES } = await import('./pieceTextures');
    warmPieceImages('classic', PIECE_TEXTURE_PX);
    const warmed = made;
    expect(warmed).toBe(PIECE_TYPES.length * 2);
    const a = await renderPieceCanvas('knight', 'white', PIECE_TEXTURE_PX);
    const b = await renderPieceCanvas('knight', 'white', PIECE_TEXTURE_PX);
    expect(made).toBe(warmed);
    expect(a).not.toBeNull();
    expect(a).not.toBe(b);
  });

  it('forgets a failed decode, so the next board tries again', async () => {
    const { renderPieceCanvas, PIECE_TEXTURE_PX } = await import('./pieceTextures');
    fail = true;
    expect(await renderPieceCanvas('rook', 'black', PIECE_TEXTURE_PX)).toBeNull();
    // Let the eviction run.
    await Promise.resolve();
    fail = false;
    expect(await renderPieceCanvas('rook', 'black', PIECE_TEXTURE_PX)).not.toBeNull();
    expect(made).toBe(2);
  });
});
