import { describe, expect, it } from 'vitest';
import './index';
import { chessEngine } from '../engine/ChessEngine';
import { getAbilityOptions } from '../engine/abilities';
import { withRelics } from '../engine/relics';
import { getHiddenPieceIds } from '../engine/visibility';
import type { Color, GameState, Piece, Square } from '../engine/types';
import { MODIFIER_IDS } from './ids';
import { getLavaPreview, lavaTilesAt } from './definitions/floor-is-lava';
import { minesweeperDef } from './definitions/minesweeper';
import { YEET_COOLDOWN } from './definitions/yeet';
import { getCloakedPiece, invisibilityCloakDef } from './definitions/invisibility-cloak';
import { getPigeonHops, hatofulGambitDef, hopEvery, PIGEON_HOP_PLIES } from './definitions/hatoful-gambit';
import { makeEmptyState, makePiece, move } from './testHelpers';
import { quirkChoiceAllowed, quirkChoiceOptions, quirkChoicesNeeded, withQuirkChoice } from '../engine/quirkChoices';
import { redactForViewer } from '../net/redact';
import { replayFrames, startReplayState } from '../replay/replay';

/** A board with the card drafted by `owner`, who brought these relics (Quirks). */
function drafted(pieces: Piece[], id: string, relics: string[], owner: Color = 'white', extra: { id: string; sourceColor: Color }[] = []): GameState {
  return chessEngine.activateDraftModifiers(withRelics(makeEmptyState(pieces), { [owner]: relics }), [{ id, sourceColor: owner }, ...extra]);
}

const kings = () => [makePiece('king', 'white', 'a1'), makePiece('king', 'black', 'h8')];

function lavaSquares(state: GameState): Square[] {
  return [...state.tiles].filter(([, tile]) => tile.effects.some(e => e.type === 'lava')).map(([sq]) => sq).sort();
}

function setLava(state: GameState, squares: Square[]): void {
  for (const [sq, tile] of [...state.tiles]) state.tiles.set(sq, { ...tile, effects: tile.effects.filter(e => e.type !== 'lava') });
  for (const sq of squares) state.tiles.set(sq, { square: sq, effects: [{ type: 'lava', turnsRemaining: -1 }] });
}

describe('The Floor Is Lava Quirks', () => {
  const LAVA = MODIFIER_IDS.floorIsLava;

  it('Slow Burn: 5 tiles, moving every 4 moves; it applies to both sides (Shared)', () => {
    const state = drafted(kings(), LAVA, ['quirk:lava_slow_burn'], 'black');
    expect(lavaSquares(state)).toHaveLength(5);
    expect(getLavaPreview(state)).toHaveLength(5);
    const before = lavaSquares(state);
    // Turn 3 is a base rotation; with Slow Burn nothing moves until turn 4.
    const at3 = { ...state, turnNumber: 3 };
    expect(lavaSquares(chessEngine.beginTurn(at3))).toEqual(before);
    const at4 = chessEngine.beginTurn({ ...state, turnNumber: 4 });
    expect(lavaSquares(at4)).toEqual([...getLavaPreview(state)].sort());
  });

  it('Rising Heat: 3 tiles at first, 4 from round 16, and the preview always shows them all', () => {
    const state = drafted(kings(), LAVA, ['quirk:lava_rising_heat']);
    expect(lavaSquares(state)).toHaveLength(3);
    expect(lavaTilesAt(state, 30)).toBe(3);
    expect(lavaTilesAt(state, 31)).toBe(4);
    // The rotation on turn 33 has 4 tiles, so the preview chosen on turn 30 shows 4.
    const at30 = chessEngine.beginTurn({ ...state, turnNumber: 30 });
    expect(getLavaPreview(at30)).toHaveLength(4);
    const at33 = chessEngine.beginTurn({ ...at30, turnNumber: 33 });
    expect(lavaSquares(at33)).toEqual([...getLavaPreview(at30)].sort());
  });

  it('Cool Shoes: the first piece of each side to land on lava lives and the tile goes out; the next one burns', () => {
    const state = drafted([...kings(), makePiece('rook', 'white', 'c1'), makePiece('rook', 'white', 'd1'), makePiece('rook', 'black', 'e8')], LAVA, ['quirk:lava_cool_shoes']);
    setLava(state, ['c4', 'd4', 'e5']);
    const first = chessEngine.applyMove(state, move('c1', 'c4', 'white'));
    expect(first.pieces.get('c4')).toMatchObject({ type: 'rook', color: 'white' });
    expect(lavaSquares(first)).toEqual(['d4', 'e5']);
    expect(first.eventHistory.slice(-1)[0]?.message).toContain('Cool Shoes');
    // Black's first landing is free too.
    const second = chessEngine.applyMove(first, move('e8', 'e5', 'black'));
    expect(second.pieces.get('e5')).toMatchObject({ color: 'black' });
    // White's second burns (lava may have moved on turn 3, so put it back).
    setLava(second, ['d4']);
    const third = chessEngine.applyMove(second, move('d1', 'd4', 'white'));
    expect(third.pieces.has('d4')).toBe(false);
  });

  it('without the Quirk, the base card is unchanged', () => {
    const state = drafted(kings(), LAVA, []);
    expect(lavaSquares(state)).toHaveLength(4);
  });
});

