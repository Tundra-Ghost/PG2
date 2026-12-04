import { describe, expect, it } from 'vitest';
// Registers every modifier definition.
import '../index';
import { getVisibleSquares } from '../engine/visibility';
import { redactForViewer } from '../net/redact';
import { MODIFIER_IDS } from '../modifiers/ids';
import { darkView } from '../modifiers/definitions/dark-and-scared';
import { getNightPhase } from '../modifiers/definitions/night-shift';
import type { GameState } from '../engine/types';
import { startTwoVsOneGame } from './twoVsOneSetup';

const S = MODIFIER_IDS;
const start = (A: string[], B: string[] = []) => startTwoVsOneGame({ picks: { A, B, bot: [] } }, 7);

describe('2v1 fog batch: It\'s Dark And I\'m Scared', () => {
  it('lights files i to l: Friend B sees around their own pieces', () => {
    const state = start([S.darkAndScared]);
    const seen = getVisibleSquares(state, 'white')!;
    for (const sq of ['l1', 'l4', 'i3', 'k4'] as const) expect(seen.has(sq)).toBe(true);
    expect(seen.has('l5')).toBe(false);
  });

  it('the bot sees around its own army on files i to l too, and redaction keeps B\'s pieces out of its view only where dark', () => {
    const state = start([S.darkAndScared]);
    const seen = getVisibleSquares(state, 'black')!;
    expect(seen.has('l5')).toBe(true);
    expect(seen.has('l3')).toBe(false);
    const view = redactForViewer(state, 'black');
    expect(view.pieces.has('l1')).toBe(false);
  });

  it('Cat Mode: A\'s copy lights one square further around A\'s pieces only', () => {
    const plain = new Set(darkView(start([S.darkAndScared]), 'white'));
    const cat = new Set(darkView(start([S.darkAndScared, S.catMode]), 'white'));
    // A's pawns on a2 to f2 now light rank 5; B's pawns on g2 to l2 do not.
    expect(plain.has('c5')).toBe(false);
    expect(cat.has('c5')).toBe(true);
    expect(cat.has('k5')).toBe(false);
  });

  it('Cat Mode: pauses while its friend is out', () => {
    const state = start([S.darkAndScared, S.catMode]);
    const out: GameState = { ...state, seats: { ...state.seats!, out: ['A'], index: 2 } };
    expect(new Set(darkView(out, 'white')).has('c5')).toBe(false);
  });
});

describe('2v1 fog batch: Night Shift', () => {
  it('counts cycles: day through cycle 8, night in cycle 9', () => {
    const state = start([S.nightShift]);
    const at = (cycle: number): GameState => ({ ...state, seats: { ...state.seats!, cycle }, flags: { ...state.flags, fullMoveNumber: 2 * cycle - 1 } });
    expect(getNightPhase(at(7))).toBeNull();
    expect(getNightPhase(at(8))).toBe('warning');
    expect(getNightPhase(at(9))).toBe('active');
  });
});
