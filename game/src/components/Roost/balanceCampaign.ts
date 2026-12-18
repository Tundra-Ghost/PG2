// Opt-in policy sweep through actual campaign transitions. Each group gets
// the same controlled unlock profile, squad defaults and gate choices for each seed.
import {
  fresh,
  blank,
  choices,
  decide,
  deals,
  trade,
  launch,
  enter,
  journey,
  next,
  canEvolve,
  evolve,
  canMutate,
  mutate,
  route,
  settle,
  type Run,
} from './campaign';
import { useCard } from './battle';
import { combos, offer, lockHand, type Rule } from './hand';
import { sequence } from './Chapter';
import { screenplay } from './Screenplay';
import { mutations, relics, cursed, evolutions } from './lore';
import { simulate, stormPick } from './balancePlayer';
import type { Relic } from './types';

export const players = ['direct', 'guard', 'planned', 'attack'] as const;
type Player = (typeof players)[number];
const preferences = [
  'armor',
  'shock',
  'echo',
  'queen',
  'life',
  'rest',
  'ally',
  'haste',
  'clock',
  'blast',
  'knight',
  'rook',
  'heal',
  'share',
  'bishop',
  'train',
  'supply',
  'pawn',
  'time',
  'cash',
];

function draft(r: Run, planned: boolean, repeat: number) {
  const b = r.battle!,
    deck = offer(b);
  const rank = (id: Rule) => {
    if (
      [
        'hatch',
        'mourning',
        'watch',
        'spark',
        'gravecall',
        'escort',
        'shunt',
        'ambrosia',
        'lightning',
        'alarm',
        'ward',
        'poison',
        'flare',
      ].includes(id)
    )
      return 3;
    if (['sidestep', 'rocket', 'gust', 'lane'].includes(id) && b.spec.goal === 'escort') return 6;
    if (['rush', 'contract'].includes(id)) return -2;
    return 0;
  };
  const candidates: { rules: Rule[]; score: number }[] = [];
  for (let a = 0; a < 3; a++)
    for (let c = a + 1; c < 4; c++)
      for (let d = c + 1; d < 5; d++) {
        const rules = [deck[a], deck[c], deck[d]];
        candidates.push({ rules, score: rules.reduce((n, k) => n + rank(k), 0) + combos(rules).length * 2 });
      }
  if (planned) candidates.sort((x, y) => y.score - x.score);
  return candidates[repeat % candidates.length].rules;
}

function lane(r: Run) {
  const pair = route(r)[r.step];
  if (pair.length === 1) return 0;
  const rank = ['heist', 'escort', 'survive', 'frenzy', 'hunt', 'clear', 'hold', 'turf'];
  const scores = pair.map((p) => {
    if (p.kind === 'mystery') return 0;
    if (p.kind === 'statue' || p.kind === 'fountain') return 1;
    return rank.indexOf(p.kind) + Number(p.elite) * 3;
  });
  return scores[0] <= scores[1] ? 0 : 1;
}

