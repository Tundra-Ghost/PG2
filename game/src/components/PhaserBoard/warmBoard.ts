import { setsInUse } from '../../gameCoreLite';
import { currentSkins } from '../../skins/choice';

/**
 * Gets the match board ready while the player drafts: loads the board's code and decodes the
 * piece images it will draw, so Start match shows the pieces on the board's first frame (#967).
 * Covers the player's own sets and Classic; an opponent's other set still loads when the board
 * opens. Safe to call more than once.
 */
export function warmMatchBoard(): void {
  // A failed early load is not an error: the board's own load shows the real one.
  import('./PhaserBoard').catch(() => {});
  import('./pieceTextures')
    .then(({ warmPieceImages, PIECE_TEXTURE_PX }) => {
      for (const set of new Set(['classic', ...setsInUse(currentSkins().choice)])) warmPieceImages(set, PIECE_TEXTURE_PX);
    })
    .catch(() => {});
}