describe('Minesweeper Quirks', () => {
  const MINES = MODIFIER_IDS.minesweeper;
  const mines = (state: GameState): Square[] => ((state.modifierState[MINES] as { mines?: Square[] }).mines ?? []);

  it('Big Board: 6 mines, 3 on each half, never next to a King', () => {
    const state = drafted(kings(), MINES, ['quirk:mines_big_board']);
    const laid = mines(state);
    expect(laid).toHaveLength(6);
    expect(laid.filter(sq => sq[1] === '3' || sq[1] === '4')).toHaveLength(3);
    expect(laid.filter(sq => sq[1] === '5' || sq[1] === '6')).toHaveLength(3);
  });

  it('Big Board: passing a square shows its clue, and passing a mine never sets it off', () => {
    const state = drafted([...kings(), makePiece('rook', 'white', 'b1')], MINES, ['quirk:mines_big_board']);
    state.modifierState = { ...state.modifierState, [MINES]: { mines: ['b4', 'c6'], clues: [] } };
    const next = chessEngine.applyMove(state, move('b1', 'b7', 'white'));
    expect(next.pieces.get('b7')).toMatchObject({ type: 'rook' });
    const clues = minesweeperDef.redactState!(next, 'black') as { clues: { square: Square; count: number }[] };
    const at = Object.fromEntries(clues.clues.map(c => [c.square, c.count]));
    expect(at).toMatchObject({ b2: 0, b3: 1, b4: 1, b5: 2, b6: 1, b7: 1 });
    expect(mines(next)).toEqual(['b4', 'c6']);
  });

  it('Late Bloom: no mines until round 7, then never under a piece or next to a King', () => {
    const pieces = [...kings(), makePiece('knight', 'white', 'c4'), makePiece('knight', 'black', 'f5')];
    const state = drafted(pieces, MINES, ['quirk:mines_late_bloom']);
    expect(mines(state)).toEqual([]);
    expect(mines(chessEngine.beginTurn({ ...state, turnNumber: 12 }))).toEqual([]);
    const bloomed = chessEngine.beginTurn({ ...state, turnNumber: 13 });
    const laid = mines(bloomed);
    expect(laid).toHaveLength(4);
    expect(laid).not.toContain('c4');
    expect(laid).not.toContain('f5');
    expect(bloomed.eventHistory.slice(-1)[0]?.title).toBe('Late Bloom');
    // Mines are still never sent to a player (the base card's redaction).
    expect(minesweeperDef.redactState!(bloomed, 'white')).not.toHaveProperty('mines');
  });
});

