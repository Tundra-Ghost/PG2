import { stormDeal } from './thunder';
import { rushWon } from './victory';
import { bonusProgress } from './bonus';
import type { Satchel } from './laundry/ledger';
import { projectOffer } from './winterLights';
import { itinerary } from './itinerary';
import {
  remember,
  type RivalHistory,
  challenges,
  destinies,
  events,
  rivals,
  vault,
  type Payment,
  type Winter,
} from './winter';
import type { Rule } from './hand';
import { startBattle } from './battle';
import { cards, districts, evolutions, goals, modes, relics, stops, mutations, cursed } from './lore';
import type { Battle, Unit, Goal, Kind, Spec, Relic } from './types';
export type Mode = keyof typeof modes;
export type Card = keyof typeof cards;
export type NodeKind = Goal | keyof typeof stops;
export type Stop = {
  kind: NodeKind;
  title: string;
  id: string;
  elite: boolean;
  fugitive?: boolean;
  challenge?: number;
  event?: number;
  rival?: number;
};
export type Meta = {
  wins: number;
  clears: number;
  best: number;
  feathers: number;
  daily: string;
  endings: string[];
  roster: number[];
  secrets?: number;
  seen?: string[];
  detours?: number[];
  challenges?: number[];
  rivalHistory?: Partial<Record<number, RivalHistory>>;
  lastRival?: number;
  letters?: number[];
  laundry?: true;
  washBook?: Satchel;
};
export const blank = (): Meta => ({
  wins: 0,
  clears: 0,
  best: 0,
  feathers: 0,
  daily: '',
  endings: [],
  roster: [0, 1],
});
export type Run = {
  lastTurn?: { battle: Battle; hand: Card[] };
  minutesSpent?: number[];
  draft?: Rule[];
  cinema?: { index: number; beat: number };
  winter?: Winter;
  verdict?: number;
  mode: Mode;
  seed: number;
  date: string;
  hero: number;
  difficulty: number;
  chapter: number;
  step: number;
  path: number[];
  choice: number;
  phase:
    | 'intro'
    | 'map'
    | 'fight'
    | 'shop'
    | 'loot'
    | 'lost'
    | 'defeated'
    | 'ending'
    | 'victory'
    | 'duel'
    | 'decision';
  squad: Unit[];
  injured: string[];
  nextId: number;
  life: number;
  crumbs: number;
  relics: Relic[];
  hand: Card[];
  wins: number;
  battle?: Battle;
  wager: boolean;
  receipt: string;
  contracts: number;
  spent: string[];
  blessings: number;
  bestCombo: number;
  finish?: number;
  clock?: number;
  elapsed: number;
};
export const dateKey = () => new Date().toISOString().slice(0, 10);
export function hash(text: string) {
  let n = 2166136261;
  for (const c of text) n = Math.imul(n ^ c.charCodeAt(0), 16777619);
  n = Math.imul(n ^ (n >>> 16), 0x7feb352d);
  return (n ^ (n >>> 15)) >>> 0;
}
function sample<T>(list: T[], tag: string, count: number) {
  const pool = list.slice(),
    out: T[] = [];
  while (pool.length && out.length < count) out.push(...pool.splice(hash(tag + out.length) % pool.length, 1));
  return out;
}
const classes: Kind[][] = [
  ['knight', 'bishop'],
  ['rook', 'pawn'],
  ['bishop', 'bishop'],
  ['knight', 'pawn'],
  ['rook', 'bishop'],
  ['knight', 'knight'],
  ['rook', 'rook'],
  ['queen', 'pawn'],
];
export function fresh(
  mode: Mode,
  hero = 0,
  difficulty = 0,
  seed = Math.floor(Math.random() * 2147483647),
  date = dateKey(),
  formation = 0,
  meta = blank(),
): Run {
  if (mode === 'daily') {
    seed = hash(date);
    hero = seed % 8;
    difficulty = 0;
    formation = 0;
  }
  const kinds: Kind[] = [
    'king',
    'pawn',
    'pawn',
    ...(formation === 1
      ? classes[5]
      : formation === 2
        ? classes[4]
        : formation === 3
          ? classes[2]
          : formation === 4
            ? classes[6]
            : classes[hero]),
  ];
  return {
    mode,
    ...(mode === 'campaign'
      ? {
          winter: {
            itineraryVersion: 2 as const,
            marketVersion: 2 as const,
            servicesVersion: 2 as const,
            lights: [],
            bossVersion: 2 as const,
            route: [0, -1, 2, -1, 4, 5],
            secrets: [],
            elites: [],
            allies: [],
            foes: [],
            thief: false,
            vault: vault.filter((v) => v.unlocked(meta)).map((v) => v.id),
          },
        }
      : {}),
    seed,
    date,
    hero,
    difficulty,
    chapter: 0,
    step: 0,
    path: [],
    choice: 0,
    phase: 'intro',
    squad: kinds.map((kind, i) => ({ id: 'p' + i, kind, xp: 0 })),
    injured: [],
    nextId: 5,
    life: 4 - difficulty,
    crumbs: 35,
    relics: [],
    hand: ['heal'],
    wins: 0,
    wager: false,
    receipt: '',
    contracts: 0,
    spent: [],
    blessings: 0,
    bestCombo: 0,
    elapsed: 0,
  };
}
export function district(r: Run) {
  if (r.mode === 'sandbox') return r.battle?.spec.district ?? 0;
  if (r.mode === 'daily' || r.mode === 'blitz') return r.seed % 6;
  if (r.winter && r.mode === 'campaign') {
    if (r.winter.detour) return r.winter.detour;
    const d = r.winter.route[r.chapter];
    return d >= 0 ? d : r.chapter;
  }
  // Keep the opener and finale fixed. The city between them changes each run.
  return [0, ...sample([1, 2, 3, 4], String(r.seed + Math.floor(r.chapter / 6)), 4), 5][r.chapter % 6];
}
const routes = Object.keys(goals).filter((k) => k !== 'boss') as Goal[];
// A continuous cycle of five services makes all five reachable by the third
// district. The two stalls are spaced apart. Avoid starting at the one
// cashless pair so both the opening and final district have a relic store.
function servicePair(r: Run) {
  const tag = r.seed + ':roost-shops:';
  const [a, b] = sample<keyof typeof stops>(['bakery', 'market'], tag + 'stall', 2);
  const [c, d, e] = sample<keyof typeof stops>(['alley', 'nest', 'fountain'], tag + 'service', 3);
  const cycle = [a, c, b, d, e];
  const offset = ([0, 1, 2, 4][hash(tag + 'phase') % 4] + r.chapter * 2) % 5;
  return [cycle[offset], cycle[(offset + 1) % 5]];
}

