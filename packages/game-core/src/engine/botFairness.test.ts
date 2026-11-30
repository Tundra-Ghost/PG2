import { describe, expect, it } from 'vitest';
import '../modifiers/index';
import { MODIFIER_IDS } from '../modifiers/ids';
import { makeEmptyState, makePiece } from '../modifiers/testHelpers';
import { redactForViewer } from '../net/redact';
import { CHICK_BLUNDER_RATE, EGG_CAPTURE_RATE, botView, listBotMoves, getChickBotMove, getEggBotMove, getPigeonBotMove } from './bot';
import { chessEngine } from './ChessEngine';
import { seededRandom } from './prng';

/** Chick at full strength: these tests check what it sees, not its random slips. */
const BEST = { blunderRate: 0 };

const card = (id: string) => ({ id, name: id, activeFor: 'both' as const, sourceColor: null });

describe('bots see only what their seat sees (#254)', () => {
  it('use the same per-seat view the server sends online', () => {
    const state = makeEmptyState([makePiece('king', 'white', 'h1'), makePiece('king', 'black', 'h8'), makePiece('rook', 'white', 'a1')]);
    const view = botView(state, 'black');
    const sent = redactForViewer(state, 'black');
    expect([...view.pieces.values()]).toEqual([...sent.pieces.values()]);
    expect(view.modifierState).toEqual(sent.modifierState);
  });

  it('read a Sus disguise as what it shows, not what it is', () => {
    const state = makeEmptyState([
      makePiece('king', 'white', 'h1'),
      makePiece('queen', 'white', 'd4'),
      makePiece('knight', 'white', 'a8'),
      makePiece('king', 'black', 'h6'),
      makePiece('rook', 'black', 'd8'),
    ]);
    state.turn = 'black';
    state.activeModifiers = [card(MODIFIER_IDS.sus)];
    state.modifierState = { [MODIFIER_IDS.sus]: { white: { pieceId: 'white-queen-d4', shownAs: 'pawn' } } };
    expect(botView(state, 'black').pieces.get('d4')?.type).toBe('pawn');
    // The knight looks worth more than the "pawn", so Chick takes the knight.
    expect(getChickBotMove(state, 'black', () => 0, BEST)).toMatchObject({ from: 'd8', to: 'a8' });
  });

  it('do not know where the Minesweeper mines are', () => {
    const state = makeEmptyState([makePiece('king', 'white', 'e1'), makePiece('king', 'black', 'e8')]);
    state.activeModifiers = [card(MODIFIER_IDS.minesweeper)];
    state.modifierState = { [MODIFIER_IDS.minesweeper]: { mines: ['d4', 'e5'], clues: [] } };
    const view = botView(state, 'white');
    expect(JSON.stringify(view.modifierState)).not.toContain('d4');
    expect(JSON.stringify(view.modifierState)).not.toContain('e5');
  });

  it('do not read the undo snapshots of Ctrl+Z', () => {
    const state = makeEmptyState([makePiece('king', 'white', 'e1'), makePiece('king', 'black', 'e8')]);
    state.activeModifiers = [card(MODIFIER_IDS.ctrlZ)];
    state.modifierState = { [MODIFIER_IDS.ctrlZ]: { white: { snapshot: { secret: true } } } };
    expect(botView(state, 'black').modifierState[MODIFIER_IDS.ctrlZ]).toEqual({ white: { ready: true } });
  });

  it('cannot foresee random events: the seed is not in the view', () => {
    const state = makeEmptyState([makePiece('king', 'white', 'e1'), makePiece('king', 'black', 'e8')]);
    state.prngSeed = 1234;
    state.prngState = 5678;
    const view = botView(state, 'white');
    expect(view.prngSeed).toBe(0);
    expect(view.prngState).toBe(0);
  });

  it('keep enemy Kings in fog, so the rules do not read the enemy as gone', () => {
    const state = makeEmptyState([makePiece('king', 'white', 'h1'), makePiece('king', 'black', 'h8'), makePiece('queen', 'black', 'a8')]);
    state.turn = 'black';
    state.activeModifiers = [card(MODIFIER_IDS.darkAndScared)];
    expect(redactForViewer(state, 'black').pieces.has('h1')).toBe(false);
    expect(botView(state, 'black').pieces.get('h1')?.type).toBe('king');
  });

  it('still see repetitions when nothing is hidden', () => {
    const state = makeEmptyState([makePiece('king', 'white', 'a1'), makePiece('queen', 'white', 'd1'), makePiece('king', 'black', 'h8')]);
    state.turn = 'black';
    const kg8 = { from: 'h8', to: 'g8', playerColor: 'black' } as const;
    const key = Object.keys(chessEngine.applyMove(state, kg8).positionHistory).find(k => !(k in state.positionHistory))!;
    state.positionHistory = { ...state.positionHistory, [key]: 2 };
    expect(botView(state, 'black').positionHistory[key]).toBe(2);
    // Down a queen, Pigeon takes the threefold draw.
    for (let seed = 1; seed <= 5; seed++) {
      expect(getPigeonBotMove(state, 'black', { depth: 1, random: seededRandom(seed) })).toMatchObject({ from: 'h8', to: 'g8' });
    }
  });

  it('play a seeded legal move when the real board refuses the plan', () => {
    // The "pawn" on c3 is a Sus bishop pinning the knight, so Nxf3 is illegal.
    const state = makeEmptyState([
      makePiece('king', 'white', 'a1'),
      makePiece('bishop', 'white', 'c3'),
      makePiece('rook', 'white', 'f3'),
      makePiece('king', 'black', 'h8'),
      makePiece('knight', 'black', 'e5'),
    ]);
    state.turn = 'black';
    state.activeModifiers = [card(MODIFIER_IDS.sus)];
    state.modifierState = { [MODIFIER_IDS.sus]: { white: { pieceId: 'white-bishop-c3', shownAs: 'pawn' } } };
    for (let seed = 1; seed <= 10; seed++) {
      const move = getChickBotMove(state, 'black', seededRandom(seed), BEST)!;
      expect(move.from).toBe('h8');
      expect(chessEngine.validateMove(state, move).valid).toBe(true);
      expect(getChickBotMove(state, 'black', seededRandom(seed), BEST)).toEqual(move);
    }
  });

  it('never replan on the real board when the hidden pieces block the plan', () => {
    // A cloaked white bishop on d4 blocks a4-g4. The view says the slide is legal.
    const state = makeEmptyState([
      makePiece('king', 'white', 'h1'),
      makePiece('bishop', 'white', 'd4'),
      makePiece('pawn', 'white', 'g4'),
      makePiece('king', 'black', 'h8'),
      makePiece('rook', 'black', 'a4'),
    ]);
    state.turn = 'black';
    state.activeModifiers = [card(MODIFIER_IDS.invisibilityCloak)];
    state.modifierState = { [MODIFIER_IDS.invisibilityCloak]: { white: { pieceId: 'white-bishop-d4', until: 99 } } };
    const move = getChickBotMove(state, 'black', () => 0, BEST)!;
    // It never takes the bishop it cannot see.
    expect(move.to).not.toBe('d4');
    expect(chessEngine.validateMove(state, move).valid).toBe(true);
  });
});

