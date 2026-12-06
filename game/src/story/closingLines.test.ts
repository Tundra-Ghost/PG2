import { describe, expect, it } from 'vitest';
import { ALL_MODIFIERS, curseRating, isCurse, madness, TOWER_1_NPCS, TOWER_2_NPCS, TOWER_3_NPCS, TOWER_4_NPCS, TOWER_5_NPCS } from '@pigeon-chess/game-core';
import { closingLines } from './closingLines';

describe('Story closing lines', () => {
  it('every Story opponent has a line for a win and a loss', () => {
    for (const npc of [...TOWER_1_NPCS, ...TOWER_2_NPCS, ...TOWER_3_NPCS, ...TOWER_4_NPCS, ...TOWER_5_NPCS]) {
      expect(closingLines(npc.id, 'win', [], false).length, `${npc.id} onLose`).toBeGreaterThan(0);
      expect(closingLines(npc.id, 'loss', [], false).length, `${npc.id} onWin`).toBeGreaterThan(0);
    }
  });

  it('uses the opponent onLose when Viktor wins and onWin when he loses; nothing on a draw', () => {
    expect(closingLines('npc:daisy', 'win', [], false).map(l => l.id)).toEqual(['daisy.lose']);
    expect(closingLines('npc:daisy', 'loss', [], false).map(l => l.id)).toEqual(['daisy.win']);
    expect(closingLines('npc:daisy', 'draw', [], false)).toEqual([]);
    expect(closingLines('npc:nobody-at-all', 'win', [], false)).toEqual([]);
  });

  it('hides 51+ lines below Madness 51', () => {
    const all = [...TOWER_1_NPCS, ...TOWER_2_NPCS, ...TOWER_3_NPCS, ...TOWER_4_NPCS, ...TOWER_5_NPCS];
    const npc = all.find(n => [...(n.onLose ?? []), ...(n.onWin ?? [])].some(l => l.variant === '51+'));
    expect(npc).toBeDefined();
    const result = npc!.onLose?.some(l => l.variant === '51+') ? 'win' : 'loss';
    expect(closingLines(npc!.id, result, [], false).some(l => l.variant === '51+')).toBe(false);
    // At Madness 51 or more they are said.
    const curses = ALL_MODIFIERS.filter(c => isCurse(c.id)).sort((a, b) => curseRating(b.id) - curseRating(a.id)).slice(0, 3).map(c => c.id);
    expect(madness(curses)).toBeGreaterThanOrEqual(51);
    expect(closingLines(npc!.id, result, curses, false).some(l => l.variant === '51+')).toBe(true);
  });
});
