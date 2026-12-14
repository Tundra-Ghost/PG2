import type { Color, GameState, Piece, Square } from './types';
import { MODIFIER_IDS } from '../modifiers/ids';
import { statuePushMoves } from './statue';
import { cannonAttacks, cannonMoves, grasshopperMoves } from './hops';
import { affectsPiece } from '../modifiers/owner';
import { getVisibleSquares, isHopHidden } from './visibility';
import { checkableKings, isFrozen } from './team';
import { napkinMoves } from './napkins';
import { boardShape, castlingAllowedOn, fileIndex, pawnStartRankIndex, rankIndex, squareAt } from './board';
import { boonMoves } from './boons';
import { rulesVersion } from './rulesVersions';

/**
 * Void tiles are off the board: nothing may stand on, land on, or slide
 * through them (MOD-A005 storm, the statue; MOD-A003 used vents in rules version 1 games).
 */
export function isVoidSquare(state: GameState, sq: Square): boolean {
  return state.tiles.get(sq)?.isVoid === true;
}

/** Pseudo-legal squares a sliding piece can reach (stops at blockers/captures). */
export function slidingMoves(
  state: GameState,
  piece: Piece,
  directions: [number, number][],
): Square[] {
  const result: Square[] = [];
  const shape = boardShape(state);
  const f = fileIndex(piece.square);
  const r = rankIndex(piece.square);
  for (const [df, dr] of directions) {
    let cf = f + df;
    let cr = r + dr;
    for (let sq = squareAt(shape, cf, cr); sq; sq = squareAt(shape, cf, cr)) {
      if (isVoidSquare(state, sq)) break;
      const occupant = state.pieces.get(sq);
      if (occupant) {
        if (occupant.color !== piece.color) result.push(sq); // capture
        break; // blocked either way
      }
      result.push(sq);
      cf += df;
      cr += dr;
    }
  }
  return result;
}

function kingMoves(state: GameState, piece: Piece): Square[] {
  const result: Square[] = [];
  const f = fileIndex(piece.square);
  const r = rankIndex(piece.square);
  const shape = boardShape(state);
  for (let df = -1; df <= 1; df++) {
    for (let dr = -1; dr <= 1; dr++) {
      if (df === 0 && dr === 0) continue;
      const sq = squareAt(shape, f + df, r + dr);
      if (!sq) continue;
      const occupant = state.pieces.get(sq);
      if (!occupant || occupant.color !== piece.color) result.push(sq);
    }
  }

  // Castling — pseudo-legal (self-check and intermediate-check filtered in validateMove / getLegalMoves).
  // 8 ranks only, never in 2v1 (castlingAllowedOn): the Story wide boards castle as normal.
  const rights = state.flags.castlingRights[piece.color];
  const homeRank = piece.color === 'white' ? 0 : 7;
  if (castlingAllowedOn(state) && r === homeRank && f === 4) {
    // Kingside
    if (rights.kingSide) {
      const f1 = squareAt(shape, 5, homeRank)!;
      const g1 = squareAt(shape, 6, homeRank)!;
      const h1 = squareAt(shape, 7, homeRank)!;
      const rookPresent = state.pieces.get(h1);
      if (
        rookPresent &&
        rookPresent.type === 'rook' &&
        rookPresent.color === piece.color &&
        !state.pieces.has(f1) &&
        !state.pieces.has(g1) &&
        !isVoidSquare(state, f1) &&
        !isVoidSquare(state, g1)
      ) {
        result.push(g1);
      }
    }
    // Queenside
    if (rights.queenSide) {
      const d1 = squareAt(shape, 3, homeRank)!;
      const c1 = squareAt(shape, 2, homeRank)!;
      const b1 = squareAt(shape, 1, homeRank)!;
      const a1 = squareAt(shape, 0, homeRank)!;
      const rookPresent = state.pieces.get(a1);
      if (
        rookPresent &&
        rookPresent.type === 'rook' &&
        rookPresent.color === piece.color &&
        !state.pieces.has(d1) &&
        !state.pieces.has(c1) &&
        !state.pieces.has(b1) &&
        !isVoidSquare(state, d1) &&
        !isVoidSquare(state, c1) &&
        !isVoidSquare(state, b1)
      ) {
        result.push(c1);
      }
    }
  }

  return result;
}

