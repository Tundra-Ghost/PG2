import { describe, expect, it } from 'vitest';
import '../modifiers/index';
import { getPigeonBotMove } from './bot';
import { makeEmptyState, makePiece } from '../modifiers/testHelpers';
import type { GameState } from './types';

const BANDERSNATCH = { id: 'MOD-A008', name: 'Bandersnatch Protocol', activeFor: 'both' as const, sourceColor: 'white' as const };

/** Matching pawn walls, as Bandersnatch games reach: every push can be taken, and taken back. */
function lockedWalls(withCard: boolean): GameState {
  const state = makeEmptyState([
    makePiece('king', 'white', 'e1'),
    makePiece('pawn', 'white', 'a4'),
    makePiece('pawn', 'white', 'b4'),
    makePiece('pawn', 'white', 'g4'),
    makePiece('pawn', 'white', 'h4'),
    makePiece('king', 'black', 'e8'),
    makePiece('pawn', 'black', 'a6'),
    makePiece('pawn', 'black', 'b6'),
    makePiece('pawn', 'black', 'g6'),
    makePiece('pawn', 'black', 'h6'),
  ]);
  if (withCard) state.activeModifiers = [BANDERSNATCH];
  return state;
}

describe('Pigeon bot with Bandersnatch Protocol', () => {
  it('pushes a pawn into an even trade instead of shuffling its King', () => {
    const move = getPigeonBotMove(lockedWalls(true), 'white', { depth: 2, timeBudgetMs: Infinity, random: () => 0 });
    expect(lockedWalls(true).pieces.get(move!.from)?.type).toBe('pawn');
  });

  it('leaves other games to the plain search', () => {
    // The same walls without the card: the plain depth-2 search still stops at the horizon, as before.
    const move = getPigeonBotMove(lockedWalls(false), 'white', { depth: 2, timeBudgetMs: Infinity, random: () => 0 });
    expect(lockedWalls(false).pieces.get(move!.from)?.type).toBe('king');
  });
});