export function route(r: Run): Stop[][] {
  const w = r.winter;
  const d = district(r);
  const tag = r.seed + '-' + r.chapter + (w ? '-' + d : '');
  if (w?.detour) {
    const pairs: Goal[][] =
      d === 8
        ? [['hold', 'heist'], ['hunt', 'survive'], ['boss']]
        : [['escort', 'frenzy'], ['clear', 'turf'], ['boss']];
    return pairs.map((row, i) =>
      row.map((kind, j) => ({
        id: tag + '-' + i + '-' + j,
        kind,
        elite: i === 1,
        title: kind === 'boss' ? districts[d][1] : goals[kind][0],
      })),
    );
  }
  const wheel = sample(routes, tag, 8);
  const forks =
    w?.itineraryVersion === 2
      ? itinerary(r.chapter, wheel, sample(routes, tag + ':first', 8), sample(routes, tag + ':second', 8))
      : undefined;
  const shops = sample(Object.keys(stops) as (keyof typeof stops)[], tag, 7);
  // One letter per rest row. The other lane always includes a chance
  // to sacrifice a bird before the end of each district.
  const services =
    w?.servicesVersion === 2
      ? servicePair(r)
      : w
        ? sample<keyof typeof stops>(['bakery', 'market', 'fountain', 'nest', 'alley'], tag, 2)
        : [];
  if (w) services.splice(1, 0, 'statue');
  const letters = w
    ? sample(
        events.map((_, i) => i),
        r.seed + '-winter',
        18,
      )
    : [];
  const rivalAt = (i: number) => ((r.seed % 3) + r.chapter + Math.floor((i - 2) / 4)) % 3;
  let fight = 0,
    shop = 0;
  return Array.from({ length: 13 }, (_, i) => {
    const pair: NodeKind[] =
      i === 12
        ? ['boss']
        : [2, 6, 10].includes(i)
          ? w
            ? [services[shop++], 'mystery']
            : [shops[shop++], shops[shop++]]
          : (forks?.[fight] ?? [wheel[fight % 8], wheel[(fight + 3) % 8]]);
    if (pair[0] in goals) fight++;
    if (!forks && !r.chapter && !i && r.mode === 'campaign') {
      pair[0] = 'hunt';
      pair[1] = 'heist';
    }
    const challenge = w && (i === 3 || i === 9) ? r.chapter * 2 + Number(i === 9) : undefined;
    if (!forks && challenge !== undefined) {
      pair[1] = challenges[challenge].goal;
      if (pair[0] === pair[1]) pair[0] = wheel[(fight + 1) % 8];
    }
    return pair.map((kind, j) => {
      const id = tag + '-' + i + '-' + j;
      if (w && kind === 'mystery') {
        const event = letters[r.chapter * 3 + (i - 2) / 4];
        return { id, kind, event, title: events[event].title, rival: rivalAt(i), elite: false };
      }
      if (j === 1 && challenge !== undefined)
        return { id, kind, challenge, rival: rivalAt(i), title: challenges[challenge].title, elite: true };
      if (w && i === 11 && j === 1) {
        const rival = rivalAt(i);
        return { id, kind, rival, title: rivals[rival].name + '’s watch', elite: false };
      }
      const fugitive =
        r.mode === 'campaign' && (r.contracts > 0 || (!!w && r.chapter === 5)) && i === 8 && j === 1;
      if (fugitive)
        return {
          id: tag + '-' + i + '-' + j,
          kind: 'hunt' as Goal,
          title: 'The silver thief',
          elite: true,
          fugitive,
        };
      const elite = !w && j === 1 && kind in goals && i > 1 && hash(tag + i) % 3 !== 0;
      const title =
        kind === 'boss'
          ? districts[district(r)][1]
          : kind in stops
            ? stops[kind as keyof typeof stops][0]
            : goals[kind as Goal][0];
      return { id: tag + '-' + i + '-' + j, kind, elite, title };
    });
  });
}
export function stop(r: Run) {
  return route(r)[r.step][r.choice];
}
export const deploy = (r: Run) => r.squad.filter((p) => !r.injured.includes(p.id));
export function spec(r: Run): Spec {
  const node = stop(r);
  const rival = node.rival;
  const aid = rival !== undefined && r.winter?.allies.includes(rival) ? rivals[rival].gift : undefined;
  const revenge = rival !== undefined && r.winter?.foes.includes(rival);
  return {
    seed: hash(node.id),
    district: district(r),
    level: Math.min(60, r.wins + 1),
    difficulty:
      Number(!!revenge) +
      Math.min(3, r.difficulty + Math.floor(r.wins / 20) * (r.mode === 'endless' ? 1 : 0)),
    goal: node.kind as Goal,
    ...(r.mode === 'campaign' ? { material: true as const } : {}),
    ...(r.mode === 'campaign' && node.kind !== 'boss' ? { crossfire: true as const } : {}),
    ...(r.mode === 'campaign' && node.kind === 'turf' ? { flagRush: true as const } : {}),
    ...(r.mode === 'campaign' && node.kind === 'boss' && r.winter?.bossVersion === 2
      ? { bossVersion: 2 as const }
      : {}),
    elite: node.elite,
    hero: r.hero,
    units: deploy(r),
    finish: r.finish,
    fugitive: node.fugitive,
    relics: aid && !r.relics.includes(aid) ? [...r.relics, aid] : r.relics,
    blitz: r.mode === 'blitz',
  };
}
// Reserve on the approach. Charge the wallet and seal the power into the
// opening in one save, whether the player sees, skips or resumes the duel.
export const courierPrice = (r: Run) => 50 + 30 * r.chapter;
export function courierOffer(r: Run) {
  if (
    r.mode !== 'campaign' ||
    r.winter?.marketVersion !== 2 ||
    (r.phase !== 'map' && r.phase !== 'duel') ||
    stop(r).kind !== 'boss' ||
    r.winter.chargedDistricts?.includes(district(r))
  )
    return;
  const price = courierPrice(r);
  const affordable = r.crumbs >= price;
  const reserved = affordable && !!r.winter.chargeReserved;
  return { price, affordable, reserved, after: r.crumbs - (reserved ? price : 0) };
}
export function reserveCharge(r: Run, selected: boolean): Run {
  const offer = courierOffer(r);
  if (!r.winter || r.phase !== 'map' || !offer || (selected && !offer.affordable)) return r;
  return { ...r, winter: { ...r.winter, chargeReserved: selected } };
}

