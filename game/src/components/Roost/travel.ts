// A file can come from anywhere. Only this versioned, campaign-only format
// crosses the boundary. In particular we never replay a set of storage keys.
import { z } from 'zod';
import { validSlip } from './laundry';
import { combineBooks, pins, shifts } from './laundry/ledger';
import type { Archive, CampaignSlot } from './archive';
import { district, route, type Meta, type Run } from './campaign';
import { sequence } from './Chapter';
import { screenplay } from './Screenplay';
import { cards, evolutions, goals, mutations, relics, stops, traits } from './lore';
import { modifiers, offer } from './hand';
import { disaster } from './battle';
import { kingRequired } from './victory';
import { hazardSigils } from './sigils';
import type { Battle } from './types';
import type { RivalHistory } from './winter';

export const maxBytes = 512 * 1024;
const n = (max = 1000000000, min = 0) => z.int().min(min).max(max);
const count = n();
const word = z
  .string()
  .max(128)
  .refine((x) => !Object.prototype.hasOwnProperty.call(Object.prototype, x));
const line = z.string().max(1024);
const keys = <T extends object>(o: T) => z.enum(Object.keys(o) as (keyof T & string)[]);
const unique = <T>(xs: T[]) => new Set(xs).size === xs.length;
const id = z.string().regex(/^[@p]\d{1,6}$/);
const member = z.string().regex(/^p\d{1,6}$/);
const seed = n(0xffffffff);
const kind = z.enum(['king', 'queen', 'knight', 'rook', 'bishop', 'pawn']);
const unit = z.strictObject({
  id,
  kind,
  xp: count,
  evo: keys(traits).optional(),
  mutation: keys(traits).optional(),
});
const fighter = unit.extend({
  at: n(63),
  enemy: z.boolean(),
  hp: n(500, -500),
  maxHp: n(500, 1),
  shield: count.optional(),
  boss: z.boolean().optional(),
  temp: z.boolean().optional(),
  cooldown: n(100, -100).optional(),
  hidden: z.boolean().optional(),
  wokeOn: count.optional(),
  original: kind.optional(),
  charmedUntil: count.optional(),
  movement: kind.optional(),
});
const squad = unit
  .extend({ id: member })
  .refine(
    (u) =>
      (!u.evo || evolutions[u.kind]?.includes(u.evo)) &&
      (!u.mutation || (!!u.evo && mutations[u.evo]?.includes(u.mutation))),
  )
  .array()
  .min(2)
  .max(10)
  .refine((us) => us[0].kind === 'king' && unique(us.map((u) => u.id)));
