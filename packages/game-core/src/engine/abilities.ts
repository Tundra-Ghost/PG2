import { trinketDelta } from '../collection/trinkets';
import type { Color, GameState, ModifierID, Move, Piece, PieceType, Square } from './types';
import type { AbilityResult, AbilitySpec, QuirkAbilitySpec } from '../modifiers/types';
import { hasQuirk } from '../collection/quirks';
import { modifierRegistry } from '../modifiers/registry';
import { affectsPiece } from '../modifiers/owner';
import { isSeatToMovePiece } from './seats';
import { applyMoveInternal, cloneState } from './gameLoop';
import { isInCheck } from './moveGenerator';
import { validateMove } from './moveValidator';
import { withoutHiddenPieces } from './visibility';
import { hasRelic, MATCH_RELICS } from './relics';

/** Oil Can: 1 off a Category C cooldown of 5 or more. */
export function oilCanDelta(state: GameState, color: Color, id: ModifierID, cooldown: number): number {
  return cooldown >= 5 && hasRelic(state, color, MATCH_RELICS.oilCan) && modifierRegistry.get(id)?.category === 'C' ? 1 : 0;
}

/**
 * The ability a move uses, if its modifier is active and has one. A Quirk's
 * choice (QuirkAbilitySpec) counts only for a side that brought the Quirk;
 * with no `color`, for either side.
 */
export function getActiveAbility(state: GameState, id: ModifierID, color?: Color): AbilitySpec | null {
  if (!state.activeModifiers.some(mod => mod.id === id)) return null;
  const def = modifierRegistry.get(id);
  if (def?.ability) return def.ability;
  return quirkAbilityFor(state, id, color);
}

/** The Quirk choice `color` (or, with no colour, either side) may use on this card, or null. */
export function quirkAbilityFor(state: GameState, id: ModifierID, color?: Color): QuirkAbilitySpec | null {
  const spec = modifierRegistry.get(id)?.quirkAbility;
  if (!spec || !state.activeModifiers.some(mod => mod.id === id)) return null;
  const sides: Color[] = color ? [color] : ['white', 'black'];
  return sides.some(side => hasQuirk(state, side, spec.quirk)) ? spec : null;
}

/** True when the move is an ability that does not cost the move (AbilitySpec.free). */
export function isFreeAbility(state: GameState, move: Move): boolean {
  return !!move.ability && getActiveAbility(state, move.ability, move.playerColor)?.free === true;
}

/**
 * Board-wide Quirk choices `color` has in this match (Flag It), with the King
 * square the move starts from. The ability bar shows these without a selection.
 */
export function getBoardWideAbilities(state: GameState, color: Color): { modifierId: ModifierID; from: Square }[] {
  const king = [...state.pieces.values()].find(p => p.color === color && p.type === 'king' && !p.isGhost && p.isRealKing !== false);
  if (!king) return [];
  const out: { modifierId: ModifierID; from: Square }[] = [];
  const seen = new Set<ModifierID>();
  for (const inst of state.activeModifiers) {
    if (seen.has(inst.id)) continue;
    seen.add(inst.id);
    const spec = quirkAbilityFor(state, inst.id, color);
    if (spec?.boardWide) out.push({ modifierId: inst.id, from: king.square });
  }
  return out;
}

/** The confirm bar's line for a Quirk choice, or null when the ability needs no confirm. */
export function quirkConfirmText(state: GameState, move: Move): string | null {
  if (!move.ability) return null;
  const spec = quirkAbilityFor(state, move.ability, move.playerColor);
  return spec ? spec.confirmText(state, move) : null;
}

export function abilityCooldownLeft(piece: Piece, id: ModifierID): number {
  return piece.abilityCooldowns?.[id] ?? 0;
}

/**
 * Stage checks for an ability move, before modifier hooks and self-check:
 * active card, owned by the mover, right piece type, off cooldown, valid target.
 */
