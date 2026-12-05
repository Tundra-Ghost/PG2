import { describe, expect, it } from 'vitest';
import '../modifiers/index';
import { modifierRegistry } from '../modifiers/registry';
import { generateMap, validateMap, type MapNode, type RunMap } from './map';
import { newSession, recordContext, stepRun, type RunRecord, type RunSession } from './session';
import { matchOpponentCards, storyMatchSetup } from './verify';
import { HOUSE_RULE_IDS } from './shopIds';
import { BOSS_HOUSE_RULES, ELITE_FEATHERS, ELITE_HOUSE_RULES, GATEKEEPER_HOUSE_RULES, matchHouseRules } from './houseRules';
import { REGINALD_ID } from './tower2Npcs';
import { HEDGE_PIGEON_ID } from './tower3Npcs';
import { REFLECTION_ID } from './tower4Npcs';
import { MAGNUS_ID } from './tower5Npcs';
import { TOWER_IDS, type TowerId } from './towers';

const implemented = modifierRegistry.getAll().map(def => def.id);
const ALL_HOUSE = Object.values(HOUSE_RULE_IDS) as string[];
const record = (tower: TowerId, seed: number, opts: Partial<RunRecord> = {}): RunRecord => ({
  version: 3, id: `elite-${tower}-${seed}`, tower, seed, teachingMap: false, bonuses: {}, implemented,
  boonPool: [], napkinPool: [], housePool: ALL_HOUSE, actions: [], ...opts,
});
const v2 = (r: RunRecord): RunRecord => ({ ...r, version: 2, boonPool: undefined, napkinPool: undefined, housePool: undefined });
const session = (r: RunRecord) => newSession(r, recordContext(r));
const strip = (map: RunMap) => JSON.parse(JSON.stringify(map, (k, v) => (k === 'elite' ? undefined : v)));
const elites = (map: RunMap) => map.floors.flat().filter(n => n.elite);

describe('Elite Tough Matches', () => {
  it('never change a map: only version 3 runs mark Elites, and nothing else moves', () => {
    for (const tower of TOWER_IDS) {
      for (let seed = 1; seed <= 40; seed++) {
        const r = record(tower, seed);
        const old = session(v2(r)).map;
        const now = session(r).map;
        expect(elites(old)).toHaveLength(0);
        expect(strip(now)).toEqual(old);
        expect(strip(now)).toEqual(strip(generateMap(tower, seed)));
        expect(validateMap(now)).toEqual([]);
      }
    }
  });

  it('are about half the Tough Matches, never a gatekeeper, from the Tower\'s own list', () => {
    for (const tower of TOWER_IDS) {
      let tough = 0;
      let elite = 0;
      for (let seed = 1; seed <= 150; seed++) {
        for (const node of session(record(tower, seed)).map.floors.flat()) {
          if (node.type !== 'tough' || node.content) {
            expect(node.elite).toBeUndefined();
            continue;
          }
          tough++;
          if (!node.elite) continue;
          elite++;
          expect(ELITE_HOUSE_RULES[tower]).toContain(node.elite);
        }
      }
      expect(tough).toBeGreaterThan(50);
      expect(elite / tough).toBeGreaterThan(0.38);
      expect(elite / tough).toBeLessThan(0.62);
    }
  });

  it('Tower 1: none on the first run (the teaching map); from the second run on, yes', () => {
    for (let seed = 1; seed <= 30; seed++) expect(elites(session(record(1, seed, { teachingMap: true })).map)).toHaveLength(0);
    const later = Array.from({ length: 30 }, (_, i) => elites(session(record(1, i + 1)).map).length).reduce((a, b) => a + b, 0);
    expect(later).toBeGreaterThan(0);
  });

  it('only use rules in the run\'s pool, and the pool never moves which nodes are Elite', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const none = session(record(2, seed, { housePool: [] })).map;
      expect(elites(none)).toHaveLength(0);
      const one = session(record(2, seed, { housePool: [HOUSE_RULE_IDS.secondGuess] })).map;
      const all = session(record(2, seed)).map;
      expect(elites(one).map(n => n.id)).toEqual(elites(all).map(n => n.id));
      expect(elites(one).every(n => n.elite === HOUSE_RULE_IDS.secondGuess)).toBe(true);
    }
  });

  it('same seed, same Elites', () => {
    expect(session(record(3, 99)).map).toEqual(session(record(3, 99)).map);
  });

  function atNode(r: RunRecord, node: MapNode): RunSession {
    const s = session(r);
    return { ...s, run: { ...s.run, loadout: [] }, at: node.id, pending: { t: 'match', node, seed: 11 } };
  }

  it('an Elite win pays 10 more Feathers', () => {
    const r = record(2, 7);
    const plain: MapNode = { id: 'f5n0', floor: 5, type: 'tough', next: [], color: 'white' };
    const won = (node: MapNode) => stepRun(atNode(r, node), { t: 'match', result: 'win' }, recordContext(r)).session.run.feathers;
    expect(won({ ...plain, elite: HOUSE_RULE_IDS.secondGuess }) - won(plain)).toBe(ELITE_FEATHERS);
  });

  it('the Elite\'s House Rule rides last on the enemy side; older runs get none', () => {
    const r = record(2, 7);
    const node: MapNode = { id: 'f5n0', floor: 5, type: 'tough', next: [], color: 'white', elite: HOUSE_RULE_IDS.secondGuess };
    const setup = storyMatchSetup(atNode(r, node), r)!;
    expect(setup.houseRules).toEqual([HOUSE_RULE_IDS.secondGuess]);
    expect(setup.opponentCards.slice(-1)[0]).toBe(HOUSE_RULE_IDS.secondGuess);
    const old = storyMatchSetup(atNode(v2(r), node), v2(r))!;
    expect(old.houseRules).toEqual([]);
    expect(old.opponentCards).toEqual(setup.opponentCards.slice(0, -1));
  });
});