describe('Chick slips (#254)', () => {
  const state = () => {
    const s = makeEmptyState([
      makePiece('king', 'white', 'h1'),
      makePiece('queen', 'white', 'd5'),
      makePiece('king', 'black', 'a8'),
      makePiece('rook', 'black', 'd8'),
      makePiece('pawn', 'black', 'h7'),
    ]);
    s.turn = 'black';
    return s;
  };

  it('misses a free queen about 30% of the time', () => {
    expect(CHICK_BLUNDER_RATE).toBe(0.3);
    let missed = 0;
    const games = 400;
    for (let seed = 1; seed <= games; seed++) {
      const move = getChickBotMove(state(), 'black', seededRandom(seed));
      if (move?.to !== 'd5') missed++;
    }
    // A random pick can still land on the capture, so the miss rate sits a little under 30%.
    expect(missed / games).toBeGreaterThan(0.15);
    expect(missed / games).toBeLessThan(0.4);
  });

  it('always plays a legal move when it slips', () => {
    for (let seed = 1; seed <= 50; seed++) {
      const s = state();
      expect(chessEngine.validateMove(s, getChickBotMove(s, 'black', seededRandom(seed), { blunderRate: 1 })!).valid).toBe(true);
    }
  });

  it('slips the same way for the same seed, so saves replay', () => {
    for (let seed = 1; seed <= 20; seed++) {
      expect(getChickBotMove(state(), 'black', seededRandom(seed))).toEqual(getChickBotMove(state(), 'black', seededRandom(seed)));
    }
  });
});