export function checkAbilityMove(state: GameState, move: Move): string | null {
  const id = move.ability!;
  const ability = getActiveAbility(state, id, move.playerColor);
  if (!ability) return 'That ability is not in this match.';
  const piece = state.pieces.get(move.from);
  if (!piece) return 'no piece at source';
  if (!affectsPiece(state, id, piece)) return 'That ability belongs to the other side.';
  if (!ability.pieceTypes.includes(piece.type)) return 'That piece cannot use this ability.';
  const left = abilityCooldownLeft(piece, id);
  if (left > 0) return `That ability is ready in ${left} turn${left === 1 ? '' : 's'}.`;
  if (!ability.getTargets(state, piece).includes(move.to)) return 'Not a valid ability target.';
  if (takesKing(state, ability, piece, move.to)) return 'An ability can never take the King.';
  return null;
}

/**
 * The King is sacred (bible core rules): an ability that moves onto its target
 * (no own apply step, so it captures what is there) never takes an enemy King,
 * even where its target list would allow it (a pawn swiping backwards, a knight moving like a rook).
 */
export function takesKing(state: GameState, ability: { apply?: unknown }, piece: Piece, to: Square): boolean {
  if (ability.apply) return false;
  const target = state.pieces.get(to);
  return !!target && target.color !== piece.color && (target.type === 'king' || target.isRealKing === true);
}

/** Applies the ability's physical effect without hooks, turn switch or history. */
export function performAbility(state: GameState, move: Move): AbilityResult {
  const ability = getActiveAbility(state, move.ability!, move.playerColor)!;
  if (ability.apply) return ability.apply(state, move);
  const captured = state.pieces.get(move.to);
  const plain: Move = { from: move.from, to: move.to, playerColor: move.playerColor };
  return { state: applyMoveInternal(state, plain), captured };
}

/** One own turn passed: every ability cooldown of `color` ticks down. */
export function tickAbilityCooldowns(state: GameState, color: Color): GameState {
  // 2v1: "your turns" are your own seat's, so a partner's move does not tick your cooldowns.
  const mine = (p: Piece) => p.color === color && isSeatToMovePiece(state, p);
  const needsTick = Array.from(state.pieces.values()).some(
    p => mine(p) && p.abilityCooldowns && Object.keys(p.abilityCooldowns).length > 0,
  );
  if (!needsTick) return state;
  const next = cloneState(state);
  for (const [sq, piece] of next.pieces) {
    if (!mine(piece) || !piece.abilityCooldowns) continue;
    const abilityCooldowns: Record<ModifierID, number> = {};
    for (const [id, left] of Object.entries(piece.abilityCooldowns)) {
      if (left > 1) abilityCooldowns[id] = left - 1;
    }
    next.pieces.set(sq, { ...piece, abilityCooldowns });
  }
  return next;
}

/** Starts the cooldown on the piece that used the ability (it may have moved). */
export function startAbilityCooldown(state: GameState, pieceId: string, id: ModifierID): GameState {
  const piece = Array.from(state.pieces.values()).find(p => p.id === pieceId);
  if (!piece) return state;
  const ability = modifierRegistry.get(id)?.ability ?? quirkAbilityFor(state, id, piece.color);
  if (!ability) return state;
  if (ability.startsCooldown && !ability.startsCooldown(state, piece.color)) return state;
  const next = cloneState(state);
  next.pieces.set(piece.square, {
    ...piece,
    // A Trinket can shorten it by one step, never below 1 (docs/progression.md 1.3).
    // Oil Can (Story relic, tower-2.md section 7): Category C cooldowns of 5 or more are one turn shorter.
    abilityCooldowns: { ...piece.abilityCooldowns, [id]: Math.max(1, ability.cooldown + trinketDelta(state, piece.color, id, 'cooldown') - oilCanDelta(state, piece.color, id, ability.cooldown)) },
  });
  return next;
}

