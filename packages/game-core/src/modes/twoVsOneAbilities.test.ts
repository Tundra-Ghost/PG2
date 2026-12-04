import { describe, expect, it } from 'vitest';
// Registers every modifier definition.
import '../index';
import { withTwoVsOneSeats } from '../engine/seats';
import { activateDraftModifiers } from '../engine/gameLoop';
import { getAbilityOptions } from '../engine/abilities';
import { MODIFIER_IDS } from '../modifiers/ids';
import { makeEmptyState, makePiece } from '../modifiers/testHelpers';
import { getYeetShoves } from '../modifiers/definitions/yeet';
import { getPulls } from '../modifiers/definitions/get-over-here';
import { getLawnPushes } from '../modifiers/definitions/get-off-my-lawn';
import { getRunTargets } from '../modifiers/definitions/run-forrest-run';
import { getSwapTargets } from '../modifiers/definitions/freaky-friday';
import { getBribes } from '../modifiers/definitions/everyone-has-a-price';
import { getLeapTargets } from '../modifiers/definitions/leap-of-faith';
import { getDashTarget } from '../modifiers/definitions/gotta-go-fast';
import { chessEngine } from '../engine/ChessEngine';
import type { GameState, Piece, Seat, Square } from '../engine/types';

const S = MODIFIER_IDS;
const KINGS = () => [
  makePiece('king', 'white', 'a1'), makePiece('king', 'white', 'c1'),
  makePiece('king', 'white', 'h1'), makePiece('king', 'white', 'j1'),
  makePiece('king', 'black', 'a8'),
];

/** A 12x8 2v1 position with `id` drafted by `seat`, that seat to move. */
function withCard(extra: Piece[], id: string, seat: Seat = 'B'): GameState {
  const state = makeEmptyState([...KINGS(), ...extra]);
  state.board = { files: 12, ranks: 8 };
  const seated = activateDraftModifiers(withTwoVsOneSeats(state), [{ id, sourceColor: seat === 'bot' ? 'black' : 'white', sourceSeat: seat }]);
  const index = seat === 'A' ? 0 : seat === 'B' ? 2 : 1;
  return { ...seated, seats: { ...seated.seats!, index }, turn: seat === 'bot' ? 'black' : 'white' };
}
const at = (state: GameState, sq: Square) => state.pieces.get(sq)!;

describe('2v1 ability batch: the push and pull cards reach files i to l', () => {
  it('YEET: B\'s rook on j4 shoves a bot piece from k4 to l4', () => {
    const state = withCard([makePiece('rook', 'white', 'j4'), makePiece('knight', 'black', 'k4')], S.yeet);
    expect(getYeetShoves(state, at(state, 'j4'))).toContainEqual({ from: 'k4', to: 'l4' });
  });

  it('GET OVER HERE!: B\'s queen on i4 pulls a bot piece from l4 to j4', () => {
    const state = withCard([makePiece('queen', 'white', 'i4'), makePiece('knight', 'black', 'l4')], S.getOverHere);
    expect(getPulls(state, at(state, 'i4'))).toContainEqual({ from: 'l4', to: 'j4' });
  });

  it('Get Off My Lawn: B\'s king on k3 sends a bot pawn on l4 back to l5', () => {
    const state = withCard([makePiece('king', 'white', 'k3'), makePiece('pawn', 'black', 'l4')], S.getOffMyLawn);
    expect(getLawnPushes(state, at(state, 'k3'))).toContainEqual({ from: 'l4', to: 'l5' });
  });

  it('Run, Forrest, Run: B\'s king on j1 may run to l1', () => {
    const state = withCard([], S.runForrestRun);
    expect(getRunTargets(state, at(state, 'j1'))).toContain('l1');
  });

  it('Everyone Has A Price: B\'s queen on k4 may bribe a bot pawn on l5', () => {
    const state = withCard([makePiece('queen', 'white', 'k4'), makePiece('pawn', 'black', 'l5')], S.everyoneHasAPrice);
    expect(getBribes(state, at(state, 'k4'))).toContain('l5');
  });

  it('Leap Of Faith: B\'s bishop on i2 jumps j3 and lands on k4', () => {
    const state = withCard([makePiece('bishop', 'white', 'i2'), makePiece('pawn', 'white', 'j3')], S.leapOfFaith);
    expect(getLeapTargets(state, at(state, 'i2'))).toContain('k4');
  });

  it('Gotta Go Fast: B\'s pawn on k3 dashes to k5', () => {
    const state = withCard([makePiece('pawn', 'white', 'k3')], S.gottaGoFast);
    expect(getDashTarget(state, at(state, 'k3'))).toBe('k5');
  });
});