describe('Egg, the easiest bot', () => {
  const state = () => {
    const s = makeEmptyState([
      makePiece('king', 'white', 'h1'),
      makePiece('queen', 'white', 'd5'),
      makePiece('king', 'black', 'a6'),
      makePiece('rook', 'black', 'd8'),
      makePiece('pawn', 'black', 'h7'),
    ]);
    s.turn = 'black';
    return s;
  };

  it('takes a free queen only some of the time, far less often than Chick', () => {
    expect(EGG_CAPTURE_RATE).toBeLessThan(1 - CHICK_BLUNDER_RATE);
    let eggTook = 0;
    let chickTook = 0;
    const games = 400;
    for (let seed = 1; seed <= games; seed++) {
      if (getEggBotMove(state(), 'black', seededRandom(seed))?.to === 'd5') eggTook++;
      if (getChickBotMove(state(), 'black', seededRandom(seed))?.to === 'd5') chickTook++;
      if (seed === 1) expect(listBotMoves(state(), 'black').length).toBeGreaterThan(10);
    }
    expect(eggTook / games).toBeGreaterThan(0.2);
    expect(eggTook / games).toBeLessThan(0.55);
    expect(chickTook).toBeGreaterThan(eggTook + games * 0.2);
  });

  it('always takes a winning capture when it looks, and never plays an illegal move', () => {
    for (let seed = 1; seed <= 50; seed++) {
      const s = state();
      expect(getEggBotMove(s, 'black', seededRandom(seed), { captureRate: 1 })).toMatchObject({ from: 'd8', to: 'd5' });
      expect(chessEngine.validateMove(s, getEggBotMove(s, 'black', seededRandom(seed), { captureRate: 0 })!).valid).toBe(true);
    }
  });

  it('does not look for mate in one', () => {
    // Ra1# is on the board, but it is no capture, so Egg treats it like any other move.
    const s = makeEmptyState([
      makePiece('king', 'white', 'h1'),
      makePiece('pawn', 'white', 'g2'),
      makePiece('pawn', 'white', 'h2'),
      makePiece('king', 'black', 'a8'),
      makePiece('rook', 'black', 'b8'),
      makePiece('pawn', 'black', 'a7'),
    ]);
    s.turn = 'black';
    let mates = 0;
    for (let seed = 1; seed <= 200; seed++) {
      const move = getEggBotMove(s, 'black', seededRandom(seed), { captureRate: 1 });
      if (move?.from === 'b8' && move.to === 'b1') mates++;
    }
    expect(mates).toBeLessThan(60);
  });

  it('plays the same move for the same seed, so saves and replays match', () => {
    for (let seed = 1; seed <= 20; seed++) {
      expect(getEggBotMove(state(), 'black', seededRandom(seed))).toEqual(getEggBotMove(state(), 'black', seededRandom(seed)));
      const opening = chessEngine.getInitialState();
      opening.prngSeed = seed;
      opening.prngState = seed;
      expect(getEggBotMove(opening, 'white')).toEqual(getEggBotMove(opening, 'white'));
    }
  });

  it('plans on the seat view, like the other bots', () => {
    const s = makeEmptyState([
      makePiece('king', 'white', 'h1'),
      makePiece('queen', 'white', 'd4'),
      makePiece('knight', 'white', 'a8'),
      makePiece('king', 'black', 'h6'),
      makePiece('rook', 'black', 'd8'),
    ]);
    s.turn = 'black';
    s.activeModifiers = [card(MODIFIER_IDS.sus)];
    s.modifierState = { [MODIFIER_IDS.sus]: { white: { pieceId: 'white-queen-d4', shownAs: 'pawn' } } };
    // The disguised queen looks like a pawn, so Egg goes for the knight.
    expect(getEggBotMove(s, 'black', () => 0, { captureRate: 1 })).toMatchObject({ from: 'd8', to: 'a8' });
  });
});
