import type { ModifierDefinition } from '../types';
import type { Color, GameState, MoveRecord, Piece, PieceType } from '../../engine/types';
import { appendGameEvent, cloneState } from '../../engine/gameLoop';
import { prngPickIndex } from '../../engine/prng';
import { MODIFIER_IDS } from '../ids';
import { activatingCovers, activatingKey, keyColor, keySeat } from '../owner';
import { armyType } from '../army';
import { isCup } from './shell-game';
import { isPokerFaced, pokerFaceNotation } from './poker-face';
import { isMasked, isMasqueradeOn } from './masquerade';

const ID = MODIFIER_IDS.sus;
/** Types a disguise can show. Special pieces from other cards are never shown. */
const DISGUISES: PieceType[] = ['pawn', 'knight', 'bishop', 'rook', 'queen'];
const LETTERS: Partial<Record<PieceType, string>> = { knight: 'N', bishop: 'B', elephant: 'E', camel: 'L', nightrider: 'NN', rook: 'R', queen: 'Q' };

interface Disguise {
  pieceId: string;
  shownAs: PieceType;
}

/**
 * Disguises by owner: the colour in a normal game, the seat in 2v1. Both
 * friends play white, so each friend's Sus keeps its own disguise.
 */
type SusState = Partial<Record<string, Disguise>>;

function sus(state: GameState): SusState {
  return (state.modifierState[ID] as SusState | undefined) ?? {};
}

/** Every disguise with its owner key and colour. */
function entries(state: GameState): Array<{ key: string; color: Color; disguise: Disguise }> {
  return Object.entries(sus(state))
    .filter((entry): entry is [string, Disguise] => entry[1] !== undefined)
    .map(([key, disguise]) => ({ key, color: keyColor(key), disguise }));
}

/** The disguise this piece wears, with its owner key, if any. */
function disguiseOf(state: GameState, piece: Pick<Piece, 'id' | 'color'>): { key: string; disguise: Disguise } | null {
  const found = entries(state).find(e => e.color === piece.color && e.disguise.pieceId === piece.id);
  return found ? { key: found.key, disguise: found.disguise } : null;
}

/**
 * Called when a card swaps a whole piece type, so a disguise keeps blending
 * in. Only disguised pieces the swap card covers follow it: in 2v1 a
 * friend's swap card changes that friend's army only, so the partner's
 * disguise stays as it was.
 */
export function remapDisguise(state: GameState, cardId: string, from: PieceType, to: PieceType): GameState {
  let table: SusState | null = null;
  for (const { key, color, disguise } of entries(state)) {
    if (disguise.shownAs !== from) continue;
    const piece = [...state.pieces.values()].find(p => p.id === disguise.pieceId);
    if (!activatingCovers(state, cardId, piece ?? { color, seat: undefined })) continue;
    table ??= { ...sus(state) };
    table[key] = { ...disguise, shownAs: to };
  }
  if (table) state.modifierState = { ...state.modifierState, [ID]: table };
  return state;
}

function pieceName(type: PieceType): string {
  return type.replace('_', ' ');
}

/** The disguised piece of `color`, if it is still disguised. In 2v1, the first of the friends'. */
export function getSusPiece(state: GameState, color: Color): Disguise | null {
  return getSusPieces(state, color)[0] ?? null;
}

/** Every disguised piece of `color`. In 2v1 both friends may have one. */
export function getSusPieces(state: GameState, color: Color): Disguise[] {
  return entries(state).filter(e => e.color === color).map(e => e.disguise);
}

/**
 * The type `viewer` sees for `piece`. The owner sees the truth; the
 * opponent sees the disguise while it lasts.
 */
export function getShownType(state: GameState, piece: Piece, viewer: Color): PieceType {
  if (piece.color === viewer) return piece.type;
  // MOD-D014 Shell Game: a cup could be anything; rules and bots that need a type read it as a pawn.
  if (isCup(state, piece, viewer)) return 'pawn';
  // MOD-D020 Masquerade: a mask could be anything; it is read as a pawn too.
  if (isMasked(state, piece)) return 'pawn';
  return disguiseOf(state, piece)?.disguise.shownAs ?? piece.type;
}

