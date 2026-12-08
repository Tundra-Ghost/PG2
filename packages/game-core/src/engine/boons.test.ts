import { describe, expect, it } from 'vitest';
import '../modifiers/index';
import { chessEngine } from './ChessEngine';
import type { Color, GameState, Square } from './types';
import { makeEmptyState, makePiece, move } from '../modifiers/testHelpers';
import { boonReady, MATCH_BOONS, mirrorTarget, type BoonPick } from './boons';
import { withBoons } from './boonRules';
import { positionKey } from './gameLoop';
import { replayFrames, replayRecord, startReplayState } from '../replay/replay';
import { isMatchRecord, REPLAY_VERSION, type MatchRecord, type ReplayAction } from '../replay/record';
import { MODIFIER_IDS } from '../modifiers/ids';
import { STANDARD_BOARD } from './board';
import { BOON_IDS } from '../story/shopIds';

const { trainingWheels, pawnHelmet, knightSchool, bishopsUmbrella, movingDay, sparePawn } = MATCH_BOONS;

const legal = (state: GameState, sq: Square) => chessEngine.getLegalMoves(state, sq).sort();
const play = (state: GameState, from: Square, to: Square, color: Color = state.turn) => {
  const built = { ...move(from, to, color) };
  const king = state.pieces.get(from);
  if (king?.type === 'king' && Math.abs(from.charCodeAt(0) - to.charCodeAt(0)) === 2) built.isCastle = to[0] > from[0] ? 'kingside' : 'queenside';
  expect(chessEngine.validateMove(state, built).valid).toBe(true);
  return chessEngine.applyMove(state, built);
};
const boons = (state: GameState, color: Color, picks: BoonPick[]) => withBoons(state, { [color]: picks });
const ply = (from: Square, to: Square, color: Color, extra = {}): ReplayAction => ({ t: 'move', move: move(from, to, color, extra) });

describe('Boon ids', () => {
  it('match the shop ids', () => {
    for (const [key, id] of Object.entries(MATCH_BOONS)) expect(BOON_IDS[key as keyof typeof BOON_IDS]).toBe(id);
  });
});

describe('Boon targets', () => {
  it('mirrors a target to Black on its own side', () => {
    expect(mirrorTarget('b1', 'white', STANDARD_BOARD)).toBe('b1');
    expect(mirrorTarget('b1', 'black', STANDARD_BOARD)).toBe('b8');
    expect(mirrorTarget('e2', 'black', STANDARD_BOARD)).toBe('e7');
  });

  it('follows the piece that started on the target, also for Black', () => {
    const start = chessEngine.getInitialState();
    const state = boons(start, 'black', [{ id: knightSchool, target: 'g1' }]);
    expect(state.boons?.black?.pieces[knightSchool]).toBe(start.pieces.get('g8')!.id);
  });

  it('does nothing when the target holds the wrong piece', () => {
    const state = boons(chessEngine.getInitialState(), 'white', [{ id: knightSchool, target: 'c1' }]);
    expect(state.boons?.white?.pieces[knightSchool]).toBeUndefined();
  });
});

