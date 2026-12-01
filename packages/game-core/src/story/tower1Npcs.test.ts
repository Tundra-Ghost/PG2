import { describe, expect, it } from 'vitest';
import '../modifiers/index';
import { ALL_MODIFIERS } from '../modifiers/data';
import { modifierRegistry } from '../modifiers/registry';
import { pickBlocker } from '../draft/rules';
import { generateMap, tower1TeachingMap } from './map';
import { isBossCard, storyNpc, TOWER_1_NPCS, tower1Opponent } from './tower1Npcs';

const built = new Set(modifierRegistry.getAll().map(def => def.id));
const card = (id: string) => ALL_MODIFIERS.find(c => c.id === id)!;

describe('Tower 1 NPCs', () => {
  it('every fixed loadout is built and passes the draft conflict checks', () => {
    for (const npc of TOWER_1_NPCS) {
      const cards = npc.cards.filter(id => !isBossCard(id));
      cards.forEach((id, i) => {
        expect(built.has(id), `${npc.id} ${id}`).toBe(true);
        expect(pickBlocker(card(id), cards.slice(0, i), [], built, 'x', { unlimited: true }), `${npc.id} ${id}`).toBeNull();
      });
      for (const id of npc.cards) expect(modifierRegistry.get(id), id).toBeDefined();
    }
  });

  it('matches the spec points', () => {
    const points = (id: string) => storyNpc(id)!.cards.filter(c => !isBossCard(c)).reduce((sum, c) => sum + card(c).cost, 0);
    expect(points('npc:toby')).toBe(1);
    expect(points('npc:coach-plover')).toBe(6);
  });

  it('every line has a unique text id', () => {
    const ids = TOWER_1_NPCS.flatMap(n => [...n.intro, ...(n.onLose ?? []), ...(n.onWin ?? [])].map(l => l.id));
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('every match node gets an opponent; the same seed gives the same one', () => {
    for (const map of [tower1TeachingMap(), generateMap(1, 42), generateMap(1, 7)]) {
      for (const node of map.floors.flat()) {
        if (node.type !== 'match' && node.type !== 'tough' && node.type !== 'boss') continue;
        const npc = tower1Opponent(node, 42);
        expect(npc).toBeDefined();
        expect(tower1Opponent(node, 42).id).toBe(npc.id);
        if (node.type === 'boss') expect(npc.id).toBe('npc:wren');
        if (node.type === 'tough') expect(['npc:coach-plover', 'npc:street-pigeon']).toContain(npc.id);
        if (npc.id === 'npc:oliver') expect(node.floor).toBeGreaterThanOrEqual(4);
      }
    }
    expect(tower1Opponent(tower1TeachingMap().floors[0][0], 1).id).toBe('npc:toby');
  });
});