/** Move-log text for `viewer`: a disguised piece's moves use its fake letter. */
export function getShownNotation(state: GameState, record: MoveRecord, viewer: Color): string {
  const { pieceMoved, move } = record;
  if (pieceMoved.color === viewer) return record.notation;
  // MOD-D013 Poker Face: the opponent reads only the square.
  if (isPokerFaced(state, record, viewer)) return pokerFaceNotation(record);
  // MOD-D020 Masquerade: while the masks are on, a masked piece's move shows only its squares.
  if (isMasqueradeOn(state) && pieceMoved.type !== 'king' && !pieceMoved.isRealKing) return pokerFaceNotation(record);
  const disguise = disguiseOf(state, pieceMoved)?.disguise;
  if (!disguise || move.ability || move.promotion) return record.notation;
  const capture = record.pieceCaptured !== undefined || record.notation.includes('x');
  const suffix = record.notation.match(/[+#]+$/)?.[0] ?? '';
  const letter = LETTERS[disguise.shownAs];
  if (!letter) return `${capture ? `${move.from[0]}x` : ''}${move.to}${suffix}`;
  return `${letter}${capture ? 'x' : ''}${move.to}${suffix}`;
}

function unmask(state: GameState, key: string, disguise: Disguise, piece: Piece, square: string, reason: string): GameState {
  const color = piece.color;
  const next = cloneState(state);
  const rest = { ...sus(state) };
  delete rest[key];
  next.modifierState = { ...next.modifierState, [ID]: rest };
  return appendGameEvent(next, {
    ply: state.moveHistory.length + 1,
    type: 'modifier',
    modifierId: ID,
    title: 'Sus',
    color,
    // 2v1: the disguise belongs to one friend, so its credit does too.
    ...(keySeat(key) ? { seat: keySeat(key) } : {}),
    squares: [square as Piece['square']],
    message: `The ${pieceName(disguise.shownAs)} on ${square} was Sus. It was really a ${color} ${pieceName(piece.type)}. ${reason}`,
  });
}

/**
 * MOD-D005: one of the owner's pieces (never the King) looks like another
 * type to the opponent. It moves like its true self, so the opponent can
 * work it out. The disguise lasts until the piece is captured or promotes.
 */
export const susDef: ModifierDefinition = {
  id: ID,
  name: 'Sus',
  category: 'D',
  pointCost: 3,
  curseRating: 0,
  activeFor: 'both',
  draftScope: 'owned',

  // Online: the opponent never learns which piece is lying. In 2v1 the
  // friends share one view, so both friends' disguises stay for white.
  redactState(state, viewer) {
    const own = Object.fromEntries(entries(state).filter(e => e.color === viewer).map(e => [e.key, e.disguise]));
    return Object.keys(own).length > 0 ? own : undefined;
  },

  onActivate(state) {
    // One owner key per drafting seat (2v1) or colour; both colours with no draft source.
    const key = activatingKey(state, ID);
    const keys: string[] = key ? [key] : ['white', 'black'];
    let next = cloneState(state);
    for (const owner of keys) {
      const color = keyColor(owner);
      const candidates = [...next.pieces.values()]
        .filter(piece => piece.color === color && piece.type !== 'king' && piece.type !== 'egg' && !piece.isRealKing && !piece.isGhost)
        // 2v1: only the drafting friend's own pieces, never the partner's.
        .filter(piece => !key || activatingCovers(state, ID, piece))
        .sort((a, b) => a.square.localeCompare(b.square)); // Squares, not ids: ids differ each time the start position is built.
      if (candidates.length === 0) continue;
      const [pieceIdx, prngA] = prngPickIndex(next.prngState, candidates.length);
      const piece = candidates[pieceIdx];
      const choices = DISGUISES.map(type => armyType(next, color, type, piece.seat)).filter(type => type !== piece.type);
      const [typeIdx, prngB] = prngPickIndex(prngA, choices.length);
      next.prngState = prngB;
      next.modifierState = {
        ...next.modifierState,
        [ID]: { ...sus(next), [owner]: { pieceId: piece.id, shownAs: choices[typeIdx] } satisfies Disguise },
      };
    }
    return next;
  },

  onCapture(state, _move, captured) {
    const found = disguiseOf(state, captured);
    if (!found) return state;
    return unmask(state, found.key, found.disguise, captured, captured.square, 'The disguise is gone.');
  },

  onPromotion(state, move) {
    const piece = state.pieces.get(move.to);
    if (!piece) return state;
    const found = disguiseOf(state, piece);
    if (!found) return state;
    return unmask(state, found.key, found.disguise, { ...piece, type: 'pawn' }, move.to, 'It promotes in plain sight.');
  },
};