type Aid = 'heal' | 'blast' | 'power';
type Policy = 'normal' | 'reserve' | Aid | 'probe';
export function runCampaign(
  seed: number,
  hero: number,
  player: Player,
  policy: Policy = 'normal',
  stock: 'single' | 'unlimited' | 'two' | 'premium' | 'one' = 'single',
  itinerary: 'historical' | 'original' | 'fresh' = 'historical',
) {
  const planned = player === 'planned' || player === 'attack';
  const style = player === 'planned' ? 'guard' : player === 'attack' ? 'capture' : player;
  // Synthetic profile. Third picks (Stampede, Mimic) need 12 feathers.
  // Hold the vault empty across all captains, including late unlocks.
  let meta = { ...blank(), feathers: 12, roster: [0, 1, 2, 3, 4, 5, 6, 7] };
  let r = fresh('campaign', hero, 0, seed, '2026-01-01', 0, meta);
  if (r.winter && itinerary !== 'fresh') delete r.winter.itineraryVersion;
  if (itinerary === 'historical') {
    // Use the pre-cap market, then enforce each policy just once.
    if (r.winter) delete r.winter.marketVersion;
    // Keep historical policy comparisons on the original initiative rules.
    if (r.winter) delete r.winter.bossVersion;
  }
  let retries = 0;
  const seen = new Set<string>();
  const aid = { heal: 0, blast: 0, power: 0, cost: 0, reachable: 0, affordable: 0, bossFirst: 0 };
  const probes: { chapter: number; baseline: number; power: number; heal?: number; blast?: number }[] = [];
  const metrics = {
    aid,
    probes,
    purchasedRelics: 0,
    secondRelics: 0,
    paid: 0,
    attempts: 0,
    moves: 0,
    replies: 0,
    powers: 0,
    cards: 0,
    loot: 0,
    shops: 0,
    buys: 0,
    upgrades: 0,
    scenes: 0,
    gates: 0,
    firstBoss: 0,
    firstKill: 0,
    bossLosses: 0,
    turf: 0,
    turfLoss: 0,
  };
  for (let i = 0; i < 500; i++) {
    if (r.phase === 'victory' || r.phase === 'defeated') {
      if (r.phase === 'victory' && r.wins !== 60) throw Error('Incomplete clear');
      return {
        ...metrics,
        won: Number(r.phase === 'victory'),
        wins: r.wins,
        bossEnd: Number(r.phase === 'defeated' && r.battle?.spec.goal === 'boss'),
        bossWall: Number(r.phase === 'defeated' && r.battle?.spec.goal === 'boss' && retries >= 2),
        wallet: r.crumbs,
        relics: r.relics.length,
      };
    }
    for (const id of sequence(r))
      if (!seen.has(id)) {
        metrics.scenes += screenplay[id].beats.reduce((sum, beat) => sum + beat.seconds, 0);
        seen.add(id);
      }
    if (r.phase === 'intro') {
      r = { ...r, phase: 'map' };
      continue;
    }
    if (r.phase === 'ending') {
      r = journey(r);
      continue;
    }
    if (r.phase === 'decision') {
      const gates = choices(r).filter((g) => !g.secret && !g.blocked);
      const which =
        gates.length === 2 && gates[0].district !== undefined ? (seed >> (r.chapter === 0 ? 0 : 1)) & 1 : 0;
      [r, meta] = decide(r, meta, gates[which].id);
      metrics.gates++;
      continue;
    }
    if (r.phase === 'lost') {
      retries++;
      r = { ...r, phase: 'map', battle: undefined, wager: false, choice: r.step === 12 ? 0 : 1 - r.choice };
      continue;
    }
    if (r.phase === 'map') {
      if (planned && !retries) r = { ...r, choice: lane(r) };
      r = enter(r);
      continue;
    }
    if (r.phase === 'duel') {
      r = launch(r);
      continue;
    }
    if (r.phase === 'shop' || r.phase === 'loot') {
      const shop = r.phase === 'shop';
      if (shop) metrics.shops++;
      else metrics.loot++;
      const focus = r.squad[1].id;
      const priority = (id: string) => (id === 'life' && r.life <= 2 ? -2 : preferences.indexOf(id));
      const best = deals(r, focus)
        .filter(
          (o) =>
            !o.blocked &&
            o.cost <= r.crumbs &&
            preferences.includes(o.id) &&
            (o.id !== 'rest' || r.injured.length),
        )
        .sort((x, y) => priority(x.id) - priority(y.id))[0];
      const ordinary = (id: string) => id in relics && !cursed.includes(id as Relic);
      let relicCount = 0;
      if (best) {
        [r, meta] = trade(r, meta, focus, best.id);
        if (shop) {
          metrics.buys++;
          metrics.paid += best.cost;
          if (ordinary(best.id)) {
            relicCount++;
            metrics.purchasedRelics++;
          }
        }
      }
      // Test the actual repeated-purchase option, including any newly dealt
      // relics. Keep loot, route, captain and letter choices unchanged.
      if (shop && stock !== 'single') {
        const cap = stock === 'unlimited' ? Infinity : stock === 'one' ? 1 : 2;
        const premium = (id: string) => Number(stock === 'premium' && relicCount === 1 && ordinary(id)) * 30;
        for (let j = 0; j < 100; j++) {
          const extra = deals(r, focus)
            .filter(
              (o) =>
                !o.blocked &&
                o.cost + premium(o.id) <= r.crumbs &&
                (!ordinary(o.id) || relicCount < cap) &&
                (ordinary(o.id) || (preferences.includes(o.id) && (o.id !== 'rest' || r.injured.length))),
            )
            .sort(
              (a, c) =>
                (priority(a.id) === -1 ? 10 : priority(a.id)) - (priority(c.id) === -1 ? 10 : priority(c.id)),
            )[0];
          if (!extra) break;
          // Preserve the live per-ID shop restriction, changing only
          // ordinary relic stock and the second relic's effective cost.
          const surcharge = premium(extra.id);
          [r, meta] = trade({ ...r, crumbs: r.crumbs - surcharge }, meta, focus, extra.id);
          metrics.paid += extra.cost + surcharge;
          if (ordinary(extra.id)) {
            relicCount++;
            metrics.purchasedRelics++;
            if (relicCount === 2) metrics.secondRelics++;
          }
          metrics.buys++;
          if (j === 99) throw Error('Shop failed to deplete');
        }
      }
      if (r.phase === 'shop' || r.phase === 'loot') r = next(r);
      for (const p of r.squad) {
        const evo = { knight: 'stampede', bishop: 'oracle', rook: 'fortress', pawn: 'mimic', king: '', queen: '' }[
          p.kind
        ];
        if (canEvolve(p)) {
          const slots = 2 + Number(meta.feathers >= 12) + Number(meta.feathers >= 32);
          if (!evolutions[p.kind]?.slice(0, slots).includes(evo)) throw Error('Locked evolution ' + evo);
          r = evolve(r, p.id, evo);
          metrics.upgrades++;
        } else if (canMutate(p)) {
          r = mutate(r, p.id, mutations[p.evo!][0]);
          metrics.upgrades++;
        }
      }
      continue;
    }
    if (r.phase !== 'fight' || !r.battle || !r.draft) throw Error('Missing deal');
    const repeat = r.step === 12 ? retries : Math.floor(retries / 2);
    r = lockHand({ ...r, draft: draft(r, planned, repeat) });
    if (!r.battle?.rules) throw Error('Draft did not lock');
    let b = r.battle;
    for (const id of ['heal', 'blast'] as const) {
      if (policy === 'reserve' && b.spec.goal !== 'boss' && r.hand.filter((c) => c === id).length <= 1) continue;
      const ix = r.hand.indexOf(id);
      if (ix < 0 || (id === 'heal' && r.relics.includes('armor'))) continue;
      const after = useCard(b, id, stormPick(b));
      if (after !== b) {
        b = after;
        r = { ...r, hand: r.hand.filter((_, j) => j !== ix) };
        metrics.cards++;
      }
    }
    // Temporary field supplies are used straight away (no bag slot).
    // Only on the first attempt, never duplicate an opener or Armor.
    const approach = b.spec.goal === 'boss' && !retries;
    const price = 50 + 30 * r.chapter;
    if (approach) aid.reachable++;
    const eligible = approach && r.crumbs >= price;
    const hasHeal = !!b.usedCards?.includes('heal') || r.relics.includes('armor');
    const hasBlast = !!b.usedCards?.includes('blast');
    if (eligible) {
      aid.affordable++;
      let pick: Aid | undefined;
      if (policy === 'power') pick = 'power';
      if (policy === 'blast' || policy === 'heal') {
        if (!hasBlast && (hasHeal || policy === 'blast')) pick = 'blast';
        else if (!hasHeal) pick = 'heal';
      }
      if (pick) {
        aid[pick]++;
        aid.cost += price;
        r = { ...r, crumbs: r.crumbs - price };
        b = pick === 'power' ? { ...b, power: b.power + 1 } : useCard(b, pick, stormPick(b));
      }
    }
    const result = simulate(b, style, style === 'direct' ? 'first' : 'aim');
    if (approach) aid.bossFirst += result.win;
    // Paired one-fight perturbations, resuming only the baseline result.
    if (eligible && policy === 'probe') {
      probes.push({
        chapter: r.chapter,
        baseline: result.win,
        power: simulate({ ...b, power: b.power + 1 }, style, 'aim').win,
        heal: hasHeal ? undefined : simulate(useCard(b, 'heal'), style, 'aim').win,
        blast: hasBlast ? undefined : simulate(useCard(b, 'blast', stormPick(b)), style, 'aim').win,
      });
    }
    metrics.attempts++;
    metrics.moves += result.actions;
    metrics.replies += result.replies;
    metrics.powers += result.powers;
    if (b.spec.goal === 'boss') {
      metrics.bossLosses += 1 - result.win;
      if (!r.chapter && !retries) {
        metrics.firstBoss++;
        metrics.firstKill += result.win;
      }
    }
    if (b.spec.goal === 'turf') {
      metrics.turf++;
      metrics.turfLoss += 1 - result.win;
    }
    [r, meta] = settle({ ...r, battle: result.b }, meta);
    if (result.win) retries = 0;
  }
  throw Error('Nonterminal campaign');
}