const items = keys(relics).array().max(64);
const hand = keys(cards).array().max(8);
const hero = n(7);
const location = n(9);
const space = n(63);
const squares = space.array().max(128);
const picks = keys(modifiers).array().max(3).refine(unique);
const ids = id.array().max(128);
const extent = z.union([z.literal(4), z.literal(6), z.literal(8)]);
const spec = z.strictObject({
  seed,
  district: location,
  level: n(60),
  difficulty: n(4),
  goal: keys(goals),
  elite: z.boolean(),
  bossVersion: z.literal(2).optional(),
  hero,
  units: squad,
  relics: items,
  courierCharge: z.boolean().optional(),
  flagRush: z.literal(true).optional(),
  crossfire: z.literal(true).optional(),
  material: z.literal(true).optional(),
  blitz: z.boolean().optional(),
  size: extent.optional(),
  finish: count.optional(),
  fugitive: z.boolean().optional(),
});
const position = z
  .strictObject({
    openingSwap: z.tuple([member, member]).optional(),
    handVersion: z.literal(2).optional(),
    restitch: z.tuple([keys(modifiers), keys(modifiers)]).optional(),
    encore: z.literal(true).optional(),
    rules: picks.optional(),
    sheltered: z.boolean().optional(),
    bossPhase: z.union([z.literal(1), z.literal(2)]).optional(),
    bossPreview: line.optional(),
    awakening: z.enum(['pawn', 'knight']).optional(),
    roots: squares.optional(),
    delayed: squares.optional(),
    used: word.array().max(512).optional(),
    spec,
    w: extent,
    h: extent,
    units: fighter.array().max(64),
    holes: squares,
    bread: squares,
    targets: squares,
    danger: squares,
    terrain: z.record(
      z.string().regex(/^(?:[0-9]|[1-5][0-9]|6[0-3])$/),
      z.enum(['portal', 'grate', 'grave', 'wall']),
    ),
    turn: count,
    limit: count,
    meter: count,
    mayhem: count,
    power: count,
    phase: z.enum(['player', 'enemy', 'won', 'lost']),
    objective: line,
    progress: line,
    warning: line,
    log: line.array().max(256),
    kills: count,
    casualties: ids,
    deaths: z
      .strictObject({
        turn: count,
        seq: count,
        target: word,
        enemy: z.boolean(),
        at: space,
        source: line,
        reason: line,
      })
      .array()
      .max(256)
      .optional(),
    earned: count,
    xp: z.record(id, count),
    combo: count,
    fx: z
      .strictObject({ type: word, at: space, from: space.optional(), cue: word.optional(), impact: n(500, 1).optional() })
      .array()
      .max(512),
    seq: count,
    rng: seed,
    nextId: n(999999),
    roundKills: count,
    collected: count,
    held: count,
    bonus: count,
    revived: z.boolean(),
    fallen: fighter.array().max(256),
    crypt: fighter.array().max(256).optional(),
    leader: member,
    mark: id.optional(),
    ban: squares.optional(),
    hazard: keys(hazardSigils).optional(),
    lastTrain: count.optional(),
    storm: z.enum(disaster).optional(),
    royalUntil: count.optional(),
    charged: z.boolean().optional(),
    volley: count,
    usedCards: hand.optional(),
  })
  .refine((b: Battle) => {
    const squares = b.w * b.h;
    const all = [
      ...b.holes,
      ...b.bread,
      ...b.targets,
      ...b.danger,
      ...Object.keys(b.terrain).map(Number),
      ...(b.ban ?? []),
      ...(b.roots ?? []),
      ...(b.delayed ?? []),
      ...b.units.map((u) => u.at),
    ];
    return (
      (b.lastTrain === undefined || (b.spec.material && b.lastTrain <= b.turn)) &&
      all.every((i) => i < squares) &&
      unique(b.units.map((u) => u.at)) &&
      unique(b.units.map((u) => u.id)) &&
      (!kingRequired(b) ||
        b.phase === 'lost' ||
        b.phase === 'won' ||
        b.units.some((u) => u.id === b.leader && u.kind === 'king' && !u.enemy))
    );
  });
