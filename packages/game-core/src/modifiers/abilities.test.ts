import { describe, expect, it } from 'vitest';
import { chessEngine } from '../engine/ChessEngine';
import { getAbilityOptions } from '../engine/abilities';
import { getChickBotMove } from '../engine/bot';
import type { GameState, Piece, Square } from '../engine/types';
import './index';
import { MODIFIER_IDS } from './ids';
import { getTells } from './definitions/tells';
import { makeEmptyState, makePiece, move } from './testHelpers';

/** Chick at full strength: these tests check what it sees, not its random slips. */
const BEST = { blunderRate: 0 };

const OOPS = MODIFIER_IDS.didIDoThat;
const SWIPE = MODIFIER_IDS.retaliatorySwipe;
const CANNON = MODIFIER_IDS.forTheEmperor;

function withCard(pieces: Piece[], id: string, owner: 'white' | 'black' = 'white'): GameState {
  return chessEngine.activateDraftModifiers(
    makeEmptyState([makePiece('king', 'white', 'e1'), makePiece('king', 'black', 'e8'), ...pieces]),
    [{ id, sourceColor: owner }],
  );
}

describe('active abilities', () => {
  it('lists ability targets for the selected piece', () => {
    const state = withCard([makePiece('knight', 'white', 'b1'), makePiece('pawn', 'black', 'b5')], OOPS);
    const [option] = getAbilityOptions(state, 'b1');
    expect(option).toMatchObject({ modifierId: OOPS, cooldownLeft: 0 });
    expect(option.targets).toEqual(expect.arrayContaining(['b2', 'b4', 'a1', 'd1']));
    // The rook move stops in front of the pawn and cannot take it (rules version 2).
    expect(option.targets).not.toContain('b5');
    expect(option.targets).not.toContain('b6');
  });

  it('is only offered to the owner', () => {
    const state = withCard([makePiece('knight', 'black', 'b8')], OOPS, 'white');
    state.turn = 'black';
    expect(getAbilityOptions(state, 'b8')).toEqual([]);
    expect(chessEngine.validateMove(state, move('b8', 'b5', 'black', { ability: OOPS })).valid).toBe(false);
  });

  it('plays the move, costs the turn, and cools down for 6 own turns', () => {
    let state = withCard(
      [makePiece('knight', 'white', 'b1'), makePiece('pawn', 'black', 'b5'), makePiece('rook', 'black', 'h8')],
      OOPS,
    );
    state = chessEngine.applyMove(state, move('b1', 'b4', 'white', { ability: OOPS }));
    expect(state.pieces.get('b4')).toMatchObject({ type: 'knight', color: 'white' });
    expect(state.turn).toBe('black');
    expect(state.moveHistory[0].notation).toBe('Nb1-b4');

    for (let turn = 1; turn <= 6; turn++) {
      // The black rook walks down the h-file so no position repeats.
      state = chessEngine.applyMove(state, move(`h${9 - turn}` as Square, `h${8 - turn}` as Square, 'black'));
      expect(getAbilityOptions(state, 'b4')[0].cooldownLeft).toBeGreaterThan(0);
      state = chessEngine.applyMove(state, move(turn % 2 ? 'e1' : 'd1', turn % 2 ? 'd1' : 'e1', 'white'));
    }
    state = chessEngine.applyMove(state, move('h2', 'g2', 'black'));
    expect(getAbilityOptions(state, 'b4')[0].cooldownLeft).toBe(0);
  });

  it('refuses an ability that leaves the king in check', () => {
    const state = withCard([makePiece('knight', 'white', 'e2'), makePiece('rook', 'black', 'e7')], OOPS);
    expect(chessEngine.validateMove(state, move('e2', 'a2', 'white', { ability: OOPS }))).toEqual({
      valid: false,
      reason: 'leaves king in check',
    });
    // Staying on the e-file still blocks the rook.
    expect(chessEngine.validateMove(state, move('e2', 'e5', 'white', { ability: OOPS })).valid).toBe(true);
  });

  it('is blocked by Gerald like any other move', () => {
    const state = withCard([makePiece('knight', 'white', 'b1')], OOPS);
    state.pieces.set('b1', { ...state.pieces.get('b1')!, cooldowns: { [MODIFIER_IDS.gerald]: 2 } });
    state.activeModifiers.push({ id: MODIFIER_IDS.gerald, name: 'Distracted Piece', activeFor: 'both', sourceColor: 'white' });
    expect(chessEngine.validateMove(state, move('b1', 'b4', 'white', { ability: OOPS })).valid).toBe(false);
  });

  it('knight rook-moves cannot start in the Swamp', () => {
    let state = withCard([makePiece('knight', 'white', 'd4')], OOPS);
    state = chessEngine.activateDraftModifiers(state, [{ id: MODIFIER_IDS.thisIsMySwamp, sourceColor: null }]);
    expect(chessEngine.validateMove(state, move('d4', 'a4', 'white', { ability: OOPS })).valid).toBe(false);
    expect(chessEngine.validateMove(state, move('d4', 'c4', 'white', { ability: OOPS })).valid).toBe(true);
  });
});