describe('YEET Quirks', () => {
  const YEET = MODIFIER_IDS.yeet;
  const targets = (state: GameState, square: Square) => getAbilityOptions(state, square).find(o => o.modifierId === YEET)?.targets ?? [];

  it('Long Throw: 2 squares when both are empty, 1 when the second is blocked; cooldown 7', () => {
    const state = drafted([...kings(), makePiece('rook', 'white', 'd4'), makePiece('bishop', 'black', 'e4'), makePiece('knight', 'black', 'd5'), makePiece('pawn', 'black', 'd7')], YEET, ['quirk:yeet_long_throw']);
    const far = chessEngine.applyMove(state, move('d4', 'e4', 'white', { ability: YEET }));
    expect(far.pieces.get('g4')).toMatchObject({ type: 'bishop' });
    expect(far.pieces.get('d4')!.abilityCooldowns?.[YEET]).toBe(YEET_COOLDOWN + 1);
    expect(far.eventHistory.slice(-1)[0]?.message).toMatch(/^Long Throw:/);
    const near = chessEngine.applyMove(state, move('d4', 'd5', 'white', { ability: YEET }));
    expect(near.pieces.get('d6')).toMatchObject({ type: 'knight' });
  });

  it('Long Throw with Warm Up: the shared clamp brings the cooldown back to 6', () => {
    const state = drafted([...kings(), makePiece('rook', 'white', 'd4'), makePiece('bishop', 'black', 'e4')], YEET, ['quirk:yeet_long_throw', 'trinket:warm_up']);
    const next = chessEngine.applyMove(state, move('d4', 'e4', 'white', { ability: YEET }));
    expect(next.pieces.get('d4')!.abilityCooldowns?.[YEET]).toBe(YEET_COOLDOWN);
  });

  it('Long Throw with The Floor Is Lava: lava on the first square stops the piece there, and it burns', () => {
    const state = drafted([...kings(), makePiece('rook', 'white', 'd4'), makePiece('bishop', 'black', 'e4')], YEET, ['quirk:yeet_long_throw'], 'white', [{ id: MODIFIER_IDS.floorIsLava, sourceColor: 'black' }]);
    setLava(state, ['f4']);
    const next = chessEngine.applyMove(state, move('d4', 'e4', 'white', { ability: YEET }));
    expect(next.pieces.has('f4')).toBe(false);
    expect(next.pieces.has('g4')).toBe(false);
  });

  it('Follow Through: the rook steps into the square the piece left, and castling on that side ends', () => {
    const state = drafted([makePiece('king', 'white', 'e1'), makePiece('king', 'black', 'a8'), makePiece('rook', 'white', 'h1'), makePiece('knight', 'black', 'h2')], YEET, ['quirk:yeet_follow_through']);
    state.flags.castlingRights = { ...state.flags.castlingRights, white: { kingSide: true, queenSide: false } };
    const next = chessEngine.applyMove(state, move('h1', 'h2', 'white', { ability: YEET }));
    expect(next.pieces.get('h3')).toMatchObject({ type: 'knight' });
    expect(next.pieces.get('h2')).toMatchObject({ type: 'rook', color: 'white' });
    expect(next.pieces.has('h1')).toBe(false);
    expect(next.flags.castlingRights.white.kingSide).toBe(false);
  });

  it('Follow Through: no shove when the rook would step onto lava or leave its King in check', () => {
    const onLava = drafted([...kings(), makePiece('rook', 'white', 'd4'), makePiece('bishop', 'black', 'e4')], YEET, ['quirk:yeet_follow_through'], 'white', [{ id: MODIFIER_IDS.floorIsLava, sourceColor: 'black' }]);
    setLava(onLava, ['e4']);
    expect(targets(onLava, 'd4')).toEqual([]);
    // The rook on d2 is pinned to its King by the black rook on d8: stepping onto e2 would leave check.
    const pinned = drafted([makePiece('king', 'white', 'd1'), makePiece('rook', 'white', 'd2'), makePiece('knight', 'black', 'e2'), makePiece('rook', 'black', 'd8'), makePiece('king', 'black', 'h8')], YEET, ['quirk:yeet_follow_through']);
    expect(targets(pinned, 'd2')).toEqual([]);
  });

  it('Side Arm: the shove goes sideways, toward the middle, and never onto lava', () => {
    const state = drafted([...kings(), makePiece('rook', 'white', 'b4'), makePiece('bishop', 'black', 'c4')], YEET, ['quirk:yeet_side_arm'], 'white', [{ id: MODIFIER_IDS.floorIsLava, sourceColor: 'black' }]);
    setLava(state, []);
    // Along the rank, sideways is up or down the c-file; c5 is nearer the middle than c3.
    const next = chessEngine.applyMove(state, move('b4', 'c4', 'white', { ability: YEET }));
    expect(next.pieces.get('c5')).toMatchObject({ type: 'bishop' });
    expect(next.eventHistory.slice(-1)[0]?.message).toMatch(/^Side Arm:/);
    // With lava on c5, it goes to c3 instead.
    setLava(state, ['c5']);
    const other = chessEngine.applyMove(state, move('b4', 'c4', 'white', { ability: YEET }));
    expect(other.pieces.get('c3')).toMatchObject({ type: 'bishop' });
    // With lava on both sides, there is no shove.
    setLava(state, ['c5', 'c3']);
    expect(targets(state, 'b4')).toEqual([]);
  });

  it('a Quirk is the owner\'s: the other side\'s YEET stays the base card', () => {
    const state = drafted([...kings(), makePiece('rook', 'black', 'd5'), makePiece('bishop', 'white', 'd4')], YEET, ['quirk:yeet_side_arm'], 'white', [{ id: YEET, sourceColor: 'black' }]);
    const black = { ...state, turn: 'black' as const };
    const next = chessEngine.applyMove(black, move('d5', 'd4', 'black', { ability: YEET }));
    expect(next.pieces.get('d3')).toMatchObject({ type: 'bishop' });
  });
});