const rival = n(2);
const secret = z.union([z.literal(8), z.literal(9)]);
const chapter = n(5);
const path = n(2).array().max(12);
const winter = z.strictObject({
  itineraryVersion: z.literal(2).optional(),
  marketVersion: z.literal(2).optional(),
  servicesVersion: z.literal(2).optional(),
  laundry: z.strictObject({
    ticket: n(5, 2),
    punches: n(5, 2).array().max(4).refine(unique),
  }).optional(),
  lights: n(7).array().max(6).refine(unique).optional(),
  bossVersion: z.literal(2).optional(),
  chargeReserved: z.boolean().optional(),
  chargedDistricts: location.array().max(10).optional(),
  encores: location.array().max(10).optional(),
  route: z.tuple([
    z.literal(0),
    z.union([z.literal(-1), z.literal(1), z.literal(6)]),
    z.literal(2),
    z.union([z.literal(-1), z.literal(3), z.literal(7)]),
    z.literal(4),
    z.literal(5),
  ]),
  detour: secret.optional(),
  returnPath: path.optional(),
  secrets: secret.array().max(2),
  thief: z.boolean(),
  council: z.boolean().optional(),
  elites: n(11).array().max(12),
  allies: rival.array().max(3),
  foes: rival.array().max(3),
  cleansedAt: chapter.optional(),
  vault: items,
});
const run = z
  .strictObject({
    lastTurn: z.strictObject({ battle: position, hand }).optional(),
    minutesSpent: location.array().max(10).optional(),
    draft: picks.optional(),
    cinema: z.strictObject({ index: n(2), beat: n(128) }).optional(),
    winter: winter.optional(),
    verdict: n(4).optional(),
    mode: z.literal('campaign'),
    seed,
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    hero,
    difficulty: n(3),
    chapter,
    step: n(12),
    path,
    choice: n(2),
    phase: z.enum([
      'intro',
      'map',
      'fight',
      'shop',
      'loot',
      'lost',
      'defeated',
      'ending',
      'victory',
      'duel',
      'decision',
    ]),
    squad,
    injured: ids,
    nextId: n(999999),
    life: n(10),
    crumbs: count,
    relics: items,
    hand,
    wins: count,
    battle: position.optional(),
    wager: z.boolean(),
    receipt: line,
    contracts: count,
    spent: word.array().max(256),
    blessings: count,
    bestCombo: count,
    finish: count.optional(),
    clock: count.optional(),
    elapsed: count,
  })
  .refine((r: Run) => {
    const steps = route(r),
      node = steps[r.step]?.[r.choice];
    if (!node || r.path.length !== r.step || r.path.some((lane, i) => !steps[i]?.[lane])) return false;
    if (
      r.winter &&
      (r.winter.route[r.chapter] < 0 || (r.winter.detour && r.winter.returnPath?.length !== 12))
    )
      return false;
    if (r.winter?.lights) {
      const includeHere =
        // The first five chapters offer any secret journey *after*
        // settlement. In the sixth, detours precede the Crown instead.
        r.winter.detour
          ? r.chapter < 5
          : r.step === 12 &&
            (['ending', 'victory'].includes(r.phase) ||
              (r.phase === 'decision' && (r.chapter < 5 || r.winter.council)) ||
              (r.phase === 'loot' && r.battle?.phase === 'won' && r.battle.spec.goal === 'boss'));
      const path = r.winter.route.slice(0, r.chapter + Number(includeHere));
      if (r.winter.lights.some((d) => !path.includes(d))) return false;
    }
    if (r.cinema) {
      const list = sequence(r);
      const scene = screenplay[list[r.cinema.index]];
      if (
        !(r.phase === 'decision' && r.winter?.council && r.cinema.index === list.length) &&
        (!scene || !scene.beats[r.cinema.beat])
      )
        return false;
    }
    if (r.phase === 'decision' && !r.winter) return false;
    if (r.phase === 'duel' && node.kind !== 'boss') return false;
    if (
      r.battle?.encore &&
      (r.mode !== 'campaign' ||
        node.kind !== 'boss' ||
        r.battle.spec.goal !== 'boss' ||
        r.battle.handVersion !== 2 ||
        !r.winter?.encores?.includes(r.battle.spec.district))
    )
      return false;
    if (r.lastTurn && r.lastTurn.battle.encore !== r.battle?.encore) return false;
    if (!validSlip(r)) return false;
    if (r.phase === 'shop' && !(node.kind in stops)) return false;
    if (['fight', 'loot', 'lost', 'defeated'].includes(r.phase) !== !!r.battle) return false;
    if (
      r.lastTurn &&
      (!r.battle ||
        r.lastTurn.battle.phase !== 'player' ||
        r.lastTurn.battle.spec.seed !== r.battle.spec.seed)
    )
      return false;
    for (const b of [r.battle, r.lastTurn?.battle]) {
      if (b && (b.spec.hero !== r.hero || b.spec.district !== district(r) || b.spec.goal !== node.kind))
        return false;
    }
    if (
      r.draft &&
      (r.phase !== 'fight' ||
        !r.battle ||
        r.battle.rules ||
        r.draft.some((id) => !offer(r.battle!).includes(id)))
    )
      return false;
    return true;
  });

