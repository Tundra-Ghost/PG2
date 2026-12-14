import { describe, expect, it } from 'vitest';
import { chessEngine } from './ChessEngine';
import type { GameState, Move, Piece, Square } from './types';
import '../modifiers/index';
import { makeEmptyState, makePiece, move } from '../modifiers/testHelpers';
import { STREAK_GOAL, getStreak, hasPayoffReady, trackStreak, withStreak, streakForViewer, getBestStreak } from './streak';
import { getPayoffBlocker } from './gameLoop';
import { replayFrames } from '../replay/replay';
import { redactForViewer } from '../net/redact';
import { getWinner } from './result';
import { MODIFIER_IDS } from '../modifiers/ids';
import { createTwoVsOneState } from '../modes/twoVsOneSetup';
import { storyBotMove } from '../story/botMove';

function game(pieces: Piece[], rules: 'show' | 'on' = 'on'): GameState {
  return chessEngine.beginTurn(withStreak(makeEmptyState(pieces), rules));
}

const play = (state: GameState, from: Square, to: Square, extra: Partial<Move> = {}) => {
  const m = { ...move(from, to, state.turn), ...extra };
  expect(chessEngine.validateMove(state, m).valid).toBe(true);
  return chessEngine.applyMove({ ...state, positionHistory: {} }, m);
};

const payoff = (state: GameState, king: Square): Move => ({ from: king, to: king, playerColor: state.turn, nuke: true });

/** A position where White's rook can take Black pieces on the 8th rank, one after another. */
const HUNT = () => [
  makePiece('king', 'white', 'a1'),
  makePiece('rook', 'white', 'b2'),
  makePiece('king', 'black', 'h5'),
  makePiece('knight', 'black', 'b7'),
  makePiece('bishop', 'black', 'g8'),
  makePiece('pawn', 'black', 'a7'),
];