describe('Invisibility Cloak Quirks', () => {
  const CLOAK = MODIFIER_IDS.invisibilityCloak;

  it('Short Cloak, Long Shadow is dropped: an old save naming it plays the base card', () => {
    const state = drafted([...kings(), makePiece('bishop', 'white', 'c1')], CLOAK, ['quirk:cloak_short']);
    expect((state.modifierState[CLOAK] as Record<string, { until: number }>).white.until).toBe(state.turnNumber + 20);
  });

  it('Two Cloaks: two pieces for 5 rounds; any move of one shows it', () => {
    const state = drafted([...kings(), makePiece('bishop', 'white', 'c1'), makePiece('knight', 'white', 'b1')], CLOAK, ['quirk:cloak_two']);
    expect(getHiddenPieceIds(state, 'black')).toEqual(new Set(['white-bishop-c1', 'white-knight-b1']));
    const memo = state.modifierState[CLOAK] as Record<string, { until: number }>;
    expect(Object.values(memo).map(c => c.until)).toEqual([state.turnNumber + 10, state.turnNumber + 10]);
    // The opponent's copy holds neither.
    expect(invisibilityCloakDef.redactState!(state, 'black')).toBeUndefined();
    const moved = chessEngine.applyMove(state, move('b1', 'c3', 'white'));
    expect(getHiddenPieceIds(moved, 'black')).toEqual(new Set(['white-bishop-c1']));
  });

  it('Two Cloaks: a cloaked rook that castles shows too', () => {
    const state = drafted([makePiece('king', 'white', 'e1'), makePiece('rook', 'white', 'h1'), makePiece('bishop', 'white', 'c4'), makePiece('king', 'black', 'a8')], CLOAK, ['quirk:cloak_two']);
    state.flags.castlingRights = { ...state.flags.castlingRights, white: { kingSide: true, queenSide: false } };
    expect(getHiddenPieceIds(state, 'black').has('white-rook-h1')).toBe(true);
    const castled = chessEngine.applyMove(state, move('e1', 'g1', 'white', { isCastle: 'kingside' }));
    expect(castled.pieces.get('f1')?.type).toBe('rook');
    expect(getHiddenPieceIds(castled, 'black').has('white-rook-h1')).toBe(false);
  });

  it('Two Cloaks with Long Cloak: each lasts 7 rounds', () => {
    const state = drafted([...kings(), makePiece('bishop', 'white', 'c1'), makePiece('knight', 'white', 'b1')], CLOAK, ['quirk:cloak_two', 'trinket:long_cloak']);
    const memo = state.modifierState[CLOAK] as Record<string, { until: number }>;
    expect(Object.values(memo).map(c => c.until)).toEqual([state.turnNumber + 14, state.turnNumber + 14]);
  });
});

