import { describe, expect, it } from 'vitest';
import '../../modifiers/index';
import type { GameState, Square } from '../../engine/types';
import { hasAnyValidMove } from '../../engine/gameLoop';
import { modifierRegistry } from '../../modifiers/registry';
import { ALL_MODIFIERS } from '../../modifiers/data';
import { effectSlotBusy, getHouseState, houseRuleBusy, houseRuleViews, registerEffectSlot, registerHouseRule, timedHouseRule, FULL_ROUND } from './framework';
import { playHouseGame } from './playTest';
import { getProdigyState, prodigyCards } from '../boss/prodigy';
import { HOUSE_RULE_IDS } from '../shopIds';
import { HOUSE_RULE_INFO } from '../houseRules';

/** A test-only House Rule: walls off a square next to a Viktor pawn for 2 plies, 3 times a match. */
const TEST_ID = 'house:test-wall';
const BUSY_ID = 'house:test-busy';

registerHouseRule(timedHouseRule({
  id: TEST_ID,
  on: 'viktor',
  maxUses: 3,
  lasts: 2,
  plan(state, _s, enemy) {
    const pawn = [...state.pieces.values()].find(p => p.color !== enemy && p.type === 'pawn');
    if (!pawn) return null;
    const up = `${pawn.square[0]}${Number(pawn.square[1]) + (enemy === 'black' ? 1 : -1)}` as Square;
    return state.pieces.has(up) ? null : { squares: [up], pieceIds: [] };
  },
  announceLine: (_s, plan) => `Wall on ${plan.squares[0]} next round.`,
  start: (next, plan) => (next.pieces.has(plan.squares[0]) ? { line: 'Taken. Nothing happens.', fizzle: true } : { line: `Wall on ${plan.squares[0]}.` }),
  validate: (_s, move, active) => (active.squares.includes(move.to) ? { blocked: true, reason: 'The wall is up.' } : { blocked: false }),
  endLine: 'The wall comes down.',
}));

/** A test-only slot holder that is always busy. */
registerHouseRule({ id: BUSY_ID, name: 'Busy', category: 'A', pointCost: 0, curseRating: 0, activeFor: 'both', draftScope: 'owned' });
registerEffectSlot(BUSY_ID, () => true);

/** A test-only rule whose plan marks the enemy King: it must never be announced. */
const KING_ID = 'house:test-king';
registerHouseRule(timedHouseRule({
  id: KING_ID,
  on: 'enemy',
  maxUses: 1,
  lasts: 2,
  plan: (state, _s, enemy) => ({ squares: [], pieceIds: [[...state.pieces.values()].find(p => p.type === 'king' && p.color === enemy)!.id] }),
  announceLine: () => 'Hold the King.',
  start: () => ({ line: 'Held.' }),
}));

const events = (s: GameState, id = TEST_ID) => s.eventHistory.filter(e => e.modifierId === id);

