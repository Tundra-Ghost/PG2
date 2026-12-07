import { it } from 'vitest';
import '../src/modifiers/index';
import { modifierRegistry } from '../src/modifiers/registry';
import { prngStep } from '../src/engine/prng';
import { canMoveTo } from '../src/story/map';
import { newSession, stepRun, type RunAction, type RunSession } from '../src/story/session';
import { storyMatchSetup } from '../src/story/verify';
import { LONG_MAP_RULES, type TowerId } from '../src/story/towers';

/**
 * Full-run clear rate on the short and the long map
 * (docs/design/story-longer-towers-and-upgrades.md section 1). Every run choice
 * goes through the real run rules (maps, events, Roost, Perch, Composure);
 * each match result is drawn from the decent proxy's measured rates
 * (docs/balance-report.md), so this measures what the extra floors do to a run,
 * not the chess.
 *
 * Run: LONG_TOWER=5 LONG_RUNS=4000 pnpm --filter @pigeon-chess/game-core balance:long
 */

type Rates = { win: number; draw: number };
const RATES: Record<number, { match: Rates; tough: Rates; gate: Rates; boss: Rates }> = {
  // Tower 5: Match is the tower-5.md target middle (no measured row); Tough, Magnus and the Flock as measured 2026-12-07.
  5: { match: { win: 0.6, draw: 0.1 }, tough: { win: 0.33, draw: 0.11 }, gate: { win: 0.4, draw: 0.08 }, boss: { win: 0.41, draw: 0.14 } },
  // Towers 1 to 4: Match 60% (no measured rows); Tough, gatekeeper and boss from the House Rules full run (2026-12-05, no rule).
  1: { match: { win: 0.6, draw: 0.1 }, tough: { win: 0.45, draw: 0.07 }, gate: { win: 0.45, draw: 0.07 }, boss: { win: 0.54, draw: 0.08 } },
  2: { match: { win: 0.6, draw: 0.1 }, tough: { win: 0.29, draw: 0.1 }, gate: { win: 0.19, draw: 0.08 }, boss: { win: 0.6, draw: 0.08 } },
  3: { match: { win: 0.6, draw: 0.1 }, tough: { win: 0.44, draw: 0.12 }, gate: { win: 0.58, draw: 0.09 }, boss: { win: 0.4, draw: 0.09 } },
  4: { match: { win: 0.6, draw: 0.1 }, tough: { win: 0.29, draw: 0.1 }, gate: { win: 0.26, draw: 0.1 }, boss: { win: 0.63, draw: 0.23 } },
};
const GATES = ['npc:reginald-beak', 'npc:hedge-maze-pigeon', 'npc:reflection', 'npc:magnus'];

function runOnce(tower: TowerId, seed: number, long: boolean, implemented: ReadonlySet<string>) {
  const ctx = { implemented };
  const record = { tower, seed, teachingMap: false, bonuses: {}, ...(long ? { mapRules: LONG_MAP_RULES } : {}) };
  let s: RunSession = newSession(record, ctx);
  let r = seed ^ 0x1234567;
  const rand = () => { const [f, n] = prngStep(r); r = n; return f; };
  const step = (a: RunAction) => { const out = stepRun(s, a, ctx); if (!out.error) s = out.session; return !out.error; };
  let matches = 0;
  for (let guard = 0; guard < 400 && s.pending.t !== 'over'; guard++) {
    const p = s.pending;
    if (p.t === 'startPick') step({ t: 'start', cardId: p.offer[0] });
    else if (p.t === 'map') {
      const opts = s.map.floors.flat().filter(n => canMoveTo(s.map, s.at, n.id));
      step({ t: 'go', nodeId: opts[Math.floor(rand() * opts.length)].id });
    } else if (p.t === 'match') {
      const setup = storyMatchSetup(s, { teachingMap: false, implemented: [...implemented] });
      const node = s.map.floors.flat().find(n => n.id === s.at)!;
      const kind = node.type === 'boss' ? 'boss' : GATES.includes(node.content ?? '') ? 'gate' : node.type === 'tough' ? 'tough' : 'match';
      const rt = RATES[tower][kind];
      const x = rand();
      matches++;
      void setup;
      step({ t: 'match', result: x < rt.win ? 'win' : x < rt.win + rt.draw ? 'draw' : 'loss' } as RunAction);
    } else if (p.t === 'reward') step({ t: 'reward', cardId: p.offer[0] ?? null }) || step({ t: 'reward', cardId: null });
    else if (p.t === 'relic') step({ t: 'relic', relicId: null });
    else if (p.t === 'event') { if (!p.event.choices.some(c => step({ t: 'choose', choiceId: c.id }))) break; }
    else if (p.t === 'roost' || p.t === 'cart') step({ t: 'leave' });
    else if (p.t === 'napkinPick') step({ t: 'pickNapkin', napkinId: p.offer[0] ?? null });
    else if (p.t === 'discard') step({ t: 'discard', napkinId: p.incoming });
    else if (p.t === 'perch') { if (!step({ t: 'perch', choice: 'recover' })) step({ t: 'perch', choice: 'scout' }); }
    else break;
  }
  return { won: s.run.endReason === 'bossWon', reachedBoss: s.run.floor >= s.map.floors.length, matches, feathers: s.run.feathers, cards: s.run.loadout.length };
}

it('long vs short full-run clear rate', () => {
  const tower = Number(process.env.LONG_TOWER ?? 5) as TowerId;
  const runs = Number(process.env.LONG_RUNS ?? 2000);
  const implemented = new Set(modifierRegistry.getAll().map(d => d.id));
  for (const long of [false, true]) {
    let won = 0, boss = 0, matches = 0, cards = 0;
    for (let i = 0; i < runs; i++) {
      const out = runOnce(tower, 1000 + i, long, implemented);
      won += +out.won; boss += +out.reachedBoss; matches += out.matches; cards += out.cards;
    }
    console.log(JSON.stringify({ tower, long, runs, clear: +(won / runs).toFixed(3), reachBoss: +(boss / runs).toFixed(3), matchesPerRun: +(matches / runs).toFixed(1), cardsOwnedAtEnd: +(cards / runs).toFixed(1) }));
  }
}, 3_600_000);
