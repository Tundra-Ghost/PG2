import { hash, type Run } from './campaign';
import { opening } from './formation';
import { combinations, modifiers, type Rule } from './winterRules';
import type { Battle } from './types';
export { combinations, combos, modifiers, type Family, type Combo, type Rule } from './winterRules';

// Pending hands saved before The Winter Crown must deal the same five
// cards. Fresh tables store handVersion, so the legacy path disappears as
// soon as that encounter finishes.
const original: Rule[] = [
  'sidestep',
  'courier',
  'lane',
  'glide',
  'escort',
  'bunker',
  'refuge',
  'spark',
  'frost',
  'ambrosia',
  'overtime',
  'pressure',
  'payday',
  'contract',
  'harvest',
  'rush',
];

// Every deal contains a complete named combo, a card of each role, and a
// wildcard. Ranking by ID rather than roll order keeps save/reload stable.
function initialOffer(b: Battle): Rule[] {
  // The lost train never pays crumbs. Each station has two possible
  // strategies and a wild card, all of which work on this specific table.
  if (b.spec.rail === 1) return ['gravecall', 'glide', 'mourning', 'lightning', 'watch'];
  if (b.spec.rail === 2) return ['bunker', 'rocket', 'alarm', 'escort', 'ward'];
  if (b.spec.rail === 3) return ['shunt', 'haunt', 'flare', 'thunder', 'apron'];
  const base = deal(b, b.spec.seed);
  if (!b.encore || b.spec.goal !== 'boss' || b.handVersion !== 2) return base;
  // Alter only the deal, never combat randomness. Reject a near-repeat.
  // A tightly restricted party still gets the most different valid deal.
  let best = base,
    overlap = 5;
  for (let i = 0; i < 12 && overlap > 2; i++) {
    const packet = deal(b, b.spec.seed + '-encore' + (i || ''));
    const same = packet.filter((id) => base.includes(id)).length;
    if (same < overlap) {
      best = packet;
      overlap = same;
    }
  }
  return best;
}

function ranked(b: Battle, seed: string | number): Rule[] {
  const squad = b.units.filter((u) => !u.enemy);
  const legacy = b.handVersion !== 2;
  return (legacy ? original : (Object.keys(modifiers) as Rule[]))
    .filter((id) => {
      switch (id) {
        case 'pressure':
          return legacy || b.meter < 24;
        case 'watch':
          return squad.some((u) => u.kind === 'pawn' && !u.shield);
        case 'pounce':
          return !b.spec.relics.includes('wax') && squad.some((u) => u.kind === 'pawn');
        case 'courier':
          return squad.some((u) => u.kind === 'pawn' && (legacy || u.mutation !== 'march'));
        case 'portcullis':
          return (
            !b.spec.relics.includes('vault') &&
            squad.some((u) => u.kind === 'rook' && u.mutation !== 'breach')
          );
        case 'fuse':
          return b.units.some((u) => u.kind === 'pawn');
        case 'smuggle':
        case 'rowdy':
        case 'sprintstep':
          return squad.some((u) => u.kind === 'pawn');
        case 'bulwark':
          return squad.some((u) => u.kind === 'rook');
        case 'dagger':
          return squad.some((u) => u.kind === 'knight');
        case 'haunt':
          return squad.some((u) => u.kind === 'bishop' || u.kind === 'rook');
        case 'gust':
          return !squad.some((u) => u.id === b.leader && ['queen', 'bishop'].includes(u.kind));
        case 'glide':
          return squad.some((u) => u.kind === 'bishop');
        case 'sidestep':
          return !squad.some((u) => u.id === b.leader && u.kind === 'knight');
        case 'lane':
          return !squad.some((u) => u.id === b.leader && ['queen', 'rook'].includes(u.kind));
        case 'refuge':
        case 'harvest':
          return b.bread.length > 0 || (!legacy && b.meter < 25);
        case 'payday':
          return !['survive', 'turf'].includes(b.spec.goal);
        case 'contract':
          return squad.some((u) => u.id === b.leader && u.hp >= 3);
        case 'rush':
          return b.limit >= 10 && b.spec.goal !== 'turf';
        default:
          return true;
      }
    })
    .map((id) => ({ id, rank: hash(seed + '-hand-' + id) }))
    .sort((a, c) => a.rank - c.rank)
    .map((x) => x.id);
}