describe('MOD-C003 Did I Do That?', () => {
  it('the knight never moves like a rook onto the enemy King', () => {
    const state = chessEngine.activateDraftModifiers(
      makeEmptyState([makePiece('king', 'white', 'h1'), makePiece('king', 'black', 'b5'), makePiece('knight', 'white', 'b1')]),
      [{ id: OOPS, sourceColor: 'white' }],
    );
    const targets = getAbilityOptions(state, 'b1')[0]?.targets ?? [];
    expect(targets).toContain('b4');
    expect(targets).not.toContain('b5');
    expect(chessEngine.validateMove(state, move('b1', 'b5', 'white', { ability: OOPS })).valid).toBe(false);
  });

  it('the rook move cannot capture: only empty squares, and a capture is refused', () => {
    const state = withCard([makePiece('knight', 'white', 'd4'), makePiece('queen', 'black', 'd7'), makePiece('rook', 'white', 'g4')], OOPS);
    const targets = getAbilityOptions(state, 'd4')[0].targets;
    expect(targets.sort()).toEqual(['a4', 'b4', 'c4', 'd1', 'd2', 'd3', 'd5', 'd6', 'e4', 'f4'].sort());
    expect(chessEngine.validateMove(state, move('d4', 'd7', 'white', { ability: OOPS })).valid).toBe(false);
    // The queen is still there after the knight slides next to it.
    const next = chessEngine.applyMove(state, move('d4', 'd6', 'white', { ability: OOPS }));
    expect(next.pieces.get('d6')).toMatchObject({ type: 'knight', color: 'white' });
    expect(next.pieces.get('d7')).toMatchObject({ type: 'queen', color: 'black' });
    expect(next.moveHistory[0].pieceCaptured).toBeUndefined();
  });

  it('old games (rules version 1) still let the rook move capture', () => {
    const state = withCard([makePiece('knight', 'white', 'd4'), makePiece('queen', 'black', 'd7')], OOPS);
    state.rules = { [OOPS]: 1 };
    expect(getAbilityOptions(state, 'd4')[0].targets).toContain('d7');
    const next = chessEngine.applyMove(state, move('d4', 'd7', 'white', { ability: OOPS }));
    expect(next.pieces.get('d7')).toMatchObject({ type: 'knight', color: 'white' });
    // Even on version 1, never the King.
    expect(chessEngine.validateMove(state, move('d4', 'd8', 'white', { ability: OOPS })).valid).toBe(false);
  });

  it('interaction: Hatoful Gambit. A Pigeon slides like a rook but cannot take either', () => {
    const state = chessEngine.activateDraftModifiers(
      makeEmptyState([makePiece('king', 'white', 'h1'), makePiece('king', 'black', 'h8'), makePiece('pigeon', 'white', 'b1'), makePiece('bishop', 'black', 'b6')]),
      [{ id: OOPS, sourceColor: 'white' }],
    );
    const targets = getAbilityOptions(state, 'b1').find(o => o.modifierId === OOPS)!.targets;
    expect(targets).toContain('b5');
    expect(targets).not.toContain('b6');
  });
});

