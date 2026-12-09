import { setsInUse } from '../../gameCoreLite';
import { currentSkins } from '../../skins/choice';

/**
 * Gets the match board ready while the player drafts: loads the board's code and decodes the
 * piece images it will draw, so Start match shows the pieces on the board's first frame (#967).
 * Safe to call more than once.
 */
export function warmMatchBoard(): void {
  void import('./PhaserBoard');
  void import('./pieceTextures').then(({ warmPieceImages, PIECE_TEXTURE_PX }) => {
    for (const set of new Set(['classic', ...setsInUse(currentSkins().choice)])) warmPieceImages(set, PIECE_TEXTURE_PX);
  });
}
