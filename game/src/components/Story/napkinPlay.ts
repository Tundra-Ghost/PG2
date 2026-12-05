import { NAPKIN_MARK } from '../Board/boardView';
import { MATCH_NAPKINS, napkinBlocker, napkinTargetError, type GameState, type Piece, type Square } from '@pigeon-chess/game-core';

/**
 * Playing a Match Napkin from the tray (docs/design/story-run-shop.md section
 * 3.3): which targets it needs, and which squares are legal at each step.
 * Every answer comes from the engine's own check (`napkinTargetError`), so the
 * tray never offers a play the engine refuses.
 */

/** A step of picking targets: a square on the board, or Promotion Slip's piece. */
export type NapkinStep = { kind: 'square'; prompt: string } | { kind: 'promote'; prompt: string };

const sq = (prompt: string): NapkinStep => ({ kind: 'square', prompt });

/** What each Match Napkin asks for, in order. Empty: it plays at once. */
export const NAPKIN_STEPS: Readonly<Record<string, readonly NapkinStep[]>> = {
  [MATCH_NAPKINS.pepTalk]: [sq('Pick one of your pawns.')],
  [MATCH_NAPKINS.shoelaceTie]: [sq('Pick an enemy piece to tie.')],
  [MATCH_NAPKINS.umbrella]: [sq('Pick one of your pieces to cover.')],
  [MATCH_NAPKINS.fogLifter]: [],
  [MATCH_NAPKINS.stageWhisper]: [],
  [MATCH_NAPKINS.sidestep]: [sq('Pick your attacked piece.'), sq('Pick the square beside it.')],
  [MATCH_NAPKINS.pogoStick]: [sq('Pick the piece that jumps.'), sq('Pick where it lands.')],
  [MATCH_NAPKINS.quickSwap]: [sq('Pick the first piece.'), sq('Pick the piece next to it.')],
  [MATCH_NAPKINS.pocketPawn]: [sq('Pick an empty square on your 2nd rank.')],
  [MATCH_NAPKINS.freshInk]: [sq('Pick your piece with a card on cooldown.')],
  [MATCH_NAPKINS.tidyUp]: [sq('Pick the hazard to remove.')],
  [MATCH_NAPKINS.doubleEspresso]: [sq('Pick the pawn that steps.'), sq('Pick its square ahead.')],
  [MATCH_NAPKINS.backFromLunch]: [sq('Pick its home square.')],
  [MATCH_NAPKINS.promotionSlip]: [sq('Pick the pawn to promote.'), { kind: 'promote', prompt: 'Knight or Bishop?' }],
};

/**
 * The squares the board highlights for the next pick, or null when the next
 * step is not a square (Promotion Slip's piece) or every target is picked.
 */
export function boardPickSquares(state: GameState, id: string | null, picked: readonly string[]): Square[] | null {
  if (!id) return null;
  const step = (NAPKIN_STEPS[id] ?? [])[picked.length];
  return step?.kind === 'square' ? (legalTargets(state, id, picked) as Square[]) : null;
}

/** Promotion Slip's second target: N for a Knight, B for a Bishop. */
export const PROMOTE_TO = [
  { code: 'N', label: 'Knight' },
  { code: 'B', label: 'Bishop' },
] as const;

function boardSquares(state: GameState): Square[] {
  const out: Square[] = [];
  const files = state.board?.files ?? 8;
  const ranks = state.board?.ranks ?? 8;
  for (let r = 1; r <= ranks; r++) for (let f = 0; f < files; f++) out.push(`${'abcdefghijkl'[f]}${r}` as Square);
  return out;
}

/** Squares within two steps (every two-square Napkin acts that close). */
function near(a: Square, b: Square): boolean {
  return Math.abs(a.charCodeAt(0) - b.charCodeAt(0)) <= 2 && Math.abs(Number(a.slice(1)) - Number(b.slice(1))) <= 2 && a !== b;
}

/** Why this Napkin cannot be played now at all, or null. */
export function napkinTrayReason(state: GameState, id: string): string | null {
  const blocked = napkinBlocker(state);
  if (blocked) return blocked;
  const steps = NAPKIN_STEPS[id];
  if (!steps) return 'Not ready yet.';
  // Its arrows draw on an 8 by 8 board only, so it would be spent for nothing.
  if (id === MATCH_NAPKINS.stageWhisper && ((state.board?.files ?? 8) !== 8 || (state.board?.ranks ?? 8) !== 8)) return 'Not on this board.';
  if (!steps.length) return napkinTargetError(state, id, []);
  return legalTargets(state, id, []).length ? null : napkinTargetError(state, id, []) ?? 'Nothing to play it on.';
}

/**
 * The legal choices for the next step, given the targets picked so far. A
 * square for an early step is legal when some finish of the play is legal.
 */
export function legalTargets(state: GameState, id: string, picked: readonly string[]): string[] {
  const steps = NAPKIN_STEPS[id] ?? [];
  const at = picked.length;
  const step = steps[at];
  if (!step) return [];
  const ok = (targets: string[]) => napkinTargetError(state, id, targets as Square[]) === null;
  if (step.kind === 'promote') return PROMOTE_TO.map(p => p.code).filter(code => ok([...picked, code]));
  const squares = boardSquares(state);
  const last = at === steps.length - 1;
  if (last) return squares.filter(s => ok([...picked, s]));
  const next = steps[at + 1];
  return squares.filter(s => {
    if (next.kind === 'promote') return PROMOTE_TO.some(p => ok([...picked, s, p.code]));
    return squares.some(t => near(s, t) && ok([...picked, s, t]));
  });
}

const PIECE_NAME: Partial<Record<Piece['type'], string>> = { pawn: 'Pawn', knight: 'Knight', bishop: 'Bishop', rook: 'Rook', queen: 'Queen', king: 'King' };

/** A target square as words: "Knight on d4" or "e3". */
export function squareLabel(state: GameState, square: string): string {
  const piece = state.pieces.get(square as Square);
  if (!piece) return square;
  const name = PIECE_NAME[piece.type] ?? piece.type.charAt(0).toUpperCase() + piece.type.slice(1);
  return `${name} on ${square}`;
}

/** Badges on pieces a Napkin acts on: T tied (Shoelace Tie), C covered (Umbrella), + pepped (Pep Talk). */
export const NAPKIN_BADGE: Readonly<Record<string, { mark: string; word: string }>> = {
  [MATCH_NAPKINS.shoelaceTie]: { mark: NAPKIN_MARK[MATCH_NAPKINS.shoelaceTie], word: 'tied' },
  [MATCH_NAPKINS.umbrella]: { mark: NAPKIN_MARK[MATCH_NAPKINS.umbrella], word: 'covered' },
  [MATCH_NAPKINS.pepTalk]: { mark: NAPKIN_MARK[MATCH_NAPKINS.pepTalk], word: 'pepped' },
};

/** The Napkin badge for each piece id, from the match's live Napkin effects. */
export function napkinBadges(state: GameState): Map<string, { mark: string; word: string }> {
  const out = new Map<string, { mark: string; word: string }>();
  for (const e of state.napkins?.effects ?? []) {
    const badge = NAPKIN_BADGE[e.id];
    if (badge && e.pieceId) out.set(e.pieceId, badge);
  }
  return out;
}
