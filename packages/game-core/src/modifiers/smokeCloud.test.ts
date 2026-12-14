import { describe, expect, it } from 'vitest';
import './index';
import { getVisibleSquares } from '../engine/visibility';
import { MODIFIER_IDS } from './ids';
import { getSmokeSquares, SMOKE_EVERY_PLIES, SMOKE_PLIES, smokeCloudDef } from './definitions/smoke-cloud';
import { makeEmptyState, makePiece, move } from './testHelpers';
import { redactForViewer } from '../net/redact';

const card = { id: MODIFIER_IDS.smokeCloud, name: 'What\'s In The Cloud, Bro', activeFor: 'both' as const, sourceColor: null };

function setup() {
  const state = makeEmptyState([
    makePiece('king', 'white', 'a1'),
    makePiece('king', 'black', 'a8'),
    makePiece('rook', 'white', 'h8'),
  ]);
  state.activeModifiers = [card];
  return state;
}

describe('What\'s In The Cloud, Bro', () => {
  it('puts a cloud over a capture that only the capturer sees through', () => {
    let state = setup();
    state = smokeCloudDef.onCapture!(state, move('h1', 'h8', 'white'), makePiece('knight', 'black', 'h8'));
    expect([...getSmokeSquares(state).keys()].sort()).toEqual(['g7', 'g8', 'h7', 'h8']);
    expect(getVisibleSquares(state, 'black')!.has('h8')).toBe(false);
    expect(getVisibleSquares(state, 'white')!.has('h8')).toBe(true);
    expect(state.eventHistory[state.eventHistory.length - 1]?.message).toBe('Smoke rolls over g7-h8. The white side sees through it.');
  });

  it('clears after 3 rounds', () => {
    let state = setup();
    state = smokeCloudDef.onCapture!(state, move('h1', 'h8', 'white'), makePiece('knight', 'black', 'h8'));
    state.moveHistory = new Array(SMOKE_PLIES).fill(undefined);
    expect(getSmokeSquares(state).size).toBe(4);
    state.moveHistory = new Array(SMOKE_PLIES + 1).fill(undefined);
    expect(getSmokeSquares(state).size).toBe(0);
    expect(getVisibleSquares(state, 'black')!.has('h8')).toBe(true);
  });

  it('drops a timed cloud every 10 rounds; the first is Black\'s', () => {
    const state = setup();
    state.moveHistory = new Array(SMOKE_EVERY_PLIES - 1).fill(undefined);
    state.turn = 'black';
    const after = smokeCloudDef.onPostMove!(state, move('a8', 'b8', 'black'));
    const smoke = getSmokeSquares(after);
    expect(smoke.size).toBe(4);
    expect([...smoke.values()].every(owner => owner === 'black')).toBe(true);
    const quiet = setup();
    expect(smokeCloudDef.onPostMove!(quiet, move('a8', 'b8', 'black'))).toBe(quiet);
  });

  /** The owner of the timed cloud that comes on the nth multiple of 20 plies. */
  function timedOwner(n: number, rules?: Record<string, number>) {
    const state = setup();
    if (rules) state.rules = rules;
    state.moveHistory = new Array(n * SMOKE_EVERY_PLIES - 1).fill(undefined);
    state.turn = 'black';
    const owners = [...getSmokeSquares(smokeCloudDef.onPostMove!(state, move('a8', 'b8', 'black'))).values()];
    expect(owners).toHaveLength(4);
    return owners[0];
  }

  it('timed clouds take turns, Black first (rules version 2)', () => {
    expect([1, 2, 3, 4].map(n => timedOwner(n))).toEqual(['black', 'white', 'black', 'white']);
  });

  it('every timed cloud was Black\'s under rules version 1', () => {
    expect([1, 2, 3, 4].map(n => timedOwner(n, { [card.id]: 1 }))).toEqual(['black', 'black', 'black', 'black']);
  });

  it('under rules version 1 the cloud went to the side that had just moved, even White (a pass or an extra turn)', () => {
    const state = setup();
    state.rules = { [card.id]: 1 };
    state.moveHistory = new Array(SMOKE_EVERY_PLIES - 1).fill(undefined);
    state.turn = 'white';
    const owners = [...getSmokeSquares(smokeCloudDef.onPostMove!(state, move('a1', 'b1', 'white'))).values()];
    expect(owners[0]).toBe('white');
  });

  it('a White timed cloud hides White pieces from Black, online too', () => {
    const state = setup();
    state.moveHistory = Array.from({ length: 2 * SMOKE_EVERY_PLIES - 1 }, () => ({
      move: move('a1', 'a1', 'white'),
      pieceMoved: makePiece('king', 'white', 'a1'),
      notation: 'Ka1',
    }));
    state.turn = 'black';
    const after = smokeCloudDef.onPostMove!(state, move('a8', 'b8', 'black'));
    const squares = [...getSmokeSquares(after).keys()];
    expect([...getSmokeSquares(after).values()]).toEqual(['white', 'white', 'white', 'white']);
    after.pieces.set(squares[0], makePiece('knight', 'white', squares[0]));
    for (const sq of squares) {
      expect(getVisibleSquares(after, 'black')!.has(sq)).toBe(false);
      expect(getVisibleSquares(after, 'white')!.has(sq)).toBe(true);
    }
    expect(redactForViewer(after, 'black').pieces.has(squares[0])).toBe(false);
    expect(redactForViewer(after, 'white').pieces.has(squares[0])).toBe(true);
  });
});