function stepMoves(state: GameState, piece: Piece): Square[] {
  const result: Square[] = [];
  const f = fileIndex(piece.square);
  const r = rankIndex(piece.square);
  const shape = boardShape(state);
  for (let df = -1; df <= 1; df++) {
    for (let dr = -1; dr <= 1; dr++) {
      if (df === 0 && dr === 0) continue;
      const sq = squareAt(shape, f + df, r + dr);
      if (!sq) continue;
      const occupant = state.pieces.get(sq);
      if (!occupant || occupant.color !== piece.color) result.push(sq);
    }
  }
  return result;
}

/** Every (±a, ±b) and (±b, ±a) jump, without duplicates. (1,2) is the knight. */
function leaperVectors(a: number, b: number): [number, number][] {
  const seen = new Set<string>();
  const result: [number, number][] = [];
  for (const [x, y] of [[a, b], [b, a]]) {
    for (const sf of [1, -1]) {
      for (const sr of [1, -1]) {
        const v: [number, number] = [x * sf, y * sr];
        const key = v.join(',');
        if (seen.has(key)) continue;
        seen.add(key);
        result.push(v);
      }
    }
  }
  return result;
}

export const KNIGHT_VECTORS = leaperVectors(1, 2);
/** MOD-E020 Elephant: one or two squares diagonally (the two-step jumps). */
export const ELEPHANT_VECTORS = [...leaperVectors(1, 1), ...leaperVectors(2, 2)];
/** MOD-E011 Camel: three squares one way, one the other. */
export const CAMEL_VECTORS = leaperVectors(3, 1);

/** Pseudo-legal squares a leaper reaches: it jumps straight to each target, ignoring pieces between. */
export function leaperMoves(state: GameState, piece: Piece, vectors: [number, number][]): Square[] {
  const result: Square[] = [];
  const f = fileIndex(piece.square);
  const r = rankIndex(piece.square);
  const shape = boardShape(state);
  for (const [df, dr] of vectors) {
    const sq = squareAt(shape, f + df, r + dr);
    if (!sq) continue;
    const occupant = state.pieces.get(sq);
    if (!occupant || occupant.color !== piece.color) result.push(sq);
  }
  return result;
}

function knightMoves(state: GameState, piece: Piece): Square[] {
  return leaperMoves(state, piece, KNIGHT_VECTORS);
}

function pawnMoves(state: GameState, piece: Piece): Square[] {
  const result: Square[] = [];
  const f = fileIndex(piece.square);
  const r = rankIndex(piece.square);
  const shape = boardShape(state);
  const dir = piece.color === 'white' ? 1 : -1;
  const startRank = pawnStartRankIndex(shape, piece.color);

  // Single push
  const oneAhead = squareAt(shape, f, r + dir);
  if (oneAhead && !state.pieces.has(oneAhead) && !isVoidSquare(state, oneAhead)) {
    result.push(oneAhead);
    // Double push from the starting rank, or from any rank with MOD-E018 Zerg Rush
    if (r === startRank || affectsPiece(state, MODIFIER_IDS.zergRush, piece)) {
      const twoAhead = squareAt(shape, f, r + 2 * dir);
      if (twoAhead && !state.pieces.has(twoAhead)) {
        result.push(twoAhead);
      }
    }
  }

  // MOD-E014 Crab Rave: the owner's pawns may also step one square sideways
  // onto an empty square. Never a capture.
  if (affectsPiece(state, MODIFIER_IDS.crabRave, piece)) {
    for (const df of [-1, 1]) {
      const side = squareAt(shape, f + df, r);
      if (side && !state.pieces.has(side) && !isVoidSquare(state, side)) result.push(side);
    }
  }

  // Diagonal captures
  for (const df of [-1, 1]) {
    const capSq = squareAt(shape, f + df, r + dir);
    if (!capSq) continue;
    const occupant = state.pieces.get(capSq);
    if (occupant && occupant.color !== piece.color) {
      result.push(capSq);
    }
    // En passant
    if (capSq === state.flags.enPassantSquare) {
      result.push(capSq);
    }
  }

  return result;
}

