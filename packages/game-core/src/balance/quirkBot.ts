import type { Color, GameState, Move, Piece, Square } from '../engine/types';
import { chessEngine } from '../engine/ChessEngine';
import { botView } from '../engine/bot';
import { getAbilityOptions } from '../engine/abilities';
import { isInCheck, isSquareAttacked } from '../engine/moveGenerator';
import { quirkChoiceOptions } from '../engine/quirkChoices';
import { hasQuirk } from '../collection/quirks';
import { MODIFIER_IDS } from '../modifiers/ids';
import { MINE_QUIRKS, getMineClues } from '../modifiers/definitions/minesweeper';
import { HATOFUL_QUIRKS } from '../modifiers/definitions/hatoful-gambit';
import { CLOAK_QUIRKS } from '../modifiers/definitions/invisibility-cloak';

/**
 * Harness only: simple ways a bot uses the three Quirks that need a choice
 * (docs/design/modifier-upgrades.md 6.3 and 11). Live bots play base cards;
 * these rules stand in for a person so the balance run can measure the Quirk.
 * Every choice reads only what the chooser may see (botView).
 */

const FILES = 'abcdefgh';
const other = (c: Color): Color => (c === 'white' ? 'black' : 'white');
const fileOf = (sq: Square) => FILES.indexOf(sq[0]);
const rankOf = (sq: Square) => Number(sq[1]);
const touching = (a: Square, b: Square) => a !== b && Math.abs(fileOf(a) - fileOf(b)) <= 1 && Math.abs(rankOf(a) - rankOf(b)) <= 1;

/** A capture as the chooser sees it (a hidden enemy on the square does not count), en passant included. */
function isCapture(view: GameState, move: Move): boolean {
  if (view.pieces.get(move.to)?.color === other(view.turn)) return true;
  const piece = view.pieces.get(move.from);
  return piece?.type === 'pawn' && move.from[0] !== move.to[0] && !view.pieces.has(move.to);
}

/**
 * Flag It: flag the square a clue points at most surely. For each clue with
 * a number, the open squares around it not cleared by a "0" clue share that
 * number (a clue's own square is safe too); a square's chance is the best share. Flags when that is 1 in 2 or
 * better, and never in check or instead of a capture. Null when it would not.
 */
export function flagItMove(state: GameState, color: Color, planned: Move | null): Move | null {
  if (!hasQuirk(state, color, MINE_QUIRKS.flagIt) || state.turn !== color) return null;
  if (isInCheck(state, color)) return null;
  if (planned && (planned.ability || isCapture(botView(state, color), planned))) return null;
  const king = [...state.pieces.values()].find(p => p.color === color && p.type === 'king' && !p.isGhost);
  if (!king) return null;
  const option = getAbilityOptions(state, king.square).find(o => o.modifierId === MODIFIER_IDS.minesweeper && o.boardWide);
  if (!option || option.targets.length === 0) return null;
  const targets = new Set(option.targets);
  const clues = getMineClues(state, color);
  // A clue's own square is taken as safe, and so is every square next to a "0". The real rules can
  // still hide a mine under a clue (a King left it, the blast would have checked its owner, or a
  // Big Board pass clue), so this rule can only make the bot more careful, never break a rule.
  const cleared = new Set<Square>(clues.map(clue => clue.square));
  for (const clue of clues) if (clue.count === 0) for (const sq of targets) if (touching(sq, clue.square)) cleared.add(sq);
  let best: { square: Square; chance: number } | null = null;
  for (const clue of clues) {
    if (clue.count <= 0) continue;
    const open = [...targets].filter(sq => touching(sq, clue.square) && !cleared.has(sq)).sort();
    if (open.length === 0) continue;
    const chance = clue.count / open.length;
    for (const square of open) if (!best || chance > best.chance) best = { square, chance };
  }
  if (!best || best.chance < 0.5) return null;
  return { from: king.square, to: best.square, playerColor: color, ability: MODIFIER_IDS.minesweeper };
}

/** Carrier Pigeon score: a square no enemy attacks, nearest the centre (the 4 Dec proxy). */
function hopScore(view: GameState, pigeon: Piece, to: Square): number {
  return (isSquareAttacked(view, to, other(pigeon.color)) ? -10 : 0) - Math.abs(fileOf(to) - 3.5) - Math.abs(rankOf(to) - 4.5);
}

/**
 * Carrier Pigeon: when a hop is announced, move it to a safer, more central
 * square if one beats the announced one. Free: returns the state after the
 * choices, still `color` to move.
 */
export function playCarrierPigeon(state: GameState, color: Color): { state: GameState; uses: number } {
  if (!hasQuirk(state, color, HATOFUL_QUIRKS.carrierPigeon) || state.turn !== color) return { state, uses: 0 };
  let next = state;
  let uses = 0;
  const pigeons = [...state.pieces.values()].filter(p => p.color === color && p.type === 'pigeon').map(p => p.id);
  for (const id of pigeons) {
    const pigeon = [...next.pieces.values()].find(p => p.id === id);
    if (!pigeon) continue;
    const option = getAbilityOptions(next, pigeon.square).find(o => o.modifierId === MODIFIER_IDS.hatofulGambit);
    if (!option || option.targets.length === 0) continue;
    const view = botView(next, color);
    const plan = (next.modifierState[MODIFIER_IDS.hatofulGambit] as { plans?: Record<string, Square> } | undefined)?.plans?.[id];
    const current = plan ? hopScore(view, pigeon, plan) : -Infinity;
    const [best] = [...option.targets].sort((a, b) => hopScore(view, pigeon, b) - hopScore(view, pigeon, a) || a.localeCompare(b));
    if (!best || hopScore(view, pigeon, best) <= current) continue;
    next = chessEngine.applyMove(next, { from: pigeon.square, to: best, playerColor: color, ability: MODIFIER_IDS.hatofulGambit });
    uses++;
  }
  return { state: next, uses };
}

const TAILOR_ORDER: Record<string, number> = { bishop: 3, knight: 2, rook: 1 };

/**
 * Tailor's Choice: cloak a bishop if one is offered, else a knight, else a
 * rook (a long-range piece that comes out early), king side first. Read from
 * a start built without the choice. Null when there is nothing to choose.
 */
export function tailorsChoicePick(state: GameState, color: Color): string | null {
  const options = quirkChoiceOptions(state, color, CLOAK_QUIRKS.tailorsChoice);
  if (options.length === 0) return null;
  const typeAt = (sq: string) => state.pieces.get(sq as Square)?.type ?? '';
  const [best] = [...options].sort((a, b) => (TAILOR_ORDER[typeAt(b.value)] ?? 0) - (TAILOR_ORDER[typeAt(a.value)] ?? 0) || fileOf(b.value as Square) - fileOf(a.value as Square));
  return best.value;
}