describe('who gets which House Rule', () => {
  const pool = new Set(ALL_HOUSE);

  it('gatekeepers have one fixed rule each, bosses theirs, plain matches none', () => {
    expect(Object.keys(GATEKEEPER_HOUSE_RULES).sort()).toEqual([REGINALD_ID, HEDGE_PIGEON_ID, REFLECTION_ID, MAGNUS_ID].sort());
    expect(matchHouseRules({ tower: 2, kind: 'tough', content: REGINALD_ID }, pool)).toEqual([HOUSE_RULE_IDS.stopwatchFreeze]);
    expect(matchHouseRules({ tower: 1, kind: 'boss' }, pool)).toEqual([...BOSS_HOUSE_RULES[1]]);
    expect(matchHouseRules({ tower: 3, kind: 'match' }, pool)).toEqual([]);
    expect(matchHouseRules({ tower: 2, kind: 'tough', content: REGINALD_ID }, new Set())).toEqual([]);
    expect(matchHouseRules({ tower: 2, kind: 'tough', content: REGINALD_ID }, undefined)).toEqual([]);
  });

  it('every Tower has at least 2 Elite rules, and every rule has a home', () => {
    for (const tower of TOWER_IDS) expect(ELITE_HOUSE_RULES[tower].length).toBeGreaterThanOrEqual(2);
    const used = new Set([...Object.values(ELITE_HOUSE_RULES).flat(), ...Object.values(GATEKEEPER_HOUSE_RULES), ...Object.values(BOSS_HOUSE_RULES).flat()]);
    expect([...used].sort()).toEqual([...ALL_HOUSE].sort());
  });

  it('the Reflection copies Viktor\'s cards and keeps its House Rule', () => {
    const setup = { opponentCards: [], mirror: true, input: { implementedIds: new Set(implemented) }, houseRules: [HOUSE_RULE_IDS.mirrorStep] } as unknown as Parameters<typeof matchOpponentCards>[0];
    expect(matchOpponentCards(setup, []).slice(-1)[0]).toBe(HOUSE_RULE_IDS.mirrorStep);
  });
});