/**
 * Returns pseudo-legal destination squares for a piece (does NOT filter self-check).
 * Used by moveValidator Stage 4 and checkmate/stalemate detection.
 */
export function getLegalMovesForPiece(state: GameState, piece: Piece): Square[] {
  // Story Piece Boons (engine/boons.ts) and Napkins (engine/napkins.ts, Pep Talk) add quiet moves. They never capture, so attacks leave them out.
  const extra = [...(state.boons ? boonMoves(state, piece) : []), ...(state.napkins ? napkinMoves(state, piece) : [])];
  const moves = extra.length ? [...new Set([...boardMoves(state, piece), ...extra])] : boardMoves(state, piece);
  // MOD-E009/E010/E004 rules version 2: the Amazon's, the Archbishop's and the
  // Chancellor's knight jump lands only on an empty square, so a jump into fog would show whether something stands
  // there. Under fog they jump only to squares they can see (online, the server and
  // the redacted view agree).
  if (hasQuietJump(state, piece)) {
    const visible = getVisibleSquares(state, piece.color);
    return visible ? moves.filter(to => visible.has(to) || !isKnightJump(piece.square, to)) : moves;
  }
  // MOD-E012/E013: under fog, a hop needs its whole path in view, like
  // Leap Of Faith, so a move never gives a hidden piece away (#157).
  if (piece.type !== 'grasshopper' && piece.type !== 'cannon') return moves;
  const visible = getVisibleSquares(state, piece.color);
  return visible ? moves.filter(to => !isHopHidden(state, piece.square, to, visible)) : moves;
}

/**
 * MOD-E009 Amazon, MOD-E010 Archbishop and MOD-E004 Chancellor, rules version 2:
 * their knight jump lands only on an empty square. It never captures, gives
 * check or threatens.
 */
export function hasQuietJump(state: GameState, piece: Piece): boolean {
  if (piece.type === 'queen' && piece.isAmazon) return rulesVersion(state, MODIFIER_IDS.slayQueen) >= 2;
  if (piece.type === 'archbishop') return rulesVersion(state, MODIFIER_IDS.holyKnight) >= 2;
  if (piece.type === 'chancellor') return rulesVersion(state, MODIFIER_IDS.chancellor) >= 2;
  return false;
}

/** True when `to` is a knight's jump from `from`. */
function isKnightJump(from: Square, to: Square): boolean {
  const df = Math.abs(fileIndex(to) - fileIndex(from));
  const dr = Math.abs(rankIndex(to) - rankIndex(from));
  return (df === 1 && dr === 2) || (df === 2 && dr === 1);
}

/** Moves on the real board, fog ignored. Threats and check use these. */
export function boardMoves(state: GameState, piece: Piece): Square[] {
  // MOD-A016: stepping into the statue pushes it (the piece stays put).
  return [...pieceMoves(state, piece).filter(sq => !isVoidSquare(state, sq)), ...statuePushMoves(state, piece)];
}