describe('P1 Training Wheels', () => {
  const base = () => makeEmptyState([makePiece('king', 'white', 'a1'), makePiece('pawn', 'white', 'e4'), makePiece('king', 'black', 'h8')]);
  // The target is the pawn's starting square; set the id by hand on a custom board.
  const withWheels = (state: GameState) => {
    const next = boons(state, 'white', [{ id: trainingWheels, target: 'e2' }]);
    return { ...next, boons: { white: { ...next.boons!.white!, pieces: { [trainingWheels]: 'white-pawn-e4' } } } };
  };

  it('steps the pawn straight back once, then never again this match', () => {
    const state = withWheels(base());
    expect(legal(state, 'e4')).toEqual(['e3', 'e5']);
    const after = play(state, 'e4', 'e3');
    expect(after.moveHistory[0].notation).toBe('e4-e3');
    expect(after.pieces.get('e3')?.type).toBe('pawn');
    expect(boonReady(after, 'white', trainingWheels)).toBe(false);
    const black = play(after, 'h8', 'h7');
    expect(legal(black, 'e3')).toEqual(['e4']);
  });

  it('never steps onto the 1st rank and never onto a piece', () => {
    const state = withWheels(makeEmptyState([makePiece('king', 'white', 'a1'), makePiece('pawn', 'white', 'e4'), makePiece('knight', 'black', 'e3'), makePiece('king', 'black', 'h8')]));
    expect(legal(state, 'e4')).toEqual(['e5']);
    const low = boons(makeEmptyState([makePiece('king', 'white', 'a1'), makePiece('pawn', 'white', 'e2'), makePiece('king', 'black', 'h8')]), 'white', [{ id: trainingWheels, target: 'e2' }]);
    expect(legal(low, 'e2')).toEqual(['e3', 'e4']);
  });

  it('is never a way out of the rules: no step back that leaves the King in check', () => {
    // The e4 pawn shields the King on e1 from the e8 rook... a step back still shields it, so it is allowed.
    const state = withWheels(makeEmptyState([makePiece('king', 'white', 'e1'), makePiece('pawn', 'white', 'e4'), makePiece('rook', 'black', 'e8'), makePiece('king', 'black', 'h8'), makePiece('bishop', 'black', 'b6')]));
    // The b6 bishop pins nothing on e3: legal. Put a knight on d5 attacking... the move is still checked by the engine.
    expect(legal(state, 'e4')).toContain('e3');
    const pinned = withWheels(makeEmptyState([makePiece('king', 'white', 'h4'), makePiece('pawn', 'white', 'e4'), makePiece('rook', 'black', 'a4'), makePiece('king', 'black', 'h8')]));
    expect(legal(pinned, 'e4')).toEqual([]);
  });

  it('only the chosen pawn steps back, and only for its side', () => {
    const state = withWheels(makeEmptyState([makePiece('king', 'white', 'a1'), makePiece('pawn', 'white', 'e4'), makePiece('pawn', 'white', 'd4'), makePiece('king', 'black', 'h8')]));
    expect(legal(state, 'd4')).toEqual(['d5']);
  });
});

describe('P2 Pawn Helmet', () => {
  it('sends the chosen pawn home the first time it is captured, then it can fall', () => {
    let state = boons(chessEngine.getInitialState(), 'white', [{ id: pawnHelmet, target: 'e2' }]);
    state = play(state, 'e2', 'e4');
    state = play(state, 'd7', 'd5');
    state = play(state, 'a2', 'a3');
    state = play(state, 'd5', 'e4');
    expect(state.pieces.get('e4')?.color).toBe('black');
    expect(state.pieces.get('e2')?.type).toBe('pawn');
    expect(state.pieces.get('e2')?.color).toBe('white');
    expect(boonReady(state, 'white', pawnHelmet)).toBe(false);
    expect(state.eventHistory.some(e => e.modifierId === 'boon:pawn-helmet' && e.color === 'white')).toBe(true);
    // The returned pawn is a new piece, so the capture still counts as a loss.
    expect(state.pieces.get('e2')?.id).not.toBe(chessEngine.getInitialState().pieces.get('e2')?.id);
  });

  it('saves the pawn once: a used helmet lets it fall', () => {
    let state = boons(makeEmptyState([makePiece('king', 'white', 'a1'), makePiece('pawn', 'white', 'e4'), makePiece('pawn', 'black', 'd5'), makePiece('king', 'black', 'h8')]), 'white', [{ id: pawnHelmet, target: 'e2' }]);
    state = { ...state, boons: { white: { ...state.boons!.white!, pieces: { [pawnHelmet]: 'white-pawn-e4' }, used: [pawnHelmet] } }, turn: 'black' };
    state = play(state, 'd5', 'e4');
    expect(state.pieces.has('e2')).toBe(false);
  });

  it('is captured as normal when its starting square is taken', () => {
    let state = boons(makeEmptyState([makePiece('king', 'white', 'a1'), makePiece('pawn', 'white', 'e4'), makePiece('knight', 'white', 'e2'), makePiece('pawn', 'black', 'd5'), makePiece('king', 'black', 'h8')]), 'white', [{ id: pawnHelmet, target: 'e2' }]);
    state = { ...state, boons: { white: { ...state.boons!.white!, pieces: { [pawnHelmet]: 'white-pawn-e4' } } }, turn: 'black' };
    state = play(state, 'd5', 'e4');
    expect(state.pieces.get('e2')?.type).toBe('knight');
    expect([...state.pieces.values()].filter(p => p.color === 'white' && p.type === 'pawn')).toHaveLength(0);
    expect(boonReady(state, 'white', pawnHelmet)).toBe(false);
  });

  it('never comes back giving check to the capturer', () => {
    // The e2 pawn took on d3. Back on e2 it would attack the black King that takes it on d3.
    let state = boons(makeEmptyState([makePiece('king', 'white', 'a1'), makePiece('pawn', 'white', 'd3'), makePiece('rook', 'white', 'h1'), makePiece('king', 'black', 'c4')]), 'white', [{ id: pawnHelmet, target: 'e2' }]);
    state = { ...state, boons: { white: { ...state.boons!.white!, pieces: { [pawnHelmet]: 'white-pawn-d3' } } }, turn: 'black' };
    state = play(state, 'c4', 'd3');
    expect(state.pieces.has('e2')).toBe(false);
    expect(chessEngine.isInCheck(state, 'black')).toBe(false);
  });

  it('works for Black on its own side', () => {
    let state = boons(chessEngine.getInitialState(), 'black', [{ id: pawnHelmet, target: 'd2' }]);
    state = play(state, 'e2', 'e4');
    state = play(state, 'd7', 'd5');
    state = play(state, 'e4', 'd5');
    expect(state.pieces.get('d7')?.color).toBe('black');
    expect(state.pieces.get('d5')?.color).toBe('white');
  });
});

