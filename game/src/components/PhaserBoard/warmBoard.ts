import { setsInUse } from '../../gameCoreLite';
import { currentSkins } from '../../skins/choice';

/**
 * Gets the match board ready while the player drafts: loads the board's code and decodes the
 * piece images it will draw, so Start match shows the pieces on the board's first frame (#967).
 * Covers the player's own sets and Classic (and, for the Pigeon Set, its sprite sheets); an
 * opponent's other set still loads when the board opens. Safe to call more than once.
 */
export function warmMatchBoard(): void {
  // A failed early load is not an error: the board's own load shows the real one.
  import('./PhaserBoard').catch(() => {});
  import('./pieceTextures')
    .then(({ warmPieceImages, PIECE_TEXTURE_PX }) => {
      for (const set of new Set(['classic', ...setsInUse(currentSkins().choice)])) warmPieceImages(set, PIECE_TEXTURE_PX);
    })
    .catch(() => {});
  // Pigeon Set: fetch the sprite sheets the board and its placeholder pieces show (both facings,
  // since the side at the bottom is not known yet), so neither waits for the network.
  const sets = setsInUse(currentSkins().choice);
  Promise.all([import('../../skins/packs'), import('../../skins/pigeonSprites'), import('../../skins/pieceSvg')])
    .then(([{ pieceSet }, { hasPigeonSprite, pigeonSheet }, { PIECE_TYPES }]) => {
      if (!sets.some(set => pieceSet(set).sprites === true)) return;
      for (const type of PIECE_TYPES) {
        if (!hasPigeonSprite(type)) continue;
        for (const color of ['white', 'black'] as const) {
          for (const facing of ['n', 's'] as const) {
            const url = pigeonSheet(type, color, facing)?.url;
            if (url && !warmed.has(url)) {
              const img = new Image();
              img.src = url;
              warmed.set(url, img);
            }
          }
        }
      }
    })
    .catch(() => {});
}

/** Sheets fetched early, kept so the browser keeps them. */
const warmed = new Map<string, HTMLImageElement>();