function pieceMoves(state: GameState, piece: Piece): Square[] {
  switch (piece.type) {
    case 'king':
      return kingMoves(state, piece);
    case 'queen': {
      const queenMoves = slidingMoves(state, piece, [
        [1, 0], [-1, 0], [0, 1], [0, -1],
        [1, 1], [1, -1], [-1, 1], [-1, -1],
      ]);
      // MOD-E009: the Amazon also jumps like a knight. Since rules version 2
      // the jump only lands on an empty square: it never captures or gives check.
      if (!piece.isAmazon) return queenMoves;
      const jumps = knightMoves(state, piece);
      return [...queenMoves, ...(hasQuietJump(state, piece) ? jumps.filter(sq => !state.pieces.has(sq)) : jumps)];
    }
    case 'rook':
      return slidingMoves(state, piece, [[1, 0], [-1, 0], [0, 1], [0, -1]]);
    case 'bishop':
      return slidingMoves(state, piece, [[1, 1], [1, -1], [-1, 1], [-1, -1]]);
    case 'knight':
      return knightMoves(state, piece);
    case 'elephant':
      // MOD-E020: one or two squares diagonally, jumping the square between
      return leaperMoves(state, piece, ELEPHANT_VECTORS);
    case 'nightrider':
      // MOD-E019: repeats one knight jump in a line while each landing square is empty
      return slidingMoves(state, piece, KNIGHT_VECTORS);
    case 'egg':
      // MOD-E016: an Egg never moves (it hatches on its own)
      return [];
    case 'camel':
      // MOD-E011: a (3,1) leaper
      return leaperMoves(state, piece, CAMEL_VECTORS);
    case 'pawn':
      return pawnMoves(state, piece);
    case 'chancellor':
      // MOD-E004: rook or knight movement.
      // Since Equivalent Exchange rules version 2 the knight move only lands on an empty square.
      return [
        ...slidingMoves(state, piece, [[1, 0], [-1, 0], [0, 1], [0, -1]]),
        ...(hasQuietJump(state, piece) ? knightMoves(state, piece).filter(sq => !state.pieces.has(sq)) : knightMoves(state, piece)),
      ];
    case 'archbishop':
      // MOD-E010: bishop or knight movement
      // Since Holy Knight rules version 2 the knight move only lands on an empty square.
      return [
        ...slidingMoves(state, piece, [[1, 1], [1, -1], [-1, 1], [-1, -1]]),
        ...(hasQuietJump(state, piece) ? knightMoves(state, piece).filter(sq => !state.pieces.has(sq)) : knightMoves(state, piece)),
      ];
    case 'cannon':
      // MOD-E013: slides like a rook, captures only over exactly one screen
      return cannonMoves(state, piece);
    case 'grasshopper':
      // MOD-E012: hops exactly one piece on a queen line, landing right behind it.
      // Rules v2 (rulesVersions.ts): it also slides like a rook.
      if (rulesVersion(state, MODIFIER_IDS.hopscotch) < 2) return grasshopperMoves(state, piece);
      return [...slidingMoves(state, piece, [[1, 0], [-1, 0], [0, 1], [0, -1]]), ...grasshopperMoves(state, piece)];
    case 'bodyguard':
      // MOD-E017: steps like a King, never castles
    case 'royal_guard':
      // MOD-E003: steps like a king, never castles, can be captured
      return stepMoves(state, piece);
    // MOD-E001: a Pigeon moves like a knight (it also hops on its own)
    case 'pigeon':
      // Story boss "My Horse Can Fly": this Pigeon may also move like a rook.
      if (piece.isFlying) return [...knightMoves(state, piece), ...slidingMoves(state, piece, [[1, 0], [-1, 0], [0, 1], [0, -1]])];
      return knightMoves(state, piece);
  }
}

/**
 * Returns all squares attacked by a given color (for check detection).
 * Pawns attack diagonally even if no piece is there.
 */
export function getAttackSquares(state: GameState, color: Color): Set<Square> {
  const attacked = new Set<Square>();
  for (const piece of state.pieces.values()) {
    if (piece.color !== color) continue;
    // 2v1: frozen pieces are obstacles. They attack nothing and give no check.
    if (isFrozen(state, piece)) continue;
    for (const sq of pieceAttackSquares(state, piece)) attacked.add(sq);
  }
  return attacked;
}

