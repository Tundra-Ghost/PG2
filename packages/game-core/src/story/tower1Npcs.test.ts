import { describe, expect, it } from 'vitest';
import '../modifiers/index';
import { ALL_MODIFIERS } from '../modifiers/data';
import { modifierRegistry } from '../modifiers/registry';
import { pickBlocker } from '../draft/rules';
import { generateMap, tower1TeachingMap } from './map';
import { firstRunNpc, isBossCard, storyNpc, TOWER_1_NPCS, tower1Opponent } from './tower1Npcs';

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
    const spec = { 'npc:toby': 1, 'npc:twins': 2, 'npc:bartholomew': 1, 'npc:daisy': 3, 'npc:oliver': 6, 'npc:coach-plover': 6, 'npc:street-pigeon': 6 };
    for (const [id, pts] of Object.entries(spec)) expect(points(id), id).toBe(pts);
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
    for (let seed = 1; seed < 50; seed++) {
      for (const floor of generateMap(1, seed).floors.slice(1, -1)) {
        const ids = floor.filter(n => n.type === 'match').map(n => tower1Opponent(n, seed, floor).id);
        // Below floor 4 only two children play Matches, so three nodes must share one.
        const poolSize = (floor[0]?.floor ?? 0) >= 4 ? 3 : 2;
        expect(new Set(ids).size, `seed ${seed}`).toBe(Math.min(ids.length, poolSize));
        expect(ids).not.toContain('npc:twins');
      }
    }
  });
});

describe('first run opponents', () => {
  it('Coach Plover goes easy on the first run: fewer cards and some slips', () => {
    const plover = storyNpc('npc:coach-plover')!;
    const easy = firstRunNpc(plover);
    expect(easy.cards.length).toBeLessThan(plover.cards.length);
    expect(easy.slip).toBeGreaterThan(0);
    expect(easy.name).toBe(plover.name);
    expect(firstRunNpc(storyNpc('npc:toby')!)).toEqual(storyNpc('npc:toby'));
  });
});