describe('P3 Knight School', () => {
  it('lets the chosen knight step one square straight to an empty square, every turn, never capturing', () => {
    let state = boons(makeEmptyState([makePiece('king', 'white', 'a1'), makePiece('knight', 'white', 'd4'), makePiece('pawn', 'black', 'd5'), makePiece('king', 'black', 'h8')]), 'white', [{ id: knightSchool, target: 'b1' }]);
    state = { ...state, boons: { white: { ...state.boons!.white!, pieces: { [knightSchool]: 'white-knight-d4' } } } };
    const moves = legal(state, 'd4');
    expect(moves).toEqual(expect.arrayContaining(['c4', 'e4', 'd3']));
    expect(moves).not.toContain('d5');
    state = play(state, 'd4', 'e4');
    state = play(state, 'h8', 'h7');
    expect(legal(state, 'e4')).toEqual(expect.arrayContaining(['e3', 'f4', 'd4', 'e5']));
  });

  it('a straight step is no attack: it never gives check', () => {
    let state = boons(makeEmptyState([makePiece('king', 'white', 'a1'), makePiece('knight', 'white', 'd4'), makePiece('king', 'black', 'd5')]), 'white', [{ id: knightSchool, target: 'b1' }]);
    state = { ...state, boons: { white: { ...state.boons!.white!, pieces: { [knightSchool]: 'white-knight-d4' } } }, turn: 'black' };
    expect(chessEngine.isInCheck(state, 'black')).toBe(false);
  });
});

describe('Boons and cards that change a piece', () => {
  it('Knight School stays with a knight that Knight Rider turns into a nightrider', () => {
    let state = startReplayState('kr', 4, [MODIFIER_IDS.knightRider], [], {}, undefined, undefined, { white: [{ id: knightSchool, target: 'b1' }] });
    expect(state.pieces.get('b1')?.type).toBe('nightrider');
    state = play(state, 'b2', 'b4');
    state = play(state, 'a7', 'a6');
    expect(legal(state, 'b1')).toContain('b2');
  });
});

describe("P4 Bishop's Umbrella", () => {
  it('steps the chosen bishop straight once per match, then never again', () => {
    let state = boons(makeEmptyState([makePiece('king', 'white', 'a1'), makePiece('bishop', 'white', 'c1'), makePiece('king', 'black', 'h8'), makePiece('pawn', 'black', 'a7')]), 'white', [{ id: bishopsUmbrella, target: 'c1' }]);
    expect(legal(state, 'c1')).toEqual(expect.arrayContaining(['b1', 'd1', 'c2']));
    state = play(state, 'c1', 'c2');
    expect(boonReady(state, 'white', bishopsUmbrella)).toBe(false);
    state = play(state, 'h8', 'g8');
    expect(legal(state, 'c2')).not.toContain('c3');
    expect(legal(state, 'c2')).toContain('d3');
  });

  it('a normal diagonal move does not use it', () => {
    let state = boons(makeEmptyState([makePiece('king', 'white', 'a1'), makePiece('bishop', 'white', 'c1'), makePiece('king', 'black', 'h8')]), 'white', [{ id: bishopsUmbrella, target: 'c1' }]);
    state = play(state, 'c1', 'e3');
    expect(boonReady(state, 'white', bishopsUmbrella)).toBe(true);
  });
});