/** Squares one piece attacks. */
export function pieceAttackSquares(state: GameState, piece: Piece): Square[] {
  // MOD-D002: Ghost Pieces never give check.
  if (piece.isGhost) return [];
  // MOD-B007 rules version 2: a pacifist attacks nothing, so it never gives check or guards a square.
  if (piece.isPacifist && rulesVersion(state, MODIFIER_IDS.conscientiousObjector) >= 2) return [];
  if (piece.type === 'pawn') {
    const f = fileIndex(piece.square);
    const r = rankIndex(piece.square);
    const shape = boardShape(state);
    const dir = piece.color === 'white' ? 1 : -1;
    const result: Square[] = [];
    for (const df of [-1, 1]) {
      const sq = squareAt(shape, f + df, r + dir);
      if (sq) result.push(sq);
    }
    return result;
  }
  // MOD-E013: a Cannon's quiet slides threaten nothing; only squares past a screen do.
  if (piece.type === 'cannon') return [...cannonAttacks(state, piece)];
  // MOD-E009/E010/E004 rules version 2: a knight jump that never captures threatens nothing.
  if (hasQuietJump(state, piece)) return boardMoves(state, piece).filter(sq => !isKnightJump(piece.square, sq));
  // For king/queen/rook/bishop/knight — use their move squares as attacks
  // (excluding castling moves from attack coverage)
  return getLegalMovesForPieceNocastle(state, piece);
}

/** getLegalMovesForPiece without castling — used purely for attack-square calculation */
function getLegalMovesForPieceNocastle(state: GameState, piece: Piece): Square[] {
  if (piece.type === 'king') {
    const result: Square[] = [];
    const f = fileIndex(piece.square);
    const r = rankIndex(piece.square);
    const shape = boardShape(state);
    for (let df = -1; df <= 1; df++) {
      for (let dr = -1; dr <= 1; dr++) {
        if (df === 0 && dr === 0) continue;
        const sq = squareAt(shape, f + df, r + dr);
        if (!sq) continue;
        const occupant = state.pieces.get(sq);
        if (!occupant || occupant.color !== piece.color) result.push(sq);
      }
    }
    return result;
  }
  return boardMoves(state, piece);
}

/**
 * True if `sq` is attacked by any piece of `byColor`.
 */
export function isSquareAttacked(state: GameState, sq: Square, byColor: Color): boolean {
  return attackedAmong(state, byColor, [sq]).size > 0;
}

/**
 * Plain pieces that cannot reach `target` by their shape alone, whatever
 * stands between. A cheap test before listing a piece's attacks. Only the
 * standard shapes are known here; anything else (cards, extra moves) answers
 * true and is listed in full.
 */
function cannotReach(piece: Piece, target: Square): boolean {
  if (piece.isAmazon || piece.isFlying) return false;
  const df = Math.abs(fileIndex(target) - fileIndex(piece.square));
  const dr = Math.abs(rankIndex(target) - rankIndex(piece.square));
  switch (piece.type) {
    case 'rook':
      return df !== 0 && dr !== 0;
    case 'bishop':
      return df !== dr;
    case 'queen':
      return df !== 0 && dr !== 0 && df !== dr;
    case 'knight':
    case 'pigeon':
      return !((df === 1 && dr === 2) || (df === 2 && dr === 1));
    case 'king':
      return df > 1 || dr > 1;
    default:
      return false;
  }
}

/** Which of `targets` the pieces of `byColor` attack. Same answer as getAttackSquares, but stops once every target is hit. */
function attackedAmong(state: GameState, byColor: Color, targets: Square[]): Set<Square> {
  const hit = new Set<Square>();
  for (const piece of state.pieces.values()) {
    if (piece.color !== byColor) continue;
    if (targets.every(t => hit.has(t) || cannotReach(piece, t))) continue;
    if (isFrozen(state, piece)) continue;
    for (const sq of pieceAttackSquares(state, piece)) if (targets.includes(sq)) hit.add(sq);
    if (hit.size === targets.length) break;
  }
  return hit;
}

/**
 * The kings of `color` that are in check. In 2v1 only last kings and the
 * bot's king can be in check (engine/team.ts).
 */
export function checkedKings(state: GameState, color: Color): Piece[] {
  const kings = checkableKings(state, color);
  if (kings.length === 0) return [];
  const attacked = attackedAmong(state, color === 'white' ? 'black' : 'white', kings.map(king => king.square));
  return kings.filter(king => attacked.has(king.square));
}

/**
 * True if `color`'s king is currently in check. In 2v1, white is in check
 * when either active friend's last king is: no team self-check.
 */
export function isInCheck(state: GameState, color: Color): boolean {
  return checkedKings(state, color).length > 0;
}
