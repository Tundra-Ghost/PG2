import { describe, it, expect } from 'vitest';
import { buildMove, chessEngine, type GameState, type Square, type Piece } from '@pigeon-chess/game-core';
import { startMatchState } from '../../savedBotReplay';
import { report, stories, type Story } from './reporter';
import { articles } from './stories';
import { step, start, help, answer, misprints } from './drums';

const initial = () => startMatchState('test', 246, [], [], [], 'white', [], 'on');
function play(moves: string, state = initial()) {
  for (const code of moves.split(' ')) {
    const move = buildMove(state, code.slice(0, 2) as Square, code.slice(2, 4) as Square);
    if (code.length === 5) move.promotion = code[4] === 'q' ? 'queen' : 'knight';
    const position = chessEngine.applyMove(state, move);
    expect(position.moveHistory.length, code).toBe(state.moveHistory.length + 1);
    state = position;
  }
  return state;
}
function miniature(placements: Partial<Record<Square, Square>>) {
  const game = initial();
  const pieces = new Map<Square, Piece>();
  for (const [from, to] of Object.entries(placements)) {
    const piece = game.pieces.get(from as Square)!;
    pieces.set(to, { ...piece, square: to });
  }
  for (const rights of Object.values(game.flags.castlingRights)) {
    rights.kingSide = false;
    rights.queenSide = false;
  }
  return { ...game, pieces };
}

describe('the night desk', () => {
  const cases: [string, Story[]][] = [
    ['f2f4', ['bird']],
    ['b2b4', ['orange']],
    ['g2g4', ['spike']],
    ['e2e4 e7e5 e1e2', ['cloud']],
    ['e2e4 e7e5 b1c3 b8c6 g1f3 g8f6', ['violin', 'quartet']],
    ['e2e4 e7e5 g1f3 b8c6 b1c3 g8f6', ['quartet']],
    ['e2e4 a7a6 e4e5 d7d5 e5d6', ['passing']],
    ['d2d4 d7d5 c1f4 e7e6 b1c3 g8f6 d1d2 f8e7 e1c1 e8g8', ['long', 'opposite']],
    ['e2e4 e7e5 d1h5 g7g6 h5g6 h7g6', ['apprentice']],
    ['e2e4 d7d5 b1c3 a7a6 e4d5 d8d5 c3d5', ['scrum']],
    ['a2a4 h7h5 a4a5 h5h4 a5a6 h4h3 a6b7 h3g2 b7a8n', ['choice']],
    ['f2f3 e7e5 g2g4 d8h4', ['fool']],
    ['e2e4 e7e5 f1c4 b8c6 d1h5 g8f6 h5f7', ['scholar']],
    ['g1f3 g8f6 f3g1 f6g8 g1f3 g8f6 f3g1 f6g8', ['echo']],
  ];
  it.each(cases)('reports the actual line %s without writing to the position', (moves, ids) => {
    const state = play(moves);
    const before = structuredClone(state);
    expect(report(state)).toEqual(ids);
    expect(state).toEqual(before);
  });
  it('distinguishes a pawn finish, immediate promotion mate and stalemate', () => {
    expect(report(play('g6g7', miniature({ e1: 'f7', g2: 'g6', e8: 'h8', h7: 'h7' })))).toEqual(['strike']);
    expect(report(play('h7h8q', miniature({ e1: 'c7', h2: 'h7', e8: 'a8', a7: 'a7' })))).toEqual([
      'promotionMate',
    ]);
    expect(report(play('c5b6', miniature({ e1: 'c6', d1: 'c5', e8: 'a8' })))).toEqual(['impasse']);
  });
  it('ignores near misses, incomplete games, card play and masked records', () => {
    expect(report(initial())).toEqual([]);
    expect(report(play('e2e4 e7e5 g1f3 b8c6 b1c3 a7a6'))).toEqual([]);
    const bird = play('f2f4');
    expect(report({ ...bird, board: { files: 12, ranks: 8 } })).toEqual([]);
    expect(report({ ...bird, activeModifiers: [{}] as GameState['activeModifiers'] })).toEqual([]);
    expect(report({ ...bird, moveHistory: [{ ...bird.moveHistory[0], hidden: true }] })).toEqual([]);
    expect(report({ ...bird, relics: { white: ['boots'] } })).toEqual([]);
    expect(report(play('a2a4 h7h5 a4a5 h5h4 a5a6 h4h3 a6b7 h3g2 b7a8q'))).toEqual([]);
  });
  it('gives each event its own headline', () => {
    expect(new Set(stories.map((id) => articles[id].title)).size).toEqual(stories.length);
  });
});
describe('letterpress', () => {
  it('reaches every misprint and always has a route to the answer', () => {
    const seen = new Set([start]);
    for (const line of seen) for (let i = 0; i < 4; i++) seen.add(step(line, i));
    expect(seen.size).toBe(625);
    for (const word of Object.keys(misprints)) expect(seen.has(word)).toBe(true);
    for (let word of seen) {
      for (let i = 0; i < 16 && word !== answer; i++) word = step(word, help(word)!.lever);
      expect(word).toBe(answer);
    }
    expect(help(answer)).toBeUndefined();
    expect([0, 1, 1, 2, 2, 3, 3, 3].reduce(step, start)).toBe(answer);
  });
});
