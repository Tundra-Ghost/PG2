import { describe, expect, it } from 'vitest';
import '../modifiers/index';
import { modifierRegistry } from '../modifiers/registry';
import { ALL_MODIFIERS } from '../modifiers/data';
import { MODIFIER_IDS } from '../modifiers/ids';
import { makeEmptyState, makePiece, move } from '../modifiers/testHelpers';
import { getBarriers } from '../engine/barriers';
import type { GameState } from '../engine/types';
import { FULL_FLOCK_ID, fullFlockDef, getFullFlockState } from './fullFlock';
import { isCurse, madness } from './run';
import { newSession, stepRun, type RunRecord } from './session';
import { storyMatchSetup } from './verify';

const built = new Set(modifierRegistry.getAll().map(def => def.id));
const ctx = { implemented: built };
const record: RunRecord = { version: 2, id: 'ff', tower: 5, seed: 9, teachingMap: false, bonuses: {}, implemented: [...built], actions: [] };
const cursed = ALL_MODIFIERS.filter(c => isCurse(c.id) && built.has(c.id)).sort((a, b) => b.curseLevel - a.curseLevel).map(c => c.id);
const fullLoadout = () => {
  const out: string[] = [];
  for (const id of cursed) if (madness(out) < 100) out.push(id);
  return out;
};

function at(round: number, state: GameState): GameState {
  return { ...state, flags: { ...state.flags, fullMoveNumber: round }, turnNumber: round * 2 - 1, turn: 'white' };
}

function board(): GameState {
  const state = makeEmptyState([makePiece('king', 'white', 'e1'), makePiece('king', 'black', 'e8'), makePiece('knight', 'white', 'b1'), makePiece('pawn', 'white', 'h2')]);
  state.activeModifiers = [{ id: FULL_FLOCK_ID, name: 'Full Flock', activeFor: 'both', sourceColor: 'white' }];
  return state;
}

describe('Full Flock', () => {
  it('announces on round 8, lands for 1 round on round 9, and a pigeon holds one non-King piece for Viktor\'s next move', () => {
    let state = fullFlockDef.onTurnStart!(at(8, board()));
    const s = getFullFlockState(state)!;
    expect(s.preview).toHaveLength(4);
    for (const sq of s.preview) expect(['3', '4', '5', '6']).toContain(sq[1]);
    const held = [...state.pieces.values()].find(p => p.id === s.heldId)!;
    expect(held.type).not.toBe('king');
    state = fullFlockDef.onTurnStart!(at(9, state));
    expect(getBarriers(state, 'flock').map(b => b.square).sort()).toEqual([...s.preview].sort());
    expect(fullFlockDef.onPreMoveValidate!(state, move(held.square, held.type === 'knight' ? 'c3' : 'h3', 'white')).blocked).toBe(true);
    const after = fullFlockDef.onPostMove!(state, move('e1', 'd1', 'white'));
    expect(getFullFlockState(after)!.holding).toBe(false);
    // A round later the flock has flown off.
    const later = fullFlockDef.onTurnStart!(at(10, after));
    expect(getBarriers(later, 'flock')).toHaveLength(0);
  });

  it('never holds Viktor\'s only mover', () => {
    const state = makeEmptyState([makePiece('king', 'white', 'e1'), makePiece('king', 'black', 'e8'), makePiece('pawn', 'white', 'h2')]);
    state.activeModifiers = [{ id: FULL_FLOCK_ID, name: 'Full Flock', activeFor: 'both', sourceColor: 'white' }];
    expect(getFullFlockState(fullFlockDef.onTurnStart!(at(8, state)))!.heldId).toBeNull();
  });

  it('Story matches add it at Madness 100, never in a boss fight; a win with it pays 10 more Feathers', () => {
    let s = newSession(record, ctx);
    const loadout = fullLoadout();
    expect(madness(loadout)).toBe(100);
    const node = s.map.floors[1].find(n => n.type === 'match')!;
    s = { ...s, run: { ...s.run, floor: 2, loadout: [...loadout, MODIFIER_IDS.holdMyBread] }, pending: { t: 'match', node, seed: 4 } };
    expect(storyMatchSetup(s, record)!.viktorExtra).toEqual([FULL_FLOCK_ID]);
    const won = stepRun(s, { t: 'match', result: 'win' }, ctx).session;
    expect(won.run.feathers).toBe(s.run.feathers + 20 + 10 + (node.masked ? 15 : 0) + (node.overgrown ? 10 : 0));
    const boss = { ...s, pending: { t: 'match' as const, node: s.map.floors[14][0], seed: 4 } };
    expect(storyMatchSetup(boss, record)!.viktorExtra).toEqual([]);
    const calm = { ...s, run: { ...s.run, loadout: [MODIFIER_IDS.holdMyBread] } };
    expect(storyMatchSetup(calm, record)!.viktorExtra).toEqual([]);
  });

  it('Towers 1 to 4 never get it, so their saved runs replay as played', () => {
    const t4: RunRecord = { ...record, tower: 4 };
    let s = newSession(t4, ctx);
    const node = s.map.floors[1].find(n => n.type === 'match')!;
    s = { ...s, run: { ...s.run, floor: 2, loadout: [...fullLoadout(), MODIFIER_IDS.holdMyBread] }, pending: { t: 'match', node, seed: 4 } };
    expect(storyMatchSetup(s, t4)!.viktorExtra).toEqual([]);
    const won = stepRun(s, { t: 'match', result: 'win' }, ctx).session;
    expect(won.run.feathers).toBe(s.run.feathers + 20 + (node.masked ? 15 : 0) + (node.overgrown ? 10 : 0));
  });
});