const history = z.strictObject({
  wins: count,
  losses: count,
  aid: count,
  feuds: count,
  last: z.enum(['aid', 'feud', 'win', 'loss']),
});
// Today's one-shot score stays on its original device, even on restore.
const progress = z.strictObject({
  wins: count,
  clears: count,
  best: count,
  feathers: count,
  endings: word.array().max(64),
  roster: hero
    .array()
    .max(8)
    .refine((xs) => xs.includes(0) && unique(xs)),
  secrets: count.optional(),
  seen: word.array().max(512).optional(),
  detours: secret.array().max(2).optional(),
  challenges: n(11).array().max(12).optional(),
  rivalHistory: z.record(z.string().regex(/^[012]$/), history).optional(),
  lastRival: rival.optional(),
  letters: n(7).array().max(8).refine(unique).optional(),
  laundry: z.literal(true).optional(),
  washBook: z.strictObject({
    key: n(23),
    dials: n(3).array().length(4),
    solved: z.boolean(),
    passed: n(shifts),
    clean: n(shifts-1).array().max(shifts).refine(unique),
    endings: n(1).array().max(2).refine(unique),
  }).refine(b=>(!b.solved || pins(b)===4) && (b.solved || !b.passed)
    && b.clean.every(i=>i<b.passed) && (b.passed===shifts || !b.endings.length)).optional(),
});
const envelope = z
  .strictObject({
    format: z.literal('pigeon-chess/campaign'),
    revision: z.literal(1),
    created: z.iso.datetime(),
    campaign: run,
    checkpoint: run.optional(),
    progress,
  })
  .refine(
    ({ campaign, checkpoint }) =>
      !checkpoint ||
      (checkpoint.phase === 'intro' &&
        checkpoint.seed === campaign.seed &&
        checkpoint.hero === campaign.hero &&
        checkpoint.chapter <= campaign.chapter),
  );
export type Transfer = CampaignSlot & { progress: Omit<Meta, 'daily'>; created: string };

export function readBackup(raw: string): Transfer {
  if (raw.length > maxBytes) throw Error('Too large');
  return envelope.parse(JSON.parse(raw));
}

export function backup(archive: Archive) {
  const { daily: _, ...progress } = archive.meta;
  const raw = JSON.stringify({
    format: 'pigeon-chess/campaign',
    revision: 1,
    created: new Date().toISOString(),
    campaign: archive.slots.campaign,
    checkpoint: archive.checkpoint,
    progress,
  });
  if (new Blob([raw]).size > maxBytes) throw Error('Too large');
  // Only offer a download if we can also open that exact file.
  readBackup(raw);
  return raw;
}

const union = <T>(a: T[] = [], b: T[] = []) => Array.from(new Set([...a, ...b]));
function merge(a: Meta, b: Transfer['progress']): Meta {
  // No double rewards if a travelling player opens a file more than once.
  const rivalHistory = { ...a.rivalHistory };
  for (let i = 0; i < 3; i++) {
    const here = rivalHistory[i],
      there = b.rivalHistory?.[i];
    if (!there) continue;
    if (!here) {
      rivalHistory[i] = there;
      continue;
    }
    const total = (h: RivalHistory) => h.wins + h.losses + h.aid + h.feuds;
    rivalHistory[i] = {
      wins: Math.max(here.wins, there.wins),
      losses: Math.max(here.losses, there.losses),
      aid: Math.max(here.aid, there.aid),
      feuds: Math.max(here.feuds, there.feuds),
      last: total(here) > total(there) ? here.last : there.last,
    };
  }
  return {
    ...a,
    wins: Math.max(a.wins, b.wins),
    washBook: combineBooks(a.washBook, b.washBook),
    ...((a.laundry || b.laundry) ? { laundry: true as const } : {}),
    clears: Math.max(a.clears, b.clears),
    best: Math.max(a.best, b.best),
    feathers: Math.max(a.feathers, b.feathers),
    secrets: Math.max(a.secrets ?? 0, b.secrets ?? 0),
    endings: union(a.endings, b.endings),
    roster: union(a.roster, b.roster),
    seen: union(a.seen, b.seen),
    letters: union(a.letters, b.letters),
    detours: union(a.detours, b.detours),
    challenges: union(a.challenges, b.challenges),
    rivalHistory,
    lastRival: b.lastRival ?? a.lastRival,
  };
}

export function replaceCampaign(archive: Archive, source: Transfer | CampaignSlot): Archive {
  const campaign = archive.slots.campaign;
  return {
    ...archive,
    slots: { ...archive.slots, campaign: source.campaign },
    previous: campaign ? { campaign, checkpoint: archive.checkpoint } : undefined,
    checkpoint: source.checkpoint,
    meta: 'progress' in source ? merge(archive.meta, source.progress) : archive.meta,
  };
}