export function launch(r: Run, s = spec(r)): Run {
  const offer =
    r.phase === 'duel' && s.goal === 'boss' && s.district === district(r) ? courierOffer(r) : undefined;
  const paid = offer?.reserved;
  const winter = r.winter?.chargeReserved
    ? {
        ...r.winter,
        chargeReserved: undefined,
        chargedDistricts: paid
          ? [...(r.winter.chargedDistricts ?? []), s.district]
          : r.winter.chargedDistricts,
      }
    : r.winter;
  return {
    ...r,
    winter,
    // A stake authorizes one table. Older saves can still have the bit
    // set on their loss screen. Retrying must never place a second bet.
    wager: r.phase === 'lost' ? false : r.wager,
    crumbs: offer?.after ?? r.crumbs,
    lastTurn: undefined,
    battle: startBattle(paid ? { ...s, courierCharge: true } : s),
    draft: [],
    phase: 'fight',
    receipt: '',
    clock: s.blitz ? 12 : undefined,
  };
}
export function enter(r: Run): Run {
  const node = stop(r);
  if (node.kind in stops) return { ...r, phase: 'shop', receipt: '', wager: false, spent: [] };
  if (node.kind === 'boss') return { ...r, phase: 'duel' };
  return launch(r);
}
export function next(r: Run): Run {
  if (r.step === (r.winter?.detour ? 2 : 12)) {
    if (r.winter && finale(r))
      return {
        ...r,
        phase: 'decision',
        battle: undefined,
        winter: { ...r.winter, council: true },
        receipt: '',
      };
    return { ...r, phase: 'ending', battle: undefined };
  }
  const summit = r.winter && finale(r) && r.step === 11 && detours(r.winter).length > 0;
  return {
    ...r,
    phase: summit ? 'decision' : 'map',
    step: r.step + 1,
    choice: 0,
    path: [...r.path, r.choice],
    battle: undefined,
    spent: [],
    wager: false,
    receipt: '',
  };
}
export function finale(r: Run) {
  if (r.mode === 'endless' || r.winter?.detour) return false;
  return r.mode !== 'campaign' || r.chapter === 5;
}
function advance(r: Run): Run {
  return {
    ...r,
    chapter: r.chapter + 1,
    step: 0,
    choice: 0,
    path: [],
    wager: false,
    phase: 'intro',
    injured: [],
    life: Math.min(6, r.life + 1),
    receipt: '',
  };
}

function detours(w: Winter) {
  return ([8, 9] as const).filter(
    (d) => !w.secrets.includes(d) && (d === 8 ? w.thief : w.elites.length >= 3),
  );
}

