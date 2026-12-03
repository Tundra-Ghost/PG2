import { describe, expect, it } from 'vitest';
import '../modifiers/index';
import { startReplayState } from '../replay/replay';
import { chessEngine } from './ChessEngine';
import { getPigeonBotMove, listBotMoves, searchLine } from './bot';
import { makeEmptyState, makePiece } from '../modifiers/testHelpers';

describe('bot principal line', () => {
  it('gives the bot its own next moves, the same line every time, each legal in turn', () => {
    const state = startReplayState('line', 11, [], []);
    const line = searchLine(state, 'white', { depth: 2, length: 3 });
    expect(line.own).toHaveLength(3);
    expect(line.replies).toHaveLength(2);
    expect(searchLine(state, 'white', { depth: 2, length: 3 })).toEqual(line);
    let pos = state;
    for (let i = 0; i < 3; i++) {
      expect(chessEngine.validateMove(pos, line.own[i]).valid).toBe(true);
      pos = chessEngine.applyMove(pos, line.own[i]);
      if (i < 2) {
        expect(chessEngine.validateMove(pos, line.replies[i]).valid).toBe(true);
        pos = chessEngine.applyMove(pos, line.replies[i]);
      }
    }
  });

  it('its first move is a move the bot rates best', () => {
    const state = makeEmptyState([makePiece('king', 'white', 'g1'), makePiece('rook', 'white', 'a1'), makePiece('king', 'black', 'g8'), makePiece('queen', 'black', 'a8')]);
    const line = searchLine(state, 'white', { depth: 2, length: 1 });
    expect(line.own[0]).toMatchObject({ from: 'a1', to: 'a8' });
  });

  it('stops when the game ends', () => {
    // Back-rank mate in one.
    const state = makeEmptyState([makePiece('king', 'white', 'g1'), makePiece('rook', 'white', 'a1'), makePiece('king', 'black', 'g8'), makePiece('pawn', 'black', 'f7'), makePiece('pawn', 'black', 'g7'), makePiece('pawn', 'black', 'h7')]);
    const line = searchLine(state, 'white', { depth: 2, length: 3 });
    expect(line.own).toHaveLength(1);
    expect(line.own[0]).toMatchObject({ from: 'a1', to: 'a8' });
  });
});

describe('bot lean', () => {
  it('picks the move it leans to among moves within the margin', () => {
    const state = startReplayState('lean', 3, [], []);
    const leanA = getPigeonBotMove(state, 'white', { depth: 2, timeBudgetMs: Infinity, lean: (_s, m) => (m.from[0] === 'a' ? 1 : 0), leanMargin: 100 });
    expect(leanA?.from[0]).toBe('a');
    expect(listBotMoves(state, 'white')).toContainEqual(leanA);
  });

  it('never gives up more than the margin: a free Queen is still taken', () => {
    const state = makeEmptyState([makePiece('king', 'white', 'g1'), makePiece('rook', 'white', 'a1'), makePiece('king', 'black', 'h8'), makePiece('queen', 'black', 'a5'), makePiece('pawn', 'black', 'h7')]);
    const move = getPigeonBotMove(state, 'white', { depth: 2, timeBudgetMs: Infinity, lean: (_s, m) => (m.from === 'g1' ? 1 : 0), leanMargin: 50 });
    expect(move).toMatchObject({ from: 'a1', to: 'a5' });
  });
});