describe('2v1 ability batch: a friend\'s card never moves the partner\'s pieces', () => {
  it('Freaky Friday: B\'s piece swaps with B\'s neighbour on l1, never with A\'s piece on f2', () => {
    const state = withCard([
      { ...makePiece('knight', 'white', 'g2'), seat: 'B' }, { ...makePiece('rook', 'white', 'f2'), seat: 'A' },
      { ...makePiece('knight', 'white', 'k1'), seat: 'B' }, { ...makePiece('rook', 'white', 'l1'), seat: 'B' },
    ], S.freakyFriday);
    expect(getSwapTargets(state, at(state, 'g2'))).not.toContain('f2');
    expect(getSwapTargets(state, at(state, 'k1'))).toContain('l1');
  });

  it('Hold My Bread: B\'s pawn on g2 shields B\'s piece on h2, never A\'s piece on f2', () => {
    const state = withCard([
      { ...makePiece('pawn', 'white', 'g2'), seat: 'B' }, { ...makePiece('knight', 'white', 'h2'), seat: 'B' },
      { ...makePiece('knight', 'white', 'f2'), seat: 'A' },
    ], S.holdMyBread);
    const targets = getAbilityOptions(state, 'g2').find(o => o.modifierId === S.holdMyBread)!.targets;
    expect(targets).toContain('h2');
    expect(targets).not.toContain('f2');
  });

  it('Everyone Has A Price: the Zerg Rush rank rule follows the bribing friend, not the partner', () => {
    // A has Zerg Rush; B bribes. Without the briber's own Zerg Rush, rank 6 is still bribable for B.
    const pieces = [makePiece('queen', 'white', 'k5'), makePiece('pawn', 'black', 'l6')];
    let state = withCard(pieces, S.everyoneHasAPrice);
    state = activateDraftModifiers(state, [{ id: S.zergRush, sourceColor: 'white', sourceSeat: 'A' }]);
    expect(getBribes(state, at(state, 'k5'))).toContain('l6');
  });
});

describe('2v1 ability batch: Forgive Me, For I Have Moved', () => {
  const confessionUntil = (state: GameState) => (state.modifierState[S.forgiveMe] as { until: number }).until;

  it('a friend\'s confession on a bot piece covers the bot\'s next two moves (3 plies, as in 1v1)', () => {
    const state = withCard([makePiece('bishop', 'white', 'i3'), makePiece('knight', 'black', 'k5')], S.forgiveMe);
    const next = chessEngine.applyMove(state, { from: 'i3', to: 'k5', playerColor: 'white', ability: S.forgiveMe });
    expect(confessionUntil(next)).toBe(1 + 3);
  });

  it('the bot\'s confession on a friend\'s piece covers that friend\'s next two moves (7 plies)', () => {
    const state = withCard([makePiece('bishop', 'black', 'h6'), makePiece('knight', 'white', 'f4')], S.forgiveMe, 'bot');
    const next = chessEngine.applyMove(state, { from: 'h6', to: 'f4', playerColor: 'black', ability: S.forgiveMe });
    expect(confessionUntil(next)).toBe(1 + 7);
  });
});