describe('Tailor\'s Choice (a start choice, made before the board is shown)', () => {
  const CLOAK = MODIFIER_IDS.invisibilityCloak;
  const TAILOR = 'quirk:cloak_tailors_choice';
  const army = () => [...kings(), makePiece('bishop', 'white', 'c1'), makePiece('knight', 'white', 'b1'), makePiece('rook', 'white', 'h1'), makePiece('queen', 'white', 'd1')];

  it('offers the base card\'s pieces (never the Queen or King) and cloaks the chosen one for 8 rounds', () => {
    const open = drafted(army(), CLOAK, [TAILOR]);
    const options = quirkChoiceOptions(open, 'white', TAILOR);
    expect(options.map(o => o.value).sort()).toEqual(['b1', 'c1', 'h1']);
    expect(quirkChoicesNeeded(open, 'white')).toEqual([TAILOR]);
    for (const square of ['b1', 'c1', 'h1']) {
      const state = drafted(army(), CLOAK, withQuirkChoice([TAILOR], TAILOR, square));
      expect(getCloakedPiece(state, 'white')).toBe(state.pieces.get(square as Square)!.id);
      expect((state.modifierState[CLOAK] as Record<string, { until: number }>).white.until).toBe(state.turnNumber + 16);
      expect(quirkChoicesNeeded(state, 'white')).toEqual([]);
      // The rest of the game's randomness never depends on the choice.
      expect(state.prngState).toBe(open.prngState);
    }
  });

  it('a value that names no option (the Queen, an empty square, junk) falls back to the seeded pick; the server refuses it', () => {
    const open = drafted(army(), CLOAK, [TAILOR]);
    for (const bad of ['d1', 'a1', 'e5', 'zz']) {
      const state = drafted(army(), CLOAK, withQuirkChoice([TAILOR], TAILOR, bad));
      expect(getCloakedPiece(state, 'white')).toBe(getCloakedPiece(open, 'white'));
      expect(quirkChoiceAllowed(open, 'white', TAILOR, bad)).toBe(false);
    }
    expect(quirkChoiceAllowed(open, 'white', TAILOR, 'b1')).toBe(true);
    expect(quirkChoiceAllowed(open, 'white', TAILOR, 7)).toBe(false);
    // The opponent has no choice to make.
    expect(quirkChoiceOptions(open, 'black', TAILOR)).toEqual([]);
  });

  it('the opponent is never sent the choice or the options while the game runs; they still see the Quirk', () => {
    const state = chessEngine.beginTurn(drafted(army(), CLOAK, withQuirkChoice([TAILOR], TAILOR, 'b1')));
    const theirs = redactForViewer(state, 'black');
    expect(theirs.relics?.white).toEqual([TAILOR]);
    expect(JSON.stringify(theirs.modifierState)).not.toContain('b1');
    expect(theirs.pieces.get('b1')).toBeUndefined();
    const mine = redactForViewer(state, 'white');
    expect(mine.relics?.white).toEqual(withQuirkChoice([TAILOR], TAILOR, 'b1'));
    expect(quirkChoiceOptions(mine, 'white', TAILOR)).toHaveLength(3);
  });

  it('works with the Long Cloak Trinket (one shared clamp) and with a choice already made being replaced', () => {
    const state = drafted(army(), CLOAK, [TAILOR, 'trinket:long_cloak', ...withQuirkChoice(withQuirkChoice([], TAILOR, 'b1'), TAILOR, 'c1')]);
    expect(getCloakedPiece(state, 'white')).toBe('white-bishop-c1');
    expect((state.modifierState[CLOAK] as Record<string, { until: number }>).white.until).toBe(state.turnNumber + 20);
  });

  it('a full start: the same seed and the choice rebuild the same game, and a replay keeps the choice', () => {
    const open = startReplayState('t', 1234, [CLOAK], [], { white: [TAILOR] });
    const pick = quirkChoiceOptions(open, 'white', TAILOR).slice(-1)[0];
    const relics = withQuirkChoice([TAILOR], TAILOR, pick.value);
    const chosen = startReplayState('t', 1234, [CLOAK], [], { white: relics });
    // Piece ids differ each time the start is built; squares do not.
    const squareOf = (state: GameState) => [...state.pieces.values()].find(p => p.id === getCloakedPiece(state, 'white'))?.square;
    expect(squareOf(chosen)).toBe(pick.value);
    expect([...open.pieces.values()].find(p => p.id === pick.pieceId)?.square).toBe(pick.value);
    expect([...chosen.pieces.keys()]).toEqual([...open.pieces.keys()]);
    const frames = replayFrames('t', 1234, { white: [CLOAK], black: [] }, [{ t: 'move', move: move('e2', 'e4', 'white') }], { white: relics });
    expect(squareOf(frames![frames!.length - 1])).toBe(pick.value);
  });

  it('2v1 ignores it (no Quirks in 2v1)', () => {
    const state = drafted(army(), CLOAK, [TAILOR]);
    expect(quirkChoiceOptions({ ...state, seats: {} as GameState['seats'] }, 'white', TAILOR)).toEqual([]);
  });
});