export function journey(r: Run): Run {
  if (finale(r)) return { ...r, phase: 'victory' };
  const w = r.winter;
  if (!w) return advance(r);
  // A detour is nested inside the current chapter. Restore its previous route,
  // not a second chapter increment or a second healing bonus.
  const back: Run = w.detour
    ? {
        ...r,
        step: 12,
        path: w.returnPath ?? [],
        choice: 0,
        wager: false,
        winter: { ...w, detour: undefined, returnPath: undefined },
      }
    : r;
  if (detours(w).length || w.route[r.chapter + 1] === -1) return { ...back, phase: 'decision' };
  return finale(back) ? { ...back, phase: 'map' } : advance(back);
}

export type GateChoice = {
  id: string;
  title: string;
  detail: string;
  district?: number;
  secret?: boolean;
  blocked?: string;
  verdict?: number;
};
export function choices(r: Run): GateChoice[] {
  const w = r.winter;
  if (!w || r.phase !== 'decision') return [];
  if (w.council) {
    const locks = [
      '',
      '',
      w.allies.length >= 2 ? '' : 'Keep two alliances',
      r.blessings >= 2 ? '' : 'Make two sacrifices at statues',
      w.secrets.length === 2 ? '' : 'Free both secret districts',
    ];
    return destinies.map(([title, detail], i) => ({
      id: 'crown-' + i,
      title,
      detail,
      verdict: i,
      blocked: locks[i],
    }));
  }
  const next = r.chapter === 5 ? 5 : w.route[r.chapter + 1];
  const gates = next === -1 ? (r.chapter === 0 ? [1, 6] : [3, 7]) : [next];
  const roads: GateChoice[] = gates.map((d) => ({
    id: 'road-' + d,
    title: districts[d][0],
    district: d,
    detail: finale(r) ? 'Face the Black Crown. All remaining detours close.' : districts[d][2],
  }));
  for (const d of detours(w))
    roads.push({
      id: 'secret-' + d,
      title: districts[d][0],
      district: d,
      secret: true,
      detail: districts[d][2],
    });
  return roads;
}
export function decide(r: Run, meta: Meta, id: string): [Run, Meta] {
  const w = r.winter;
  const picked = choices(r).find((x) => x.id === id);
  if (!w || !picked || picked.blocked) return [r, meta];
  if (picked.verdict !== undefined) {
    const verdict = picked.verdict;
    const endings = Array.from(new Set([...meta.endings, destinies[verdict][0]]));
    return [
      { ...r, phase: 'ending', verdict, winter: { ...w, council: false } },
      { ...meta, endings, clears: meta.clears + 1 },
    ];
  }
  const d = picked.district!;
  if (d === 8 || d === 9)
    return [
      {
        ...r,
        phase: 'intro',
        step: 0,
        path: [],
        choice: 0,
        wager: false,
        receipt: '',
        winter: { ...w, detour: d, returnPath: r.path },
      },
      meta,
    ];
  if (finale(r)) return [{ ...r, phase: 'map' }, meta];
  const route = w.route.slice();
  route[r.chapter + 1] = d;
  return [advance({ ...r, winter: { ...w, route } }), meta];
}
export function ending(r: Run) {
  if (r.winter) return r.verdict === undefined ? 'The Winter Crown' : destinies[r.verdict][0];
  if (r.contracts >= 6 && r.blessings > 0) return 'The secret parliament';
  if (!r.blessings) return 'No bird left behind';
  return 'Keeper of the six tables';
}

/** Surface the actual stakes before a commitment. Extra objectives never
 * invalidate a regular victory. */
