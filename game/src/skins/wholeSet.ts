import { MIX_PIECE_TYPES, PIECE_SET_IDS, SINGLE_PIECE_SETS, setsInUse, type MixPieceType, type PieceMix, type PieceSetId } from '../gameCoreLite';
import { pieceSet } from './packs';

type Side = { pieces: PieceSetId; mix?: PieceMix };

const TYPE_NAME: Record<MixPieceType, string> = { king: 'King', queen: 'Queen', rook: 'Rooks', bishop: 'Bishops', knight: 'Knights', pawn: 'Pawns' };

/** Sets the player owns whole (`pieces:<set>`), so all six types can use them at once. */
export function wholeSetIds(has: (id: string) => boolean): PieceSetId[] {
  return PIECE_SET_IDS.filter(set => !SINGLE_PIECE_SETS[set] && has(`pieces:${set}`));
}

/** The set every piece is drawn in, or null for a mixed set. */
export function wholeSetOf(side: Side): PieceSetId | null {
  const sets = setsInUse(side);
  return sets.length === 1 ? sets[0] : null;
}

/** All six types in one set: the mix is cleared. */
export function wholeSetChoice(set: PieceSetId): { pieces: PieceSetId; mix: undefined } {
  return { pieces: set, mix: undefined };
}

/**
 * Single-piece picks (a set owned only for one type, like Gerald's Crown) that using
 * `set` whole would replace, as "Gerald's Crown King".
 */
export function replacedSingles(side: Side, set: PieceSetId, has: (id: string) => boolean): string[] {
  return MIX_PIECE_TYPES.flatMap(type => {
    const now = side.mix?.[type];
    if (!now || now === set) return [];
    const single = !!SINGLE_PIECE_SETS[now] || !has(`pieces:${now}`);
    return single ? [`${pieceSet(now).name} ${TYPE_NAME[type]}`] : [];
  });
}

/**
 * The short note shown after a whole set replaces single-piece picks, or null.
 * `inScrapbook` says where to pick them again: below, or in Scrapbook.
 */
export function wholeSetNote(side: Side, set: PieceSetId, has: (id: string) => boolean, inScrapbook = false): string | null {
  const lost = replacedSingles(side, set, has);
  if (!lost.length) return null;
  const list = lost.length === 1 ? lost[0] : `${lost.slice(0, -1).join(', ')} and ${lost[lost.length - 1]}`;
  const again = `Pick ${lost.length === 1 ? 'it' : 'them'} again ${inScrapbook ? 'below' : 'in Scrapbook, Your set,'} to bring ${lost.length === 1 ? 'it' : 'them'} back.`;
  return `${pieceSet(set).name} now on every piece. This replaced your ${list}. ${again}`;
}

/** The status line after the Whole or Mixed badge. */
export function setStatus(side: Side): string {
  const whole = wholeSetOf(side);
  return whole ? `Every piece uses ${pieceSet(whole).name}.` : 'Your pieces use different sets.';
}