describe('Hatoful Gambit Quirks', () => {
  const HATOFUL = MODIFIER_IDS.hatofulGambit;

  function atPly(state: GameState, plies: number): GameState {
    state.moveHistory = Array.from({ length: plies }, () => ({ move: move('a2', 'a3', 'white'), pieceMoved: makePiece('pawn', 'white', 'a2'), notation: 'a3' }));
    return state;
  }

  it('with no Quirk, a hop move clears the plans of captured Pigeons and starts a waiting pace (Story bosses)', () => {
    const pieces = [...kings(), makePiece('pigeon', 'white', 'd4', 'pw')];
    const base = drafted(pieces, HATOFUL, []);
    const announced = hatofulGambitDef.onPostMove!(atPly(base, PIGEON_HOP_PLIES - 3), move('a1', 'a1', 'white'));
    expect(getPigeonHops(announced).size).toBe(1);
    // The Pigeon is captured, and a boss sets a new pace that waits for the hop.
    announced.pieces.delete('d4');
    announced.modifierState = { ...announced.modifierState, [HATOFUL]: { ...(announced.modifierState[HATOFUL] as object), nextEvery: 6 } };
    const hopped = hatofulGambitDef.onPostMove!(atPly(announced, PIGEON_HOP_PLIES - 1), move('a1', 'a1', 'white'));
    const memo = hopped.modifierState[HATOFUL] as { plans: Record<string, string>; every?: number; nextEvery?: number };
    expect(memo.plans).toEqual({});
    expect(memo.every).toBe(6);
    expect(memo.nextEvery).toBeUndefined();
  });

  it('Lone Bird: only the queen-side knight becomes a Pigeon, and it hops every 4 rounds', () => {
    const start = withRelics(chessEngine.getInitialState(), { white: ['quirk:hatoful_lone_bird'] });
    const state = chessEngine.activateDraftModifiers(start, [{ id: HATOFUL, sourceColor: 'white' }]);
    expect(state.pieces.get('b1')?.type).toBe('pigeon');
    expect(state.pieces.get('g1')?.type).toBe('knight');
    expect(hopEvery(state, 'white')).toBe(8);
  });

  it('Homing: hops every 4 rounds and never further from its own back rank; the other flock keeps its pace', () => {
    for (let seed = 1; seed <= 12; seed++) {
      const pieces = [...kings(), makePiece('pigeon', 'white', 'd4', 'pw'), makePiece('pigeon', 'black', 'd5', 'pb')];
      const base = drafted(pieces, HATOFUL, ['quirk:hatoful_homing'], 'white', [{ id: HATOFUL, sourceColor: 'black' }]);
      base.prngState = seed * 7919;
      expect(hopEvery(base, 'white')).toBe(8);
      expect(hopEvery(base, 'black')).toBe(PIGEON_HOP_PLIES);
      // Ply 6 announces White's hop (8 - 2); Black's flock announces on ply 8 (10 - 2).
      const announced = hatofulGambitDef.onPostMove!(atPly(base, 5), move('a1', 'a1', 'white'));
      const hops = getPigeonHops(announced);
      expect([...hops.values()]).toEqual(['white']);
      const target = [...hops.keys()][0];
      expect(Number(target[1])).toBeLessThanOrEqual(4);
    }
  });
});

describe('Ranked rules never read Quirks they were not given', () => {
  it('without relics every launch card plays its base rules', () => {
    const state = drafted([...kings(), makePiece('rook', 'white', 'd4'), makePiece('bishop', 'black', 'e4')], MODIFIER_IDS.yeet, []);
    const next = chessEngine.applyMove(state, move('d4', 'e4', 'white', { ability: MODIFIER_IDS.yeet }));
    expect(next.pieces.get('f4')).toMatchObject({ type: 'bishop' });
    expect(next.pieces.get('d4')!.abilityCooldowns?.[MODIFIER_IDS.yeet]).toBe(YEET_COOLDOWN);
  });
});