function deal(b: Battle, seed: string | number): Rule[] {
  const pool = ranked(b, seed);
  if (b.handVersion !== 2) {
    const required = Array.from(new Set(pool.map((id) => modifiers[id][1])), (role) =>
      pool.find((id) => modifiers[id][1] === role)!,
    );
    const five = [...required, ...pool.filter((id) => !required.includes(id))].slice(0, 5);
    return pool.filter((id) => five.includes(id));
  }
  const eligible = combinations.filter((c) => c.pair.every((x) => pool.includes(x)));
  const chosen = eligible[hash(seed + '-winter') % eligible.length];
  const selected = new Set<Rule>(chosen.pair);
  const roles = new Set([...selected].map((x) => modifiers[x][1]));
  // Some deals pit two complete builds against each other. Only offer a
  // second pair if its roles still leave space for everything missing.
  const alternatives = eligible.filter(
    (c) => c.id !== chosen.id && new Set([...roles, ...c.pair.map((id) => modifiers[id][1])]).size >= 3,
  );
  if (alternatives.length && hash(seed + '-fork') % 3 === 0) {
    for (const id of alternatives[hash(seed + '-alt') % alternatives.length].pair) {
      selected.add(id);
      roles.add(modifiers[id][1]);
    }
  }
  for (const id of pool)
    if (!roles.has(modifiers[id][1])) {
      roles.add(modifiers[id][1]);
      selected.add(id);
    }
  for (const id of pool) {
    if (selected.size === 5) break;
    selected.add(id);
  }
  return pool.filter((id) => selected.has(id));
}

export function offer(b: Battle): Rule[] {
  const cards = initialOffer(b);
  const patch = b.restitch;
  return patch ? cards.map((id) => (id === patch[0] ? patch[1] : id)) : cards;
}

export type Exchange = [Rule, Rule];

/** Only the order slip gets two suggestions. The draft remains five cards.
 * Share the eligibility filter with ordinary deals, keep the original combo,
 * and prefer one thread that completes an additional combination. */
export function patterns(b: Battle): Exchange[] {
  if (
    b.handVersion !== 2 ||
    b.spec.rail ||
    b.spec.blitz ||
    b.turn !== 1 ||
    b.seq ||
    b.rules ||
    b.phase !== 'player'
  )
    return [];
  const cards = initialOffer(b);
  const pool = ranked(b, b.spec.seed + '-wash').filter(
    (id) => !cards.includes(id) && modifiers[id][1] !== 'Gambit',
  );
  const original = combinations.filter((c) => c.pair.every((id) => cards.includes(id)));
  const options: { exchange: Exchange; weight: number }[] = [];
  for (const replacement of pool) {
    for (const out of cards) {
      const next = cards.map((id) => (id === out ? replacement : id));
      if (new Set(next.map((id) => modifiers[id][1])).size !== 4) continue;
      if (!original.some((c) => c.pair.every((id) => next.includes(id)))) continue;
      const pairs = combinations.filter((c) => c.pair.every((id) => next.includes(id)));
      const extra = pairs.some((c) => c.pair.some((k) => k === replacement));
      options.push({
        exchange: [out, replacement],
        weight: +extra * 8 + pairs.length * 2 + Number(modifiers[out][1] === 'Gambit'),
      });
    }
  }
  options.sort((a, b) => b.weight - a.weight);
  const first = options[0]?.exchange;
  if (!first) return [];
  const other =
    options.find(
      ({ exchange: [out, id] }) => out !== first[0] && modifiers[id][1] !== modifiers[first[1]][1],
    ) ?? options.find(({ exchange: [, id] }) => id !== first[1]);
  return other ? [first, other.exchange] : [first];
}

export function chooseRule(r: Run, id: Rule): Run {
  if (r.phase !== 'fight' || !r.draft || !r.battle) return r;
  const options = offer(r.battle);
  if (!options.includes(id)) return r;
  // A pre-expansion save can contain a partial hand from an older pool.
  // Retain compatible picks, but never strand an unclickable selection.
  const draft = r.draft.filter((x) => options.includes(x));
  if (draft.includes(id)) return { ...r, draft: draft.filter((x) => x !== id) };
  return draft.length < 3 ? { ...r, draft: [...draft, id] } : r;
}
export function lockHand(r: Run): Run {
  if (
    r.phase !== 'fight' ||
    !r.battle ||
    !r.draft ||
    r.battle.seq !== 0 ||
    r.battle.rules ||
    r.draft.length !== 3 ||
    new Set(r.draft).size !== 3
  )
    return r;
  const options = offer(r.battle);
  if (!r.draft.every((x) => options.includes(x))) return r;
  return { ...r, draft: undefined, battle: opening(r, r.draft) };
}