describe('MOD-C004 Retaliatory Swipe', () => {
  it('never swipes onto the enemy King', () => {
    const state = chessEngine.activateDraftModifiers(
      makeEmptyState([makePiece('king', 'white', 'h1'), makePiece('king', 'black', 'c3'), makePiece('pawn', 'white', 'd4')]),
      [{ id: SWIPE, sourceColor: 'white' }],
    );
    expect(getAbilityOptions(state, 'd4')[0]?.targets ?? []).not.toContain('c3');
    expect(chessEngine.validateMove(state, move('d4', 'c3', 'white', { ability: SWIPE })).valid).toBe(false);
  });

  it('Tells: a swipe whose only target is the King does not glow ready', () => {
    const pieces = [makePiece('king', 'white', 'h1'), makePiece('king', 'black', 'c3'), makePiece('pawn', 'white', 'd4')];
    const tellsFor = (extra: typeof pieces) => getTells(chessEngine.activateDraftModifiers(
      makeEmptyState([...pieces, ...extra]),
      [{ id: SWIPE, sourceColor: 'white' }, { id: MODIFIER_IDS.tells, sourceColor: 'black' }],
    ), 'black');
    expect(tellsFor([]).has('d4')).toBe(false);
    expect(tellsFor([makePiece('knight', 'black', 'e3')]).get('d4')).toBe(0);
  });

  it('captures diagonally backwards only onto enemy pieces', () => {
    const state = withCard(
      [makePiece('pawn', 'white', 'd4'), makePiece('bishop', 'black', 'c3'), makePiece('pawn', 'white', 'e3')],
      SWIPE,
    );
    expect(getAbilityOptions(state, 'd4')[0].targets).toEqual(['c3']);
    const next = chessEngine.applyMove(state, move('d4', 'c3', 'white', { ability: SWIPE }));
    expect(next.pieces.get('c3')).toMatchObject({ type: 'pawn', color: 'white' });
  });

  it('a pacifist pawn will not swipe', () => {
    const state = withCard([makePiece('pawn', 'white', 'd4'), makePiece('bishop', 'black', 'c3')], SWIPE);
    state.pieces.set('d4', { ...state.pieces.get('d4')!, isPacifist: true });
    state.activeModifiers.push({ id: MODIFIER_IDS.conscientiousObjector, name: 'Conscientious Objector', activeFor: 'both', sourceColor: 'white' });
    expect(getAbilityOptions(state, 'd4')[0].targets).toEqual([]);
  });
});

describe('MOD-C006 FOR THE EMPEROR', () => {
  it('hits the first piece in each line, either colour, never a king', () => {
    const state = withCard(
      [makePiece('rook', 'white', 'a4'), makePiece('pawn', 'white', 'a6'), makePiece('knight', 'black', 'f4'), makePiece('pawn', 'black', 'g4')],
      CANNON,
    );
    state.pieces.set('a2', makePiece('king', 'black', 'a2'));
    state.pieces.delete('e8');
    expect(getAbilityOptions(state, 'a4')[0].targets.sort()).toEqual(['a6', 'f4']);
  });

  it('destroys the target and the rook stays put', () => {
    const state = withCard([makePiece('rook', 'white', 'a4'), makePiece('queen', 'black', 'f4')], CANNON);
    const next = chessEngine.applyMove(state, move('a4', 'f4', 'white', { ability: CANNON }));
    expect(next.pieces.get('a4')?.type).toBe('rook');
    expect(next.pieces.has('f4')).toBe(false);
    expect(next.moveHistory[0].notation).toBe('Ra4*f4');
    expect(next.moveHistory[0].pieceCaptured?.type).toBe('queen');
    expect(next.eventHistory[next.eventHistory.length - 1]?.modifierId).toBe(CANNON);
  });

  it('the bot fires when it wins material', () => {
    // The black rook is pinned on rank 4, so only the cannon can reach the queen.
    const state = chessEngine.activateDraftModifiers(
      makeEmptyState([
        makePiece('king', 'white', 'a1'),
        makePiece('rook', 'white', 'a4'),
        makePiece('queen', 'white', 'e1'),
        makePiece('rook', 'black', 'e4'),
        makePiece('king', 'black', 'h4'),
      ]),
      [{ id: CANNON, sourceColor: 'black' }],
    );
    state.turn = 'black';
    expect(getChickBotMove(state, 'black', undefined, BEST)).toMatchObject({ from: 'e4', to: 'e1', ability: CANNON });
  });
});

describe('This Is My Swamp rules version 2: in-place abilities work at range', () => {
  function swampCannon(rules?: Record<string, number>): GameState {
    const state = chessEngine.activateDraftModifiers(
      makeEmptyState([makePiece('king', 'white', 'a1'), makePiece('king', 'black', 'h8'), makePiece('rook', 'white', 'd4'), makePiece('pawn', 'black', 'd7')]),
      [{ id: CANNON, sourceColor: 'white' }, { id: MODIFIER_IDS.thisIsMySwamp, sourceColor: 'black' }],
    );
    if (rules) state.rules = rules;
    return state;
  }

  it('a rook in the Swamp may fire FOR THE EMPEROR past 1 square', () => {
    const shot = move('d4', 'd7', 'white', { ability: CANNON });
    expect(chessEngine.validateMove(swampCannon(), shot).valid).toBe(true);
    // Rules version 1 (older replays): the 1-square rule still counts the target distance.
    expect(chessEngine.validateMove(swampCannon({ [MODIFIER_IDS.thisIsMySwamp]: 1 }), shot).valid).toBe(false);
  });
});
