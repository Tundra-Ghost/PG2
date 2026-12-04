import type { GameState, Move, ValidationResult } from './types';
import { getLegalMovesForPiece, isInCheck, isSquareAttacked } from './moveGenerator';
import { applyMoveInternal, cloneState, getActiveDefinitions, getPayoffBlocker, isPromotionMove, runPreMoveApplyHooks } from './gameLoop';
import { squareOf } from './board';
import { isSeatToMovePiece } from './seats';
import { reviveError } from './elimination';
import { checkAbilityMove, getActiveAbility, performAbility } from './abilities';

function runPreMoveHooks(state: GameState, move: Move): { blocked: boolean; reason?: string } {
  for (const def of getActiveDefinitions(state)) {
    if (def.onPreMoveValidate) {
      const result = def.onPreMoveValidate(state, move);
      if (result.blocked) return result;
    }
  }
  return { blocked: false };
}

function checkTileEffects(_state: GameState, _move: Move): { blocked: boolean; reason?: string } {
  // TODO: Phase 1 — check lava, frozen, swamp, void tile states
  return { blocked: false };
}

export function validateMove(state: GameState, move: Move): ValidationResult {
  // ─── Stage 1: Structural validity ────────────────────────────────────────
  if (state.turn !== move.playerColor) {
    return { valid: false, reason: 'not your turn' };
  }
  if (state.status !== 'active') {
    return { valid: false, reason: 'game not active' };
  }
  const piece = state.pieces.get(move.from);
  if (!piece) {
    return { valid: false, reason: 'no piece at source' };
  }

  // The streak payoff: played from the mover's own King, moves nothing.
  if (move.nuke) {
    if (move.from !== move.to || (piece.type !== 'king' && !piece.isRealKing) || piece.color !== move.playerColor || !isSeatToMovePiece(state, piece)) {
      return { valid: false, reason: 'play it from your King' };
    }
    const blocked = getPayoffBlocker(state);
    return blocked ? { valid: false, reason: blocked } : { valid: true };
  }

  // ─── Stage 2: Piece ownership ─────────────────────────────────────────────
  if (piece.color !== move.playerColor) {
    return { valid: false, reason: 'not your piece' };
  }
  // 2v1: a friend moves only their own pieces, never the partner's.
  if (!isSeatToMovePiece(state, piece)) {
    return { valid: false, reason: 'not your piece' };
  }

  // 2v1: a revive is a promotion while the partner is out and still has a king.
  if (move.revive) {
    const reviveProblem = reviveError(state, move);
    if (reviveProblem) return { valid: false, reason: reviveProblem };
  }

  // A tempo token (MOD-C007) buys an extra move, never an extra ability.
  if (move.extraTurn && (move.ability || (state.tempoTokens[move.playerColor] ?? 0) < 1)) {
    return { valid: false, reason: 'No tempo token to spend.' };
  }

  // ─── Stage 3: Pre-move modifier hooks (stub) ──────────────────────────────
  const hookResult = runPreMoveHooks(state, move);
  if (hookResult.blocked) {
    return { valid: false, reason: hookResult.reason ?? 'blocked by modifier' };
  }

  // ─── Abilities replace stages 4–5 with their own target rules ────────────
  if (move.ability) {
    const abilityError = checkAbilityMove(state, move);
    if (abilityError) return { valid: false, reason: abilityError };
    // A free ability leaves the board as it is, so it is fine in check.
    if (getActiveAbility(state, move.ability, move.playerColor)?.free) return { valid: true };
    const simulated = performAbility(cloneState(state), move).state;
    if (isInCheck(simulated, move.playerColor)) {
      return { valid: false, reason: 'leaves king in check' };
    }
    return { valid: true };
  }

  // ─── Stage 4: Piece movement rules ───────────────────────────────────────
  const pseudoLegal = getLegalMovesForPiece(state, piece);
  if (!pseudoLegal.includes(move.to)) {
    return { valid: false, reason: 'illegal move for piece type' };
  }

  // A promotion piece only on a promotion move (The Bent Pawn moves the rank).
  if (move.promotion && !isPromotionMove(state, move.from, move.to)) {
    return { valid: false, reason: 'that move does not promote' };
  }

  // Extra castling checks: king must not be in check, must not pass through attacked square
  if (move.isCastle) {
    const opponent = piece.color === 'white' ? 'black' : 'white';
    if (isInCheck(state, piece.color)) {
      return { valid: false, reason: 'cannot castle while in check' };
    }
    const homeRank = piece.color === 'white' ? 0 : 7;
    const passThrough = squareOf(move.isCastle === 'kingside' ? 5 : 3, homeRank);
    if (isSquareAttacked(state, passThrough, opponent)) {
      return { valid: false, reason: 'cannot castle through check' };
    }
  }

  // ─── Stage 5: Tile effect checks (stub) ──────────────────────────────────
  const tileResult = checkTileEffects(state, move);
  if (tileResult.blocked) {
    return { valid: false, reason: tileResult.reason ?? 'blocked by tile effect' };
  }

  // ─── Stage 6: Self-check guard (NEVER stub) ───────────────────────────────
  // Simulate the move and verify the moving player's king is not in check
  const prepared = runPreMoveApplyHooks(state, move);
  const simulated = applyMoveInternal(cloneState(prepared.state), prepared.move);
  if (isInCheck(simulated, move.playerColor)) {
    return { valid: false, reason: 'leaves king in check' };
  }

  return { valid: true };
}