export function note(r: Run): string {
  if (!r.winter) return '';
  const node = stop(r);
  const rival = node.rival;
  if (node.event !== undefined) return rivals[rival!].name + ' · ' + events[node.event].scene;
  if (node.fugitive)
    return r.winter.thief
      ? 'The Aviary key is already yours.'
      : 'Win to open the Forgotten Aviary at the next gate.';
  if (node.kind === 'statue') return 'Two sacrifices open the Empty Sky ending.';
  if (rival === undefined) return '';
  const { gift, name } = rivals[rival];
  const aid = r.winter.allies.includes(rival);
  const enemy = r.winter.foes.includes(rival);
  const message = aid
    ? name +
      ' lends ' +
      relics[gift][0] +
      ' for this battle' +
      (r.relics.includes(gift) ? ' (already owned, +15 crumbs instead).' : '.')
    : enemy
      ? name + ' takes revenge · +1 difficulty, +20 crumbs on victory.'
      : name + ' is neutral.';
  if (node.challenge === undefined) return message;
  const c = challenges[node.challenge];
  return (
    message +
    ' Bonus · ' +
    c.task +
    ' +' +
    c.crumbs +
    ' crumbs & 3 feathers.' +
    (r.winter.elites.length < 3 ? ' ' + r.winter.elites.length + '/3 for the Belfry.' : '')
  );
}
export function settle(r: Run, meta: Meta): [Run, Meta] {
  const b = r.battle!;
  if (r.phase !== 'fight' || !['won', 'lost'].includes(b.phase)) return [r, meta];
  const won = b.phase === 'won',
    free = r.mode === 'sandbox';
  const failed = r.wager && (!won || b.casualties.length > 0);
  const pay = won
    ? Math.max(0, 12 + (b.spec.elite ? 18 : 0) + (b.spec.goal === 'boss' ? 28 : 0) + b.earned) *
      (r.wager && !failed ? 2 : 1)
    : 0;
  const penalty = failed ? Math.floor(r.crumbs / 2) : 0;
  const life = r.life - Number(!won);
  const squad = r.squad.map((p) => ({ ...p, xp: p.xp + (won ? (b.xp[p.id] ?? 0) : 0) }));
  const injured = won
    ? b.casualties
        .filter((id) => squad.some((p) => p.id === id && p.kind !== 'king'))
        .slice(0, Math.max(0, squad.length - 5))
    : [];
  const wins = r.wins + Number(won);
  const end = b.spec.goal === 'boss' && won && finale(r);
  const result: Run = {
    ...r,
    wins,
    lastTurn: undefined,
    life,
    injured,
    squad,
    wager: false,
    crumbs: r.crumbs + pay - penalty,
    bestCombo: Math.max(r.bestCombo, b.combo),
    contracts: r.contracts + Number(won && r.wager && !failed),
    phase: free ? (won ? 'victory' : 'defeated') : won ? 'loot' : life > 0 ? 'lost' : 'defeated',
    receipt: [
      rushWon(b) && 'All three flags · won ' + (b.limit - b.turn + 1) + (b.turn === b.limit ? ' turn early' : ' turns early'),
      pay && '+' + pay + ' crumbs',
      failed ? 'Wager lost · −' + penalty + ' crumbs' : r.wager ? 'Wager won' : '',
      injured.length && injured.length + ' resting',
    ]
      .filter(Boolean)
      .join('  ·  '),
  };
  const rival = r.winter && r.mode === 'campaign' ? stop(r).rival : undefined;
  const history = rival !== undefined ? remember(meta, rival, won ? 'win' : 'loss') : meta;
  if (free || !won) return [result, history];
  const update = {
    ...history,
    secrets: (meta.secrets ?? 0) + Number(!!b.spec.fugitive),
    wins: meta.wins + 1,
    best: Math.max(wins, meta.best),
    feathers: meta.feathers + (b.spec.elite ? 3 : 1),
    roster: [...meta.roster],
  };
  if (r.winter) {
    const w = r.winter;
    const node = stop(r);
    const current = { ...w };
    result.winter = current;
    if (b.spec.fugitive && !w.thief) {
      current.thief = true;
      result.receipt += ' · Aviary key found';
    }
    if (node.rival !== undefined) {
      const { name, gift } = rivals[node.rival];
      const aid = w.allies.includes(node.rival);
      const bonus = w.foes.includes(node.rival) ? 20 : aid && r.relics.includes(gift) ? 15 : 0;
      if (bonus) {
        result.crumbs += bonus;
        result.receipt += ' · ' + name + ' +' + bonus;
      }
    }
    if (node.challenge !== undefined) {
      const c = challenges[node.challenge];
      const progress = bonusProgress(c, b);
      if (progress.ok) {
        current.elites = [...w.elites, node.challenge];
        result.crumbs += c.crumbs;
        update.feathers += 3;
        update.challenges = Array.from(new Set([...(meta.challenges ?? []), node.challenge]));
        result.receipt += ' · ' + c.title + ' +' + c.crumbs + ' crumbs, +3 feathers';
        if (current.elites.length === 3) result.receipt += ' · Belfry key found';
      } else result.receipt += ' · ' + c.title + ' bonus missed · ' + progress.label;
    }
    if (w.detour && b.spec.goal === 'boss') {
      current.secrets = [...w.secrets, w.detour];
      update.detours = Array.from(new Set([...(meta.detours ?? []), w.detour]));
      result.receipt += ' · ' + districts[w.detour][0] + ' freed';
    }
  }
  if (b.spec.fugitive) result.receipt += ' · Moonstone finish unlocked';
  if (b.spec.goal === 'boss') {
    const unlock = [4, 3, 5, 7, 2, 6, 3, 7][b.spec.district];
    if (unlock !== undefined && !update.roster.includes(unlock)) {
      update.roster.push(unlock);
      result.receipt += ' · Captain unlocked';
    }
  }
  if (end && r.mode === 'campaign' && !r.winter) {
    update.clears++;
    update.endings = Array.from(new Set([...meta.endings, ending(result)]));
  }
  if (end && r.mode === 'daily') update.daily = r.date;
  return [result, update];
}
export function canEvolve(p: Unit) {
  return !!evolutions[p.kind] && !p.evo && p.xp >= 6;
}
export function evolve(r: Run, id: string, evo: string): Run {
  const p = r.squad.find((u) => u.id === id);
  if (r.phase === 'fight' || !p || !canEvolve(p) || !evolutions[p.kind]?.includes(evo)) return r;
  return { ...r, squad: r.squad.map((u) => (u === p ? { ...u, evo } : u)) };
}
export function canMutate(p: Unit) {
  return !!p.evo && !p.mutation && p.xp >= 14 && !!mutations[p.evo]?.length;
}
export function canUpgrade(p: Unit) {
  return canEvolve(p) || canMutate(p);
}
export function mutate(r: Run, id: string, mutation: string): Run {
  const p = r.squad.find((u) => u.id === id);
  if (r.phase === 'fight' || !p || !canMutate(p) || !mutations[p.evo!].includes(mutation)) return r;
  return { ...r, squad: r.squad.map((u) => (u === p ? { ...u, mutation } : u)) };
}
export const cleanseCost = 65;
export function canCleanse(r: Run) {
  return (
    !!r.winter &&
    !['fight', 'lost', 'defeated', 'victory'].includes(r.phase) &&
    r.winter.cleansedAt !== r.chapter &&
    r.crumbs >= cleanseCost
  );
}
export function cleanse(r: Run, key: Relic): Run {
  if (!canCleanse(r) || !r.winter || !cursed.includes(key) || !r.relics.includes(key)) return r;
  return {
    ...r,
    winter: { ...r.winter, cleansedAt: r.chapter },
    relics: r.relics.filter((k) => k !== key),
    crumbs: r.crumbs - cleanseCost,
  };
}
export type Deal = {
  id: string;
  art?: Card;
  title: string;
  desc: string;
  cost: number;
  blocked?: string;
  apply: (r: Run) => Run;
};
export function gainsXP(unit: Unit) {
  return (
    !unit.mutation && unit.xp < 14 && !!evolutions[unit.kind] && (!unit.evo || !!mutations[unit.evo]?.length)
  );
}