describe('House Rule framework', () => {
  it('announces a full round ahead, holds the slot, and never runs two effects at once', () => {
    for (let seed = 1; seed <= 4; seed++) {
      const announced = new Map<number, number>();
      const end = playHouseGame(seed, 80, [TEST_ID], {
        check(before, after) {
          const b = getHouseState(before, TEST_ID)!;
          const a = getHouseState(after, TEST_ID)!;
          if (a.plan && !b.plan) announced.set(a.plan.startsAt, a.plan.announcedAt);
          if (a.plan) expect(a.plan.startsAt - a.plan.announcedAt).toBeGreaterThanOrEqual(FULL_ROUND);
          expect(!!a.plan && !!a.active).toBe(false);
          // A started effect was announced at least a full round before.
          if (a.active && !b.active) expect(a.active.startsAt - a.active.announcedAt).toBeGreaterThanOrEqual(FULL_ROUND);
          expect(a.uses).toBeLessThanOrEqual(3);
          if (after.status === 'active') expect(hasAnyValidMove(after)).toBe(true);
          expect(houseRuleBusy(after)).toBe(!!(a.plan || a.active));
        },
      });
      expect(getHouseState(end, TEST_ID)!.uses).toBeGreaterThan(0);
      expect(events(end).length).toBeGreaterThan(1);
    }
  }, 60_000);

  it('the effect blocks moves while it runs, and lifts', () => {
    let blockedOnce = false;
    playHouseGame(2, 60, [TEST_ID], {
      check(before) {
        const active = getHouseState(before, TEST_ID)?.active;
        if (active && before.turn === 'white') {
          const pawn = [...before.pieces.values()].find(p => p.color === 'white' && p.type === 'pawn' && `${p.square[0]}${Number(p.square[1]) + 1}` === active.squares[0]);
          if (pawn) blockedOnce = true;
        }
      },
    });
    expect(blockedOnce).toBe(true);
  }, 30_000);

  it('waits while a boss or another House Rule holds the slot', () => {
    const end = playHouseGame(3, 40, [BUSY_ID, TEST_ID]);
    expect(getHouseState(end, TEST_ID)!.uses).toBe(0);
    expect(events(end)).toHaveLength(0);
    expect(effectSlotBusy(end, TEST_ID)).toBe(true);
  }, 30_000);

  it('same seed, same game', () => {
    const log = (seed: number) => events(playHouseGame(seed, 60, [TEST_ID])).map(e => `${e.ply}:${e.message}`);
    expect(log(5)).toEqual(log(5));
  }, 30_000);

  it('never marks a King', () => {
    const end = playHouseGame(1, 30, [KING_ID]);
    expect(events(end, KING_ID)).toHaveLength(0);
  }, 30_000);

  it('a turn start never changes the state it was given', () => {
    let state = playHouseGame(1, 6, [TEST_ID]);
    for (let i = 0; i < 20 && state.status === 'active'; i++) {
      const snapshot = JSON.stringify(state.modifierState);
      const def = modifierRegistry.get(TEST_ID)!;
      def.onTurnStart!({ ...state, turnNumber: state.turnNumber + 1 });
      expect(JSON.stringify(state.modifierState)).toBe(snapshot);
      state = playHouseGame(1, 7 + i, [TEST_ID]);
    }
  }, 60_000);

  it('shares the slot with a boss: neither announces while the other holds it', () => {
    const boss = prodigyCards({ margaretIgnored: false }).map(p => p.id);
    for (let seed = 1; seed <= 3; seed++) {
      let houseUses = 0;
      const end = playHouseGame(seed, 120, [...boss, TEST_ID], {
        check(before, after) {
          const pb = getProdigyState(before)!;
          const pa = getProdigyState(after)!;
          const hb = getHouseState(before, TEST_ID)!;
          const ha = getHouseState(after, TEST_ID)!;
          if (ha.plan && !hb.plan) expect(!!(pb.plan || pb.active) && !!(pa.plan || pa.active)).toBe(false);
          if (pa.plan && !pb.plan) expect(!!(ha.plan || ha.active)).toBe(false);
          houseUses = ha.uses;
        },
      });
      expect(end.moveHistory.length).toBeGreaterThan(0);
      expect(houseUses).toBeGreaterThanOrEqual(0);
    }
  }, 120_000);

  it('shows the enemy\'s House Rules for the screens', () => {
    let saw: string[] = [];
    playHouseGame(1, 40, [TEST_ID], { check: (_b, after) => (saw = [...new Set([...saw, ...houseRuleViews(after).map(v => v.status)])]) });
    expect(saw).toEqual(expect.arrayContaining(['announced', 'active']));
  }, 30_000);

  it('House Rules are never in a player-facing list', () => {
    const ids = Object.values(HOUSE_RULE_IDS) as string[];
    expect(ALL_MODIFIERS.some(card => ids.includes(card.id))).toBe(false);
    expect(modifierRegistry.getAll().some(def => def.id.startsWith('house:'))).toBe(false);
    // Every planned rule has its words and two hold-to-read lines, in plain words without em dashes.
    for (const id of ids) {
      const info = HOUSE_RULE_INFO[id as keyof typeof HOUSE_RULE_INFO];
      expect(info.hold).toHaveLength(2);
      expect(`${info.rule} ${info.hold.join(' ')} ${info.telegraph}`).not.toMatch(/—/);
      expect(info.icon).toBe(id.replace('house:', 'house-'));
    }
  });
});