describe('P5 Moving Day', () => {
  const setup = (color: Color = 'white') => {
    const pieces = [
      makePiece('king', 'white', 'e1'), makePiece('rook', 'white', 'h1'), makePiece('rook', 'white', 'a1'),
      makePiece('king', 'black', 'e8'), makePiece('rook', 'black', 'h8'), makePiece('rook', 'black', 'a8'),
    ];
    return boons(makeEmptyState(pieces), color, [{ id: movingDay, target: 'h1' }]);
  };

  it('castles with the chosen rook after the King has moved, once', () => {
    let state = setup();
    expect(legal(state, 'e1')).toContain('g1');
    expect(legal(state, 'e1')).not.toContain('c1'); // only the chosen rook
    state = play(state, 'e1', 'g1');
    expect(state.pieces.get('g1')?.type).toBe('king');
    expect(state.pieces.get('f1')?.type).toBe('rook');
    expect(boonReady(state, 'white', movingDay)).toBe(false);
    // A used Boon changes the position for repetition.
    expect(positionKey(state)).not.toBe(positionKey({ ...state, boons: setup().boons }));
    // Back on the start squares: no second castle.
    state = play(state, 'e8', 'd8');
    const back = { ...state, pieces: new Map(state.pieces) };
    const king = back.pieces.get('g1')!;
    const rook = back.pieces.get('f1')!;
    back.pieces.delete('g1');
    back.pieces.delete('f1');
    back.pieces.set('e1', { ...king, square: 'e1' });
    back.pieces.set('h1', { ...rook, square: 'h1' });
    expect(legal(back, 'e1')).not.toContain('g1');
  });

  it('keeps every other castling rule: not in check, not through check, path empty', () => {
    const inCheck = setup();
    inCheck.pieces.set('e5', makePiece('rook', 'black', 'e5'));
    expect(legal(inCheck, 'e1')).not.toContain('g1');
    const through = setup();
    through.pieces.set('f5', makePiece('rook', 'black', 'f5'));
    expect(legal(through, 'e1')).not.toContain('g1');
    const blocked = setup();
    blocked.pieces.set('g1', makePiece('knight', 'white', 'g1'));
    expect(legal(blocked, 'e1')).not.toContain('g1');
    const offHome = setup();
    offHome.pieces.delete('e1');
    offHome.pieces.set('d1', makePiece('king', 'white', 'd1'));
    expect(legal(offHome, 'd1')).not.toContain('f1');
  });

  it('castles with a rook Hopscotch turned into a Grasshopper under its rules v2, not v1', () => {
    const state = setup();
    const rook = state.pieces.get('h1')!;
    state.pieces.set('h1', { ...rook, type: 'grasshopper' });
    expect(legal(state, 'e1')).toContain('g1');
    expect(legal({ ...state, rules: { [MODIFIER_IDS.hopscotch]: 1 } }, 'e1')).not.toContain('g1');
  });

  it('a normal castle with rights intact does not use it', () => {
    let state = setup();
    state.flags.castlingRights.white = { kingSide: true, queenSide: true };
    state = play(state, 'e1', 'g1');
    expect(boonReady(state, 'white', movingDay)).toBe(true);
  });

  it('works for Black with a mirrored target', () => {
    let state = setup('black');
    state = play(state, 'a1', 'a2');
    expect(legal(state, 'e8')).toContain('g8');
    state = play(state, 'e8', 'g8');
    expect(state.pieces.get('f8')?.type).toBe('rook');
    expect(boonReady(state, 'black', movingDay)).toBe(false);
  });

  it('castles only toward the chosen rook\'s own corner', () => {
    // The h1 rook walks round to a1: no queenside castle with it.
    const state = setup();
    const rook = state.pieces.get('h1')!;
    state.pieces.delete('h1');
    state.pieces.delete('a1');
    state.pieces.set('a1', { ...rook, square: 'a1' });
    expect(legal(state, 'e1')).not.toContain('c1');
    expect(legal(state, 'e1')).not.toContain('g1');
  });

  it('only a corner rook on the home rank can be chosen', () => {
    const state = boons(chessEngine.getInitialState(), 'white', [{ id: movingDay, target: 'b1' }]);
    expect(state.boons?.white?.pieces[movingDay]).toBeUndefined();
  });
});