const LETTER: Partial<Record<PieceType, string>> = {
  king: 'K', queen: 'Q', rook: 'R', bishop: 'B', knight: 'N', pawn: 'P', chancellor: 'C', archbishop: 'A', elephant: 'E', camel: 'L', nightrider: 'NN', egg: 'O', royal_guard: 'G', pigeon: 'H', cannon: 'Cn', grasshopper: 'Gh', bodyguard: 'Bg',
};

export function buildAbilityNotation(
  stateBefore: GameState,
  move: Move,
  isCapture: boolean,
  stateAfter: GameState,
): string {
  const ability = getActiveAbility(stateBefore, move.ability!, move.playerColor);
  const piece = stateBefore.pieces.get(move.from);
  const base = ability?.notation?.(stateBefore, move)
    ?? `${LETTER[piece?.type ?? 'pawn'] ?? ''}${move.from}${isCapture ? 'x' : '-'}${move.to}`;
  const opponent: Color = move.playerColor === 'white' ? 'black' : 'white';
  if (stateAfter.status === 'checkmate') return `${base}#`;
  if (isInCheck(stateAfter, opponent)) return `${base}+`;
  return base;
}

export interface AbilityOption {
  modifierId: ModifierID;
  label: string;
  hint: string;
  /** 0 when ready. */
  cooldownLeft: number;
  /** Targets that pass full validation. Empty while cooling down. */
  targets: Square[];
  /** Replaces "ready" on the button, such as a token count. */
  status?: string;
  /** Does not cost the move (AbilitySpec.free). */
  free?: boolean;
  /** A board-wide Quirk choice (Flag It): never counts as a piece's move for stalemate or touch-move. */
  boardWide?: boolean;
}

/** Abilities the piece on `square` could use now or later, for the ability button. */
export function getAbilityOptions(state: GameState, square: Square): AbilityOption[] {
  const piece = state.pieces.get(square);
  if (!piece || state.status !== 'active') return [];
  const options: AbilityOption[] = [];
  const seen = new Set<ModifierID>();
  for (const inst of state.activeModifiers) {
    if (seen.has(inst.id)) continue;
    seen.add(inst.id);
    const ability = getActiveAbility(state, inst.id, piece.color);
    if (!ability || !ability.pieceTypes.includes(piece.type)) continue;
    if (!affectsPiece(state, inst.id, piece)) continue;
    const cooldownLeft = abilityCooldownLeft(piece, inst.id);
    // Hidden pieces: targets come from the board the player sees.
    const board = withoutHiddenPieces(state, piece.color);
    const targets = cooldownLeft > 0 || piece.color !== state.turn || !isSeatToMovePiece(state, piece)
      ? []
      : ability.getTargets(board, piece).filter(to =>
          validateMove(board, { from: square, to, playerColor: piece.color, ability: inst.id }).valid,
        );
    // A Quirk's choice on a piece shows only while it can be used (Carrier Pigeon after an announcement).
    const quirkSpec = 'quirk' in ability ? (ability as QuirkAbilitySpec) : null;
    if (quirkSpec && !quirkSpec.boardWide && targets.length === 0) continue;
    const status = ability.status?.(state, piece);
    options.push({ modifierId: inst.id, label: ability.label, hint: ability.hint, cooldownLeft, targets, ...(status ? { status } : {}), ...(ability.free ? { free: true } : {}), ...(quirkSpec?.boardWide ? { boardWide: true } : {}) });
  }
  return options;
}

/**
 * The pieces a player may pick for an ability target, or null when the
 * ability needs no pick. Only choices that pass full validation are listed.
 */
export function getAbilityChoices(state: GameState, from: Square, to: Square, id: ModifierID): PieceType[] | null {
  const piece = state.pieces.get(from);
  const ability = piece ? getActiveAbility(state, id, piece.color) : null;
  if (!ability?.getChoices || !piece) return null;
  return ability.getChoices(state, piece, to).filter(dropType =>
    validateMove(state, { from, to, playerColor: piece.color, ability: id, dropType }).valid,
  );
}