// Free exchanges are sidegrades. Trade just one duplicate and always show
// the exact outgoing and incoming cards before the player commits.
function cardDetails(r: Run, id: Card) {
  return id === 'blast' && r.mode === 'campaign' ? stormDeal : cards[id][1];
}
function exchange(r: Run, incoming?: Card) {
  const count = (k: Card) => r.hand.filter((x) => x === k).length;
  const outgoing = (['heal', 'time', 'blast'] as Card[]).sort((a, b) => count(b) - count(a))[0];
  const target =
    incoming ??
    (outgoing === 'time' ? 'heal' : outgoing === 'heal' || count('time') <= count('heal') ? 'time' : 'heal');
  if (outgoing === target || count(outgoing) < 2 || (incoming && count(outgoing) <= count(target))) return;
  // At 3 vs 2, repeated swaps would just alternate the same hand forever.
  // Sell one duplicate instead. The ordinary cash award still pays more.
  if (!incoming && count(outgoing) - count(target) < 2) {
    return {
      art: outgoing,
      title: 'Sell a spare ' + cards[outgoing][0],
      desc: 'Trade one of your ' + count(outgoing) + ' copies for 12 crumbs and open a hand slot.',
      apply: (x: Run) => {
        const hand = x.hand.slice();
        hand.splice(hand.indexOf(outgoing), 1);
        return { ...x, hand, crumbs: x.crumbs + 12 };
      },
    };
  }
  return {
    art: target,
    title: 'Swap for ' + cards[target][0],
    desc: 'Trade one of your ' + count(outgoing) + ' ' + cards[outgoing][0] + ' cards. ' + cardDetails(r, target),
    apply: (x: Run) => {
      const hand = x.hand.slice();
      hand[hand.indexOf(outgoing)] = target;
      return { ...x, hand };
    },
  };
}
function eventReward(r: Run, value: Payment, tag: string): Pick<Deal, 'cost' | 'desc' | 'apply'> {
  const cash = (amount: number) => ({
    cost: 0,
    desc: '+' + amount + ' crumbs.',
    apply: (x: Run) => ({ ...x, crumbs: x.crumbs + amount }),
  });
  const train = (xp: number, cost = 0, rest = false) => ({
    cost,
    desc: (rest ? 'Heal all injuries. ' : '') + '+' + xp + ' XP per bird.',
    apply: (x: Run) => ({
      ...x,
      injured: rest ? [] : x.injured,
      squad: x.squad.map((p) => ({ ...p, xp: p.xp + xp })),
    }),
  });
  if (r.winter?.servicesVersion === 2 && !r.squad.some(gainsXP)) {
    if (
      (value === 'field' && !r.injured.length) ||
      value === 'train' ||
      value === 'tithe' ||
      (r.life >= 6 && (value === 'meal' || value === 'wind'))
    ) {
      return cash(value === 'tithe' ? 40 : 15);
    }
  }
  switch (value) {
    case 'field':
      return train(1, 0, true);
    case 'train':
      return train(2);
    case 'meal':
      return r.life >= 6
        ? train(3, 12)
        : { cost: 12, desc: 'Recover one life.', apply: (x) => ({ ...x, life: x.life + 1 }) };
    case 'wind':
      return r.life >= 6
        ? train(2)
        : { cost: 0, desc: 'Recover one life.', apply: (x) => ({ ...x, life: x.life + 1 }) };
    case 'map':
      return cash(22);
    case 'coin':
      return cash(65);
    case 'tithe':
      return train(4);
    case 'card': {
      if (r.hand.length >= 5) return cash(30);
      const k = sample<Card>(['time', 'blast', 'heal'], tag, 1)[0];
      return {
        cost: 0,
        desc: 'Take ' + cards[k][0] + '. ' + cardDetails(r, k),
        apply: (x) => ({ ...x, hand: [...x.hand, k] }),
      };
    }
    case 'curse': {
      const k = sample(
        cursed.filter((id) => !r.relics.includes(id)),
        tag,
        1,
      )[0];
      if (!k) return cash(75);
      return {
        cost: 0,
        desc: '+90 crumbs and a curse · ' + relics[k].join('. '),
        apply: (x) => ({ ...x, crumbs: x.crumbs + 90, relics: [...x.relics, k] }),
      };
    }
  }
}
function letterDeals(r: Run, node: Stop): Deal[] {
  if (r.spent.length) return [];
  const event = events[node.event!],
    rival = node.rival!;
  const { name, gift } = rivals[rival];
  return [event.offer, event.betray].map(([title, value], i) => {
    const reward = eventReward(r, value, node.id);
    const stake = i
      ? name + ' takes revenge (+1 difficulty, +20 crumbs on victory).'
      : name + ' allies with you (lends ' + relics[gift][0] + ').';
    return {
      id: i ? 'keep' : 'share',
      title,
      desc: reward.desc + ' ' + stake,
      cost: reward.cost,
      apply: (x) => {
        const w = x.winter!;
        const others = (ids: number[]) => ids.filter((id) => id !== rival);
        return {
          ...reward.apply(x),
          winter: {
            ...w,
            allies: [...others(w.allies), ...(i ? [] : [rival])],
            foes: [...others(w.foes), ...(i ? [rival] : [])],
          },
        };
      },
    };
  });
}
// The ordinary relic shelf restocks once per store. Cursed offers and
// supplies have their own slots, so neither consumes a paid relic slot.
export function relicShelf(r: Run) {
  if (r.phase !== 'shop' || r.winter?.marketVersion !== 2) return;
  const kind = stop(r).kind;
  if (kind !== 'market' && kind !== 'bakery') return;
  const bought = r.spent.filter(
    (id) => Object.prototype.hasOwnProperty.call(relics, id) && !cursed.includes(id as Relic),
  ).length;
  const base = kind === 'bakery' ? 45 : 60;
  return { bought, price: base + (bought ? 30 : 0), second: base + 30 };
}
export function deals(r: Run, focus: string): Deal[] {
  if (projectOffer(r)?.final) return [];
  const node = stop(r),
    tag = node.id;
  const unit = r.squad.find((p) => p.id === focus) ?? r.squad[1];
  const pool = (Object.keys(relics) as Relic[]).filter(
    (k) =>
      !r.relics.includes(k) &&
      !cursed.includes(k) &&
      (!r.winter || !vault.some((v) => v.id === k) || r.winter.vault.includes(k)),
  );
  const bargains = sample(
    cursed.filter((k) => !r.relics.includes(k)),
    tag,
    1,
  );
  const draw = sample(pool, tag, 3);
  const offers: Deal[] = [];
  const add = (
    id: string,
    title: string,
    desc: string,
    cost: number,
    apply: Deal['apply'],
    blocked?: string,
  ) => offers.push({ id, title, desc, cost, apply, blocked });
  function item(id: Relic | undefined, cost: number) {
    if (id)
      add(id, (cursed.includes(id) ? 'Cursed · ' : '') + relics[id][0], relics[id][1], cost, (x) => ({
        ...x,
        relics: [...x.relics, id],
      }));
  }
  function hire(kind: Kind, cost: number) {
    add(
      kind,
      'Recruit ' + kind,
      'Join the flock permanently.',
      cost,
      (x) => ({ ...x, nextId: x.nextId + 1, squad: [...x.squad, { id: 'p' + x.nextId, kind, xp: 0 }] }),
      r.squad.length >= 10 ? 'Flock full' : undefined,
    );
  }
  function card(id: Card, cost: number) {
    add(
      id,
      cards[id][0],
      cardDetails(r, id),
      cost,
      (x) => ({ ...x, hand: [...x.hand, id] }),
      r.hand.length >= 5 ? 'Hand full' : undefined,
    );
  }
  const practice = (cost: number) =>
    add(
      'train',
      'Train ' + unit.kind,
      'Give this piece 4 XP.',
      cost,
      (x) => ({ ...x, squad: x.squad.map((p) => (p.id === unit.id ? { ...p, xp: p.xp + 4 } : p)) }),
      unit.mutation || !evolutions[unit.kind] || unit.xp >= 14 ? 'Choose a growing piece' : undefined,
    );
  const life = (cost: number) =>
    add(
      'life',
      'Second wind',
      'Restore one life.',
      cost,
      (x) => ({ ...x, life: x.life + 1 }),
      r.life >= 6 ? 'Full lives' : undefined,
    );
  if (r.phase === 'loot') {
    if (r.winter && node.challenge !== undefined && bargains[0]) item(bargains[0], 0);
    if (r.battle?.spec.goal === 'boss' && r.squad.length < 10) {
      const kind: Kind = (
        ['rook', 'pawn', 'bishop', 'knight', 'bishop', 'queen', 'bishop', 'rook', 'knight', 'queen'] as Kind[]
      )[district(r)];
      add('ally', 'Recruit the guard', 'A veteran ' + kind + ' joins with 6 XP.', 0, (x) => ({
        ...x,
        nextId: x.nextId + 1,
        squad: [...x.squad, { id: 'p' + x.nextId, kind, xp: 6 }],
      }));
    }
    if (r.wins % 2 === 1 || node.elite || node.kind === 'boss') item(draw[0], 0);
    if (r.squad.length < 10 && !offers.some((o) => o.id === 'ally'))
      hire(sample<Kind>(['pawn', 'knight', 'rook', 'bishop'], tag, 1)[0], 0);
    if (r.hand.length < 5) card(sample<Card>(['time', 'blast', 'heal'], tag, 1)[0], 0);
    if (offers.length < 3 && r.life < 4) life(0);
    if (r.squad.length === 10 && r.hand.length === 5) {
      if (r.winter?.servicesVersion === 2 && !r.injured.length && !r.squad.some(gainsXP)) {
        const shift = exchange(r);
        if (shift && offers.length < 2) offers.push({ id: 'swap', cost: 0, ...shift });
      } else
        add('supply', 'Field hospital', 'Heal the injured and give everyone 1 XP.', 0, (x) => ({
          ...x,
          injured: [],
          squad: x.squad.map((p) => ({ ...p, xp: p.xp + 1 })),
        }));
    }
    add('cash', 'Pocket change', 'Bank 20 crumbs for later.', 0, (x) => ({ ...x, crumbs: x.crumbs + 20 }));
    return offers.slice(0, 3);
  }
  const shelf = relicShelf(r);
  function stock(price: number) {
    if (!shelf || shelf.bought < 2) item(draw[0], shelf?.price ?? price);
  }
  switch (node.kind) {
    case 'bakery':
      life(55);
      stock(45);
      card('blast', 22);
      card('time', 15);
      card('heal', 12);
      break;
    case 'nest':
      life(35);
      if (r.winter?.servicesVersion !== 2 || r.squad.some(gainsXP)) practice(14);
      else if (r.hand.length < 5) card('blast', 22);
      else {
        const shift = exchange(r, 'blast');
        if (shift) offers.push({ id: 'swap', cost: 22, ...shift });
        else {
          const free = exchange(r);
          if (free) offers.push({ id: 'swap', cost: 0, ...free });
        }
      }
      if (r.winter?.servicesVersion !== 2 || r.injured.length)
        add('rest', 'Tend wounds', 'Return all injured birds.', 0, (x) => ({ ...x, injured: [] }));
      break;
    case 'market':
      card('blast', 35);
      if (r.winter?.servicesVersion !== 2 || !r.spent.some((id) => cursed.includes(id as Relic)))
        item(bargains[0], 0);
      stock(60);
      hire('queen', 85);
      life(50);
      break;
    case 'fountain':
      for (const bet of [10, 30, 60])
        add('bet' + bet, 'Wager ' + bet, 'Even odds. Double your stake or lose it.', bet, (x) => ({
          ...x,
          crumbs: x.crumbs + (hash(tag + bet) % 2 ? bet * 2 : 0),
        }));
      break;
    case 'statue': {
      const gift = draw[0];
      add(
        'trade',
        'Offer ' + unit.kind,
        gift ? 'Receive ' + relics[gift][0] + ' · ' + relics[gift][1] : 'Receive 100 crumbs.',
        0,
        (x) => ({
          ...x,
          blessings: x.blessings + 1,
          squad: x.squad.filter((p) => p.id !== unit.id),
          injured: x.injured.filter((id) => id !== unit.id),
          relics: gift ? [...x.relics, gift] : x.relics,
          crumbs: x.crumbs + (gift ? 0 : 100),
        }),
        unit.kind === 'king' || deploy(r).length <= 5 ? 'Keep your king and five active pieces' : undefined,
      );
      break;
    }
    case 'alley':
      if (r.squad.length === 10)
        add(
          'retire',
          'Retire ' + unit.kind,
          'Release this piece and collect 25 crumbs.',
          0,
          (x) => ({
            ...x,
            crumbs: x.crumbs + 25,
            squad: x.squad.filter((p) => p.id !== unit.id),
            injured: x.injured.filter((id) => id !== unit.id),
          }),
          unit.kind === 'king' || deploy(r).length <= 5 ? 'Keep the king and five active birds' : undefined,
        );
      hire('rook', 30);
      hire('knight', 26);
      hire('bishop', 24);
      hire('pawn', 10);
      break;
    case 'mystery':
      if (r.winter) return letterDeals(r, node);
      add('keep', 'Break the seal', 'Keep 50 crumbs.', 0, (x) => ({ ...x, crumbs: x.crumbs + 50 }));
      add('share', 'Feed the alley', 'Your flock gains 3 XP each.', 0, (x) => ({
        ...x,
        squad: x.squad.map((p) => ({ ...p, xp: p.xp + 3 })),
      }));
      break;
  }
  return offers.filter((o) => !r.spent.includes(o.id));
}
export function buy(r: Run, focus: string, id: string) {
  if (!['loot', 'shop'].includes(r.phase)) return r;
  const d = deals(r, focus).find((o) => o.id === id);
  if (!d || d.blocked || d.cost > r.crumbs) return r;
  const paid = d.apply({ ...r, crumbs: r.crumbs - d.cost });
  if (r.phase === 'loot') return next(paid);
  const kind = stop(r).kind;
  const diff = paid.crumbs - r.crumbs;
  const signed = diff > 0 ? '+' + diff : '' + diff;
  const receipt =
    kind === 'fountain'
      ? (diff > 0 ? 'The fountain pays! ' : 'The fountain keeps it. ') + signed + ' crumbs'
      : d.title + ' · ' + (diff ? signed + ' crumbs' : 'Done');
  return { ...paid, spent: [...r.spent, id, ...(kind === 'mystery' ? ['share', 'keep'] : [])], receipt };
}

/** Commit a purchase and the letter it answers together, including on a
 * device that closes the game immediately afterwards. */
export function trade(r: Run, meta: Meta, focus: string, id: string): [Run, Meta] {
  const paid = buy(r, focus, id);
  if (paid !== r && r.winter && r.phase === 'shop') {
    const node = stop(r);
    if (node.event !== undefined && node.rival !== undefined)
      return [paid, remember(meta, node.rival, id === 'share' ? 'aid' : 'feud')];
  }
  return [paid, meta];
}