describe('capture streak', () => {
  it('is off unless a mode turns it on', () => {
    const state = chessEngine.beginTurn(makeEmptyState(HUNT()));
    const next = play(state, 'b2', 'b7');
    expect(next.streak).toBeUndefined();
  });

  it('adds 1 for each enemy piece you capture and resets on any loss', () => {
    let state = game(HUNT());
    state = play(state, 'b2', 'b7');
    expect(getStreak(state, 'white')).toBe(1);
    // Black takes back nothing; it just moves. White takes again.
    state = play(state, 'h5', 'h4');
    state = play(state, 'b7', 'a7');
    expect(getStreak(state, 'white')).toBe(2);
    expect(getBestStreak(state, 'white')).toBe(2);
    // Black's bishop takes the rook: White's streak is 0, Black's is 1.
    state = play(state, 'h4', 'h5');
    state = play(state, 'a1', 'b1');
    state = play(state, 'g8', 'a2');
    expect(state.pieces.get('a2')?.type).toBe('bishop');
    state = play(state, 'a7', 'a2');
    expect(getStreak(state, 'white')).toBe(3);
    // Bishop on a2 was taken: Black lost one; Black's count stays 0.
    expect(getStreak(state, 'black')).toBe(0);
  });

  it('counts captures only for the mover; turn-start losses only reset', () => {
    const before = withStreak(makeEmptyState(HUNT()), 'on');
    const after: GameState = { ...before, pieces: new Map(before.pieces) };
    after.pieces.delete('b7');
    expect(getStreak(trackStreak(before, after, null), 'white')).toBe(0);
    expect(getStreak(trackStreak(before, after, 'white'), 'white')).toBe(1);
  });

  it('a piece that changes sides is a loss for its old side, not a capture', () => {
    const before = withStreak(makeEmptyState(HUNT()), 'on');
    before.streak!.count = { white: 4, black: 6 };
    const after: GameState = { ...before, pieces: new Map(before.pieces) };
    after.pieces.set('a7', { ...after.pieces.get('a7')!, color: 'white' });
    const tracked = trackStreak(before, after, 'white');
    expect(getStreak(tracked, 'white')).toBe(4);
    expect(getStreak(tracked, 'black')).toBe(0);
  });

  it('never counts Ghosts either way', () => {
    const before = withStreak(makeEmptyState([...HUNT(), { ...makePiece('queen', 'black', 'c8'), isGhost: true }]), 'on');
    const after: GameState = { ...before, pieces: new Map(before.pieces) };
    after.pieces.delete('c8');
    const tracked = trackStreak(before, after, 'white');
    expect(getStreak(tracked, 'white')).toBe(0);
    expect(tracked).toBe(after);
  });

  it(`earns the payoff at ${STREAK_GOAL}, and pressing it wins at once`, () => {
    let state = game(HUNT());
    state.streak!.count.white = STREAK_GOAL - 1;
    state = play(state, 'b2', 'b7');
    expect(getStreak(state, 'white')).toBe(STREAK_GOAL);
    expect(hasPayoffReady(state, 'white')).toBe(true);
    state = play(state, 'h5', 'h4');
    state = play(state, 'a1', 'a1', { nuke: true });
    expect(state.status).toBe('resigned');
    expect(getWinner(state)).toBe('white');
    expect(state.streak!.calledBy).toBe('white');
    expect(state.moveHistory[state.moveHistory.length - 1].notation).toBe('☢');
    // Nobody was captured: every piece is still there.
    expect(state.pieces.get('h4')?.type).toBe('king');
  });

  it('keeps an earned payoff after a loss, and gives only one per game', () => {
    let state = game(HUNT());
    state.streak!.count.white = STREAK_GOAL - 1;
    state = play(state, 'b2', 'b7');
    state = play(state, 'g8', 'b3');
    state = play(state, 'b7', 'b3');
    // A loss after 25 resets the counter, but the payoff stays.
    const after = trackStreak(state, { ...state, pieces: new Map([...state.pieces].filter(([sq]) => sq !== 'b3')) }, 'black');
    expect(getStreak(after, 'white')).toBe(0);
    expect(hasPayoffReady(after, 'white')).toBe(true);
    // Used once, never again.
    after.streak!.used = ['white'];
    after.streak!.ready = [];
    after.streak!.count.white = STREAK_GOAL + 3;
    const more = trackStreak(after, { ...after, pieces: new Map([...after.pieces].filter(([sq]) => sq !== 'a7')) }, 'white');
    expect(hasPayoffReady(more, 'white')).toBe(false);
  });

  it('cannot be pressed in check, without the payoff, or where the streak only shows', () => {
    const inCheck = game([makePiece('king', 'white', 'a1'), makePiece('rook', 'black', 'a8'), makePiece('king', 'black', 'h8')]);
    inCheck.streak!.ready = ['white'];
    expect(getPayoffBlocker(inCheck)).toMatch(/check/);
    expect(chessEngine.validateMove(inCheck, payoff(inCheck, 'a1')).valid).toBe(false);

    const notYet = game(HUNT());
    expect(getPayoffBlocker(notYet)).toMatch(/Needs 25/);

    const boss = game(HUNT(), 'show');
    boss.streak!.ready = ['white'];
    expect(getPayoffBlocker(boss)).toBe('Not in this game.');
    expect(chessEngine.validateMove(boss, payoff(boss, 'a1')).valid).toBe(false);

    const ready = game(HUNT());
    ready.streak!.ready = ['white'];
    expect(getPayoffBlocker(ready)).toBeNull();
    // Only from your own King.
    expect(chessEngine.validateMove(ready, payoff(ready, 'b2')).valid).toBe(false);
  });

  it('a move-rule card that demands a move forbids it, like shooing Gerald (Peer Pressure)', () => {
    const pieces = [makePiece('king', 'white', 'a1'), makePiece('pawn', 'white', 'd4'), makePiece('knight', 'black', 'e5'), makePiece('king', 'black', 'h8')];
    const state = chessEngine.beginTurn(chessEngine.activateDraftModifiers(withStreak(makeEmptyState(pieces), 'on'), [{ id: MODIFIER_IDS.peerPressure, sourceColor: 'white' }]));
    state.streak!.ready = ['white'];
    expect(getPayoffBlocker(state)).not.toBeNull();
    expect(chessEngine.validateMove(state, payoff(state, 'a1')).valid).toBe(false);
  });

  it('replays rebuild the streak and the payoff exactly', () => {
    let state = chessEngine.beginTurn(withStreak({ ...makeEmptyState([]), ...chessEngine.getInitialState(), prngSeed: 7, prngState: 7 }, 'on'));
    const actions = [
      { t: 'move' as const, move: move('e2', 'e4', 'white') },
      { t: 'move' as const, move: move('d7', 'd5', 'black') },
      { t: 'move' as const, move: move('e4', 'd5', 'white') },
    ];
    for (const a of actions) state = chessEngine.applyMove(state, a.move);
    const frames = replayFrames('r', 7, { white: [], black: [] }, actions, {}, 'on')!;
    expect(getStreak(frames[frames.length - 1], 'white')).toBe(1);
    expect(getStreak(state, 'white')).toBe(1);
    // Off when the record has no rules.
    expect(replayFrames('r', 7, { white: [], black: [] }, actions)![3].streak).toBeUndefined();
  });

  it('hides the opponent counter online when a Fog of War card is in the match', () => {
    let state = chessEngine.beginTurn(chessEngine.activateDraftModifiers(withStreak(makeEmptyState(HUNT()), 'on'), [{ id: MODIFIER_IDS.pokerFace, sourceColor: 'black' }]));
    state.streak!.count = { white: 7, black: 6 };
    expect(streakForViewer(state, 'black')!.count).toEqual({ black: 6 });
    expect(redactForViewer(state, 'white').streak!.count).toEqual({ white: 7 });
    state = withStreak(makeEmptyState(HUNT()), 'on');
    state.streak!.count = { white: 7, black: 6 };
    expect(redactForViewer(state, 'white').streak!.count).toEqual({ white: 7, black: 6 });
  });

  it('2v1: one streak per friend, and the bot never gets the payoff', () => {
    const state = withStreak(createTwoVsOneState(3), 'on');
    const friendPiece = [...state.pieces.values()].find(p => p.seat === 'A' && p.type === 'pawn')!;
    const botPiece = [...state.pieces.values()].find(p => p.seat === 'bot' && p.type === 'pawn')!;
    const after: GameState = { ...state, pieces: new Map(state.pieces) };
    after.pieces.delete(botPiece.square);
    const tracked = trackStreak(state, after, 'A');
    expect(getStreak(tracked, 'A')).toBe(1);
    expect(getStreak(tracked, 'B')).toBe(0);
    // A's loss does not touch B.
    tracked.streak!.count.B = 3;
    const lost: GameState = { ...tracked, pieces: new Map(tracked.pieces) };
    lost.pieces.delete(friendPiece.square);
    const after2 = trackStreak(tracked, lost, 'bot');
    expect(getStreak(after2, 'A')).toBe(0);
    expect(getStreak(after2, 'B')).toBe(3);
    expect(getStreak(after2, 'bot')).toBe(1);
    // The bot never presses it.
    const botTurn = { ...after2, streak: { ...after2.streak!, ready: ['bot'] } };
    botTurn.turn = 'black';
    botTurn.seats = { ...botTurn.seats!, index: botTurn.seats!.order.indexOf('bot') };
    expect(getPayoffBlocker(botTurn)).toBe('The bot cannot use this.');
  });

  it('a bot that earned it presses it at once', () => {
    const state = game(HUNT());
    state.turn = 'black';
    state.streak!.ready = ['black'];
    expect(storyBotMove(state, 'black', { bot: 'chick' })).toEqual({ from: 'h5', to: 'h5', playerColor: 'black', nuke: true });
    state.streak!.ready = [];
    expect(storyBotMove(state, 'black', { bot: 'chick' })?.nuke).toBeUndefined();
  });

  it('pieces the Storm takes on your move are nobody\'s capture; they only reset', () => {
    let state = withStreak(makeEmptyState([
      makePiece('king', 'white', 'e2'),
      makePiece('king', 'black', 'e7'),
      makePiece('rook', 'black', 'h8'),
    ]), 'on');
    state.activeModifiers = [{ id: MODIFIER_IDS.stormClosesIn, name: 'The Storm Closes In', activeFor: 'both', sourceColor: null }];
    state.moveHistory = Array.from({ length: 15 }, () => ({ move: move('a2', 'a3', 'white'), pieceMoved: makePiece('pawn', 'white', 'a2'), notation: 'a3' }));
    state.streak!.count = { white: 2, black: 3 };
    state = chessEngine.applyMove(state, move('e2', 'e3', 'white'));
    expect(state.pieces.has('h8')).toBe(false);
    expect(getStreak(state, 'white')).toBe(2);
    expect(getStreak(state, 'black')).toBe(0);
  });

  it('Spoiler Alert: a marked piece must move, so the payoff waits', () => {
    const base = withStreak(makeEmptyState([
      makePiece('king', 'white', 'e1'), makePiece('king', 'black', 'e8'), makePiece('knight', 'white', 'b1'),
      makePiece('rook', 'white', 'h1'), makePiece('knight', 'black', 'g8'), makePiece('pawn', 'black', 'a7'),
    ]), 'on');
    // Rules version 1, where every move marks: the test needs a mark on each move.
    base.rules = { [MODIFIER_IDS.spoilerAlert]: 1 };
    let state = chessEngine.beginTurn(chessEngine.activateDraftModifiers(base, [{ id: MODIFIER_IDS.spoilerAlert, sourceColor: null }]));
    state = chessEngine.applyMove(state, move('b1', 'c3', 'white', { spoiler: 'h1' }));
    state = chessEngine.applyMove(state, move('g8', 'f6', 'black', { spoiler: 'a7' }));
    state.streak!.ready = ['white'];
    expect(getPayoffBlocker(state)).toMatch(/Spoiler Alert/);
    expect(chessEngine.validateMove(state, payoff(state, 'e1')).valid).toBe(false);
  });

  it('2v1: the bot never shows a ready payoff', () => {
    const state = withStreak(createTwoVsOneState(3), 'on');
    state.streak!.count.bot = STREAK_GOAL - 1;
    const friendPiece = [...state.pieces.values()].find(p => p.seat === 'A' && p.type === 'pawn')!;
    const after: GameState = { ...state, pieces: new Map(state.pieces) };
    after.pieces.delete(friendPiece.square);
    const tracked = trackStreak(state, after, 'bot');
    expect(getStreak(tracked, 'bot')).toBe(STREAK_GOAL);
    expect(hasPayoffReady(tracked, 'bot')).toBe(false);
  });
});
