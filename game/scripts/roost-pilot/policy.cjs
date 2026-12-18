// Local UI pilot policy, adapted from the opt-in balancePlayer "guard".
// Use only the present board and offers. Never query future drops or RNG.
const rank = (items, score) => [...items].sort((a, b) => score(b) - score(a))[0];
const prefer = (items, keys) =>
  rank(
    items.filter((k) => keys.includes(k)),
    (k) => -keys.indexOf(k),
  );
const objectives = ['heist', 'escort', 'survive', 'frenzy', 'hunt', 'clear', 'hold', 'turf'];
const shopping = [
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
const favored = [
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
];
const styles = {
  knight: ['stampede', 'berserker', 'phantom'],
  pawn: ['mimic', 'pickpocket', 'bomb'],
  bishop: ['oracle', 'healer'],
  rook: ['fortress', 'freight'],
};
function lane(g, r, retries) {
  const options = g.route(r)[r.step];
  if (options.length === 1) return 0;
  if (retries) return 1 - r.choice;
  return rank([0, 1], (i) => {
    const p = options[i];
    if (p.kind === 'mystery') return 0;
    if (['statue', 'fountain'].includes(p.kind)) return -1;
    return -objectives.indexOf(p.kind) - Number(p.elite) * 3;
  });
}
function gate(g, r) {
  const open = g.choices(r).filter((c) => !c.secret && !c.blocked);
  return open.length === 2 && open[0].district !== undefined
    ? open[(r.seed >> (r.chapter === 0 ? 0 : 1)) & 1]
    : open[0];
}
function upgrade(g, p, meta) {
  if (g.canMutate(p)) return g.mutations[p.evo][0];
  if (!g.canEvolve(p)) return;
  const options = g.evolutions[p.kind].slice(
    0,
    2 + Number(meta.feathers >= 12) + Number(meta.feathers >= 32),
  );
  return prefer(options, styles[p.kind]);
}
function buy(g, r, invest = false) {
  // The first non-king is selected at the counter. The investor also
  // considers safe relics and saves enough for the next courier.
  const deals = g.deals(r, r.squad[1].id);
  const ids = deals
    .filter((d) => !d.blocked && d.cost <= r.crumbs && (d.id !== 'rest' || r.injured.length))
    .map((d) => d.id);
  if (!invest) return prefer(ids, r.life <= 2 ? ['life', ...shopping] : shopping);
  const reserve = g.courierPrice(r);
  const canSpend = ids.filter((id) => {
    const cost = deals.find((d) => d.id === id).cost;
    return !cost || r.crumbs - cost >= reserve || (id === 'life' && r.life <= 2);
  });
  const safe = Object.keys(g.relics).filter((id) => !g.cursed.includes(id));
  return prefer(canSpend, [
    ...(r.life <= 2 ? ['life'] : []),
    'armor',
    'shock',
    'echo',
    'queen',
    ...safe,
    ...shopping,
  ]);
}
function draft(g, b, retries) {
  const deck = g.offer(b);
  const hands = [];
  const value = (id) =>
    favored.includes(id)
      ? 3
      : b.spec.goal === 'escort' && ['sidestep', 'rocket', 'gust', 'lane'].includes(id)
        ? 6
        : ['rush', 'contract'].includes(id)
          ? -2
          : 0;
  for (let i = 0; i < 3; i++)
    for (let j = i + 1; j < 4; j++)
      for (let k = j + 1; k < 5; k++) {
        const hand = [deck[i], deck[j], deck[k]];
        const score = hand.reduce((n, id) => n + value(id), 0) + 2 * g.combos(hand).length;
        hands.push({ hand, score });
      }
  hands.sort((a, b) => b.score - a.score);
  const attempt = b.spec.goal === 'boss' ? retries : Math.floor(retries / 2);
  return hands[attempt % hands.length].hand;
}
// Take one useful pattern at a time. Target information is exactly what
// the player sees in the movement preview. Unknown rivals stay unknown.
function pilfer(g, b, options) {
  const king = b.units.find((u) => u.id === b.leader);
  if (!king || !options.length || b.fx.some((f) => f.cue === 'pilfer')) return;
  const before = g.legal(b, king);
  const score = (reach) => {
    const exposed = b.units.filter((u) => u.enemy && reach.includes(u.at));
    const goals = reach.filter((i) => b.targets.includes(i)).length;
    return (
      goals * 6 + reach.length + 3 * exposed.length + (exposed.some((u) => !u.hidden && u.boss) ? 16 : 0)
    );
  };
  const labels = options.map((at) => {
    const u = b.units.find((p) => p.at === at);
    if (u.hidden) return { at, gain: king.movement ? 0 : 1 };
    const movement = g.mobility(b, u);
    const reward = !b.used?.includes('pilferGuard') && (u.shield || (!king.shield && u.kind === 'pawn'));
    return { at, gain: score(g.legal(b, { ...king, movement })) - score(before) + (reward ? 9 : 0) };
  });
  const best = rank(labels, (u) => u.gain);
  return best.gain > 0 ? best.at : undefined;
}
function play(g, r, preview = false) {
  const b = r.battle;
  // Follow only the move offered by the same mission guide available in the UI.
  const tip = g.getawayMove(b);
  if (tip) return { from: tip.from, to: tip.to };
  for (const card of ['heal', 'blast']) {
    if (card === 'heal' && r.relics.includes('armor')) continue;
    if (r.hand.includes(card) && !g.cardBlock(b, card)) return { card };
  }
  const options = g.powerTargets(b);
  // Sanctuary sets a shield rather than stacking charges. Protect the
  // largest exposed cluster, favouring the captain in a tie. Save a charge
  // while the entire flock is protected.
  if (b.spec.hero === 4 && options.length) {
    const exposed = b.units.filter((p) => !p.enemy && !p.shield);
    const row = (n) => Math.floor(n / b.w);
    let best = 0;
    let target;
    for (const n of options) {
      const group = exposed.filter(
        (p) => Math.abs(row(p.at) - row(n)) <= 1 && Math.abs((p.at % b.w) - (n % b.w)) <= 1,
      );
      const score = group.length * 2 + Number(group.some((p) => p.id === b.leader));
      if (score > best) {
        best = score;
        target = n;
      }
    }
    if (target !== undefined) return { power: target };
  } else {
    const at = b.spec.hero === 5 ? pilfer(g, b, options) : options[0];
    if (at !== undefined) return { power: at };
  }
  const { goal } = b.spec;
  const enemies = b.units.filter((p) => p.enemy);
  const risk = new Set(enemies.filter((p) => !p.hidden).flatMap((p) => g.legal(b, p)));
  const flags = goal === 'hold' || goal === 'turf';
  const destinations =
    goal === 'heist' && b.collected < 3 ? b.bread : goal === 'clear' ? enemies.map((p) => p.at) : b.targets;
  const row = (n) => Math.floor(n / b.w);
  const distance = (a, c) => Math.max(Math.abs((a % b.w) - (c % b.w)), Math.abs(row(a) - row(c)));
  const nearest = (n) => Math.min(...destinations.map((t) => distance(n, t)));
  const value = { pawn: 1, bishop: 3, knight: 4, rook: 5, queen: 7, king: 2 };
  let score = flags ? 0 : -Infinity;
  let best = { pass: true };
  for (const p of b.units.filter((p) => !p.enemy)) {
    const from = p.at;
    const leader = p.id === b.leader;
    const forecasts = preview ? g.scout(b, from).forecasts : null;
    const cost = (n) => 9 * Number(b.danger.includes(n)) + (leader ? 10 : 5) * Number(risk.has(n));
    for (const to of g.moves(b, from)) {
      const victim = enemies.find((u) => u.at === to);
      let points = (cost(from) * 0.65 - cost(to)) * (p.shield ? 0.3 : 1);
      if (victim) points += (victim.shield ? 6 : 11) + (victim.hidden ? 0 : value[victim.kind]);
      if (p.kind === 'knight' && (p.evo === 'stampede' || b.spec.relics.includes('shock')))
        points += 7 * enemies.filter((u) => distance(u.at, to) === 1).length;
      if (flags) {
        const weight = goal === 'hold' ? 22 : b.limit - b.turn < 2 ? 36 : 11;
        points += weight * (Number(b.targets.includes(to)) - Number(b.targets.includes(from)));
      } else if (goal === 'escort') {
        if (leader) points += (b.targets.includes(to) ? 60 : 0) + 10 * (row(from) - row(to));
      } else if (destinations.includes(to)) points += goal === 'heist' ? 24 : 29;
      if (destinations.length && goal !== 'escort') points += nearest(from) - nearest(to);
      if (forecasts) {
        // Same information as Preview. Never simulate the AI response here.
        const f = forecasts[to];
        if (f.terminal) points -= 2000;
        else if (f.counter) points -= 70;
        else if (f.loss) points -= 6;
        if (leader && goal !== 'survive' && goal !== 'frenzy') {
          points -= (p.hp <= 1 && !p.shield ? 48 : 5) * f.attackers.length;
        }
      }
      if (points > score || (best.pass && points === score)) {
        score = points;
        best = { from, to };
      }
    }
  }
  return best;
}
module.exports = { lane, gate, draft, buy, upgrade, play };