describe('P7 Spare Pawn', () => {
  it('adds one pawn on a seeded empty square of the 3rd rank, the same for the same seed', () => {
    const start = (seed: number, color: Color) => withBoons({ ...chessEngine.getInitialState(), prngSeed: seed, prngState: seed }, { [color]: [{ id: sparePawn }] });
    const a = start(11, 'white');
    const extra = [...a.pieces.values()].filter(p => p.color === 'white' && p.type === 'pawn' && p.square[1] === '3');
    expect(extra).toHaveLength(1);
    expect(start(11, 'white').pieces.get(extra[0].square)?.id).toBe(extra[0].id);
    const squares = new Set([1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(seed => [...start(seed, 'white').pieces.values()].find(p => p.square[1] === '3')!.square));
    expect(squares.size).toBeGreaterThan(1);
    const black = start(11, 'black');
    expect([...black.pieces.values()].filter(p => p.color === 'black' && p.type === 'pawn' && p.square[1] === '6')).toHaveLength(1);
    // The new start position counts once for repetition.
    expect(a.positionHistory).toEqual({ [positionKey(a)]: 1 });
    // It never touches the game's own random state.
    expect(a.prngState).toBe(11);
  });
});

describe('Boons in replays', () => {
  const picks = { white: [{ id: trainingWheels, target: 'e2' as Square }] };
  const actions = [ply('e2', 'e4', 'white'), ply('e7', 'e5', 'black'), ply('e4', 'e3', 'white')];

  it('rebuilds the Boons from the record; without them the same moves do not apply', () => {
    const frames = replayFrames('boon', 5, { white: [], black: [] }, actions, {}, undefined, undefined, picks)!;
    expect(frames).not.toBeNull();
    const last = frames[frames.length - 1];
    expect(last.pieces.get('e3')?.type).toBe('pawn');
    expect(replayFrames('boon', 5, { white: [], black: [] }, actions)).toBeNull();
    const spare = replayFrames('boon', 5, { white: [], black: [] }, [], {}, undefined, undefined, { white: [{ id: sparePawn }] })!;
    expect([...spare[0].pieces.values()].filter(p => p.color === 'white' && p.type === 'pawn')).toHaveLength(9);
  });

  it('keeps Boons on a match record', () => {
    const record: MatchRecord = {
      v: REPLAY_VERSION, id: 'r', kind: 'bot', startedAt: '2026-12-05T00:00:00Z', finishedAt: '2026-12-05T00:10:00Z',
      players: { white: 'Viktor', black: 'Bot' }, seat: 'white', prngSeed: 5, modifiers: { white: [], black: [] },
      actions, status: 'active', winner: null, timeControl: 'untimed', boons: picks,
    };
    expect(isMatchRecord(record)).toBe(true);
    expect(isMatchRecord({ ...record, boons: { white: [{ id: 5 }] } })).toBe(false);
    expect(isMatchRecord({ ...record, boons: { white: [{ id: 'x', target: 'z9' }] } })).toBe(false);
    expect(replayRecord(record)?.frames.slice(-1)[0]?.pieces.get('e3')?.type).toBe('pawn');
  });

  it('works next to a drafted card', () => {
    // Crab Rave (MOD-E014) gives pawns a sideways step; Training Wheels adds the step back.
    const state = startReplayState('mix', 3, [MODIFIER_IDS.crabRave], [], {}, undefined, undefined, { white: [{ id: trainingWheels, target: 'e2' }] });
    let next = play(state, 'e2', 'e4');
    next = play(next, 'a7', 'a6');
    expect(legal(next, 'e4')).toEqual(['d4', 'e3', 'e5', 'f4']);
  });

  it('a game with no Boons runs no Boon rules', () => {
    const state = withBoons(chessEngine.getInitialState(), undefined);
    expect(state.boons).toBeUndefined();
  });
});
