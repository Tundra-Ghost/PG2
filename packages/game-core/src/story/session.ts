import { QUIRK_CHOICE_PREFIX } from '../collection/quirks';
import { canMoveTo, findNode, generateMap, seedElites, tower1TeachingMap, type MapNode, type RunMap } from './map';
import { ELITE_FEATHERS } from './houseRules';
import { runCosts, withCosts, type CardCosts } from './costs';
import { runTiers, withTiers, type CardTiers } from './tiers';
import {
  RULES_V1_FLAG,
  clearFloor,
  endRun,
  finishMatch,
  isCurse,
  loadoutCurses,
  runRandom,
  startRun,
  addCard,
  addRelic,
  relicRoom,
  POUCH_HELD,
  pouchHeld,
  replaceRelic,
  type RunMatchResult,
  type RunStartBonuses,
  type RunState,
} from './run';
import { towerPool } from './pools';
import { applyChoice, drawEvent, type StoryEvent } from './events';
import { ALL_TOWER_1_EVENTS, TOWER_1_EVENTS } from './tower1Events';
import { ALL_TOWER_2_EVENTS, STOPPED_CLOCK_EVENT, TOWER_2_EVENTS } from './tower2Events';
import { GATEKEEPER_FEATHERS, REGINALD_ID } from './tower2Npcs';
import { ALL_TOWER_3_EVENTS, COMPOST_DAY_EVENT, SHORTCUT_FLAG, TOWER_3_EVENTS } from './tower3Events';
import { HEDGE_PIGEON_ID } from './tower3Npcs';
import { overgrownCard, overgrownFeathers } from './overgrown';
import { ALL_TOWER_4_EVENTS, CLOAKROOM_TICKET_EVENT, PASSAGE_FLAG, TOWER_4_EVENTS } from './tower4Events';
import { REFLECTION_ID, tower4Opponent } from './tower4Npcs';
import { npcForRun } from './tower1Npcs';
import { FULL_FLOCK_FEATHERS } from './fullFlock';
import { ALL_TOWER_5_EVENTS, BREAD_AT_DOOR_EVENT, MARGARET_ON_MAP_FLAG, TOWER_5_EVENTS, WAS_THERE_FLAG } from './tower5Events';
import {
  isOldFriend,
  MAGNUS_FEATHERS,
  MAGNUS_ID,
  margaretOnMap,
  OLD_FRIENDS,
  OLD_FRIENDS_FEATHERS,
  PIGEON_CARDS,
  STALE_BAGUETTE_FEATHERS,
  STALE_BAGUETTE_MAX,
  TOWER_5_TOUGH_FEATHERS,
  tower5Opponent,
  WAS_THERE_ID,
} from './tower5Npcs';
import { ALL_MODIFIERS } from '../modifiers/data';
import {
  buyCard,
  buyComposure,
  buyPacket,
  buyRelic,
  cardRewardOffer,
  removeCurse,
  recoatCard,
  inviteFlock,
  MADNESS_CURSE_FEATHERS,
  repairCard,
  rollRoostStock,
  sellCard,
  skipReward,
  type RoostStock,
} from './roost';
import { applyPerch, EARLY_BIRD_FEATHERS, EARLY_BIRD_MOVES, perchOptions, rewardCount, STUDY_FLAG, type PerchChoice } from './relics';
import { RELIC_IDS } from './relicIds';
import { nodeColour } from './map';
import { changeComposure, changeFeathers, clearFlag, GATEKEEPER_FLAG, isCurse as cardIsCurse, madness, setFlag, STARTER_RELICS_FLAG } from './run';
import { LONG_MAP_RULES, type TowerId } from './towers';
import { SHOP_RUN_VERSION } from './shopPools';
import { BOON_IDS, NAPKIN_IDS } from './shopIds';
import { COUPON_FLAG, couponPrice, couponStock, playMapNapkin, type RainCheck } from './mapNapkins';
import { CRUMB_COUNT, CRUMB_FEATHERS } from '../engine/boonTerrain';
import { curseJarFeathers, hasBoon, boonStock, buyBoon, loyaltyPrice, napkinStock, ROOST_BOONS, ROOST_NAPKINS, type ShopItem } from './boonShop';
import { addNapkin, drawNapkins, handHasRoom, removeNapkin, shopRngStart, startingPack } from './napkinHand';
import type { StoryMatchProof } from './verify';
import type { ReplayAction } from '../replay/record';

/**
 * A run in play: the run state plus where Viktor is on the map and what is
 * waiting for him (docs/story/README.md section 11). Every change comes from
 * a RunAction, so a run record (seed plus actions) rebuilds the run exactly.
 */

export type RunAction =
  | { t: 'start'; cardId: string }
  | { t: 'go'; nodeId: string }
  /** `proof` holds the match's cards and moves, so a server can play it again (verify.ts). Old records have none. */
  /** `crumbs`: Feathers from Breadcrumb Trail picked up in the match (engine/boonTerrain.ts crumbFeathers). */
  /** `stalemate`: the draw was a stalemate (runs with RunRecord.stalemateRematch); it may be played again. */
  | { t: 'match'; result: RunMatchResult; proof?: StoryMatchProof; crumbs?: number; stalemate?: true }
  | { t: 'reward'; cardId: string | null }
  /** With 3 relics held, `replaceId` names the one a new relic replaces. */
  | { t: 'relic'; relicId: string | null; replaceId?: string }
  /** `cardId`: the card a "sell a card" choice takes (The Time Capsule). */
  | { t: 'choose'; choiceId: string; curseId?: string; cardId?: string }
  | { t: 'buyCard'; cardId: string }
  | { t: 'buyRelic'; replaceId?: string }
  /** The Seed Packet (Tower 3): a card whose cost is hidden until bought. */
  | { t: 'buyPacket' }
  | { t: 'removeCurse'; cardId: string }
  | { t: 'juice' }
  | { t: 'sell'; cardId: string }
  /** The Clock Shop (Tower 2): swap a card for a random one of the same cost. */
  | { t: 'repair'; cardId: string }
  /** The Cloakroom (Tower 4), Change of coat: swap a card for a random one of the same category. */
  | { t: 'recoat'; cardId: string }
  /** The Bread Stall (Tower 5), Invite the Flock: take a random curse for 30 Feathers. */
  | { t: 'invite' }
  | { t: 'leave' }
  /** `second`: Grandfather's Key lets Viktor take a second, different option. */
  | { t: 'perch'; choice: PerchChoice; curseId?: string; second?: PerchChoice }
  | { t: 'abandon' }
  /** Version 3: buy a Boon at the Roost or the Bread Cart. `target`: a Piece Boon's starting square as White. */
  | { t: 'boon'; boonId: string; target?: string }
  /** Version 3: buy a Napkin at the Roost or the Bread Cart. */
  | { t: 'buyNapkin'; napkinId: string }
  /** Version 3: play a Map Napkin (mapNapkins.ts). `target`: the card Trade-In or Eraser acts on. */
  | { t: 'napkin'; napkinId: string; target?: string }
  /** Version 3: keep one Napkin from a pick (Tough Match, Elite, Scribble), or none. */
  | { t: 'pickNapkin'; napkinId: string | null }
  /** Version 3: the hand is full. Throw away this Napkin (one in hand, or the new one). */
  | { t: 'discard'; napkinId: string };

/** A match played again after a stalemate: which rematch, and what Viktor brought (kept the same). */
export interface StalemateRematch {
  count: number;
  cards: string[];
  trinkets: string[];
  quirks: string[];
}

/** What the screen must ask next. */
export type RunPending =
  | { t: 'startPick'; offer: string[] }
  | { t: 'map' }
  /**
   * `seed` starts the match: drawn on arrival, and again for a boss replay.
   * `rematch`: the match is played again after a stalemate (count 1 or 2), with the same cards.
   */
  | { t: 'match'; node: MapNode; seed: number; rematch?: StalemateRematch }
  /** `skipPays`: only a match reward pays Feathers for skipping (README section 3). */
  | { t: 'reward'; offer: string[]; relicOffer: string[] | null; skipPays: boolean; napkinOffer?: string[]; cart?: CartStock }
  | { t: 'relic'; offer: string[]; napkinOffer?: string[]; cart?: CartStock }
  /** Version 3: the Bread Cart after a Tough Match win (story-run-shop.md section 1.1). `leave` moves on. */
  | ({ t: 'cart' } & CartStock)
  /** Version 3: keep 1 of these Napkins, or none. `next` is what comes after. */
  | { t: 'napkinPick'; offer: string[]; next: RunPending }
  /** Version 3: the hand is full. `incoming` is the new Napkin; throw one away, then `next`. */
  | { t: 'discard'; incoming: string; next: RunPending }
  | { t: 'event'; event: StoryEvent }
  | { t: 'roost'; stock: RoostStock }
  | { t: 'perch' }
  | { t: 'over' };

/** What the Bread Cart has for sale: 1 Boon and 1 Napkin, either gone once bought or not stocked. */
export interface CartStock {
  boon: ShopItem | null;
  napkin: ShopItem | null;
}

export interface RunSession {
  run: RunState;
  map: RunMap;
  /** The node Viktor stands on, or null before floor 1. */
  at: string | null;
  pending: RunPending;
  seenEvents: string[];
  /** Version 3: right after a lost or drawn non-boss match, what a Rain Check would replay. Gone after the next action. */
  rainCheck?: RainCheck;
}

export interface RunRecord {
  /**
   * 2 since #341 (draws cost Composure). A version 1 record keeps the old draw rules, so old saves rebuild as played.
   * 3 adds the run shop (Boons, Napkins, House Rules) and its pools below. Version 1 and 2 runs have none of it.
   */
  version: 1 | 2 | 3;
  id: string;
  tower: TowerId;
  seed: number;
  /** Tower 1's first run uses the fixed teaching map. */
  teachingMap: boolean;
  bonuses: RunStartBonuses;
  /** The built cards when the run started. Replays offer from these, so new cards never change an old run. */
  implemented: string[];
  /** The card costs when the run started (costs.ts). Older records have none and use today's costs. */
  costs?: CardCosts;
  /**
   * The card Tiers when the run started (tiers.ts): Tower 5 offers draw by Tier. Older records
   * have none and use the Tiers they started with (today's, except the cards listed in tiers.ts).
   */
  tiers?: CardTiers;
  /** Version 3: the Boons that existed when the run started (shopPools.ts). */
  boonPool?: string[];
  /** Version 3: the Napkins this player could draw when the run started (base plus unlocks). */
  napkinPool?: string[];
  /** Version 3: the House Rules that existed when the run started. */
  housePool?: string[];
  /**
   * 2: card offers skip cards already offered this run until the pool runs out (roost.ts).
   * 3: the Roost's card shelf does too, and its cards count as offered (#812).
   * Unset on older records, which keep the old offers so they rebuild as played.
   */
  offerRules?: OfferRules;
  /**
   * 2: the longer maps (towers.ts LONG_MAP_RULES). Unset on older records, which keep
   * the old floor counts so they rebuild as played. Tower 1's teaching map ignores it.
   */
  mapRules?: typeof LONG_MAP_RULES;
  /**
   * Named opponents bring their fixed Quirk (StoryNpc.quirk, modifier-upgrades.md section 4):
   * 1 Sid only; 2 also Mortimer Mole (Big Board) and Geraldine (Lone Bird). A Quirk plays on runs
   * at its StoryNpc.quirkRules or later. Unset on older records, whose opponents play base cards
   * so they rebuild as played.
   */
  npcQuirks?: NpcQuirkRules;
  /**
   * 1: named opponents bring the 8 Dec 2026 loadouts (StoryNpc.loadoutV1), which fit 8 points at that day's costs.
   * 2: they bring the Phase 2 loadouts (StoryNpc.loadoutV2, else today's), which fit 8 points after the Phase 2 costs.
   * 3: they bring today's: no fixed opponent carries Ctrl+Z, which no bot can press.
   * Unset on older records, whose opponents keep their old loadouts (StoryNpc.before) for the whole run.
   */
  npcLoadouts?: NpcLoadoutRules;
  /**
   * 1: a match that ends in stalemate is played again (STALEMATE_REMATCHES times at most) with
   * no Composure loss, then counts as a draw. Unset on older records, where a stalemate is a draw.
   */
  stalemateRematch?: typeof STALEMATE_REMATCH_RULES;
  actions: RunAction[];
}

/** RunRecord.npcQuirks values (see there). */
export type NpcQuirkRules = 1 | 2;

/** RunRecord.npcQuirks for new runs: today's named-opponent Quirks. */
export const NPC_QUIRK_RULES: NpcQuirkRules = 2;

/** True for an npcQuirks value this build knows. */
export function isNpcQuirkRules(value: unknown): value is NpcQuirkRules {
  return value === 1 || value === 2;
}

/** RunRecord.npcLoadouts values: 1 is the 8 Dec 2026 loadouts, 2 the loadouts after the Phase 2 costs, 3 the loadouts without Ctrl+Z. */
export type NpcLoadoutRules = 1 | 2 | 3;

/** RunRecord.npcLoadouts for new runs: named opponents bring today's loadouts. */
export const NPC_LOADOUT_RULES = 3;

/** RunRecord.stalemateRematch for runs whose stalemates are played again. */
export const STALEMATE_REMATCH_RULES = 1;

/** Rematches after a stalemate, per match; the next stalemate counts as a draw. */
export const STALEMATE_REMATCHES = 2;

/** True for an RunRecord.npcLoadouts value a run may carry. */
export function isNpcLoadoutRules(value: unknown): value is NpcLoadoutRules {
  return value === 1 || value === 2 || value === 3;
}

/** RunRecord.offerRules for runs whose offers avoid repeats. */
export const FRESH_OFFER_RULES = 2;
/** RunRecord.offerRules for runs whose Roost card shelf avoids repeats as well (#812). */
export const FRESH_ROOST_RULES = 3;
export type OfferRules = typeof FRESH_OFFER_RULES | typeof FRESH_ROOST_RULES;
/** The offer rules a new run gets. */
export const OFFER_RULES: OfferRules = FRESH_ROOST_RULES;
/** True for an offerRules value this game-core knows. */
export function isOfferRules(value: unknown): value is OfferRules {
  return value === FRESH_OFFER_RULES || value === FRESH_ROOST_RULES;
}

export interface RunContext {
  /** Built cards: only these are ever offered. */
  implemented: ReadonlySet<string>;
  /** The run's card costs (from its record); unset means today's costs. */
  costs?: CardCosts;
  /** The run's card Tiers (from its record); unset means today's Tiers. */
  tiers?: CardTiers;
  /** The run's shop pools: set for a version 3 run only. Without it the run has no Boons, Napkins or House Rules. */
  shop?: RunShopContext;
  /** RunRecord.stalemateRematch: a stalemate is played again. */
  stalemateRematch?: boolean;
}

/** What a version 3 run may stock, draw and meet, from its record. */
export interface RunShopContext {
  boons: ReadonlySet<string>;
  napkins: ReadonlySet<string>;
  house: ReadonlySet<string>;
}

/** A Tower's random events and every event a fixed node may name. */
function eventsFor(tower: TowerId): { random: readonly StoryEvent[]; all: readonly StoryEvent[] } {
  if (tower === 1) return { random: TOWER_1_EVENTS, all: ALL_TOWER_1_EVENTS };
  if (tower === 2) return { random: TOWER_2_EVENTS, all: ALL_TOWER_2_EVENTS };
  if (tower === 3) return { random: TOWER_3_EVENTS, all: ALL_TOWER_3_EVENTS };
  if (tower === 4) return { random: TOWER_4_EVENTS, all: ALL_TOWER_4_EVENTS };
  return { random: TOWER_5_EVENTS, all: ALL_TOWER_5_EVENTS };
}

/** Draws a match seed from the run. */
/** True when a match's proof brings what the stalemate rematch keeps (order does not matter). */
function sameRematchKit(kit: StalemateRematch, proof: StoryMatchProof): boolean {
  const same = (a: readonly string[], b: readonly string[]) => a.length === b.length && [...a].sort().join() === [...b].sort().join();
  return same(kit.cards, proof.cards) && same(kit.trinkets, proof.trinkets ?? []) && same(kit.quirks, withoutChoices(proof.quirks ?? []));
}

/** Quirk ids without their start choices (`choice:` entries, collection/quirks.ts). */
function withoutChoices(quirks: readonly string[]): string[] {
  return quirks.filter(id => !id.startsWith(QUIRK_CHOICE_PREFIX));
}

/**
 * For each match action, true when it was a stalemate that sent the match round again
 * (RunRecord.stalemateRematch): a stalemate claim with fewer than STALEMATE_REMATCHES claims
 * right before it. Rematches follow each other as the only actions of a pending match.
 */
export function rematchedMatches(actions: readonly RunAction[]): boolean[] {
  const out: boolean[] = [];
  let run = 0;
  for (const action of actions) {
    if (action.t !== 'match') continue;
    const rematched = action.stalemate === true && action.result === 'draw' && run < STALEMATE_REMATCHES;
    out.push(rematched);
    run = rematched ? run + 1 : 0;
  }
  return out;
}

/**
 * The Trinket drop roll for a match, by its place among the run's match actions: rematched
 * stalemates are skipped, so a free stalemate never moves a later win's drop. On runs without
 * rematches it is the match's place.
 */
export function storyDropIndex(actions: readonly RunAction[], matchIndex: number): number {
  const rematched = rematchedMatches(actions);
  let index = 0;
  for (let i = 0; i < matchIndex; i++) if (!rematched[i]) index++;
  return index;
}

export function matchSeed(run: RunState): [number, RunState] {
  const [f, next] = runRandom(run);
  return [Math.floor(f * 0x7fffffff), next];
}

const CATEGORY = new Map(ALL_MODIFIERS.map(card => [card.id, card.category]));

/**
 * The free starting pick: 3 non-curse pool cards (README section 1). In
 * Tower 4 the first of the three is always a fog card (tower-4.md section 2).
 */
function startingOffer(run: RunState, ctx: RunContext, count = 3): [string[], RunState] {
  const pool = towerPool(run.tower);
  const left = pool.cards.filter(id => ctx.implemented.has(id) && !isCurse(id) && !pool.notReward.includes(id) && !pool.eventsOnly.includes(id));
  const out: string[] = [];
  let state = run;
  if (run.tower === 4) {
    const fog = left.filter(id => CATEGORY.get(id) === 'D');
    if (fog.length) {
      const [f, next] = runRandom(state);
      state = next;
      const pick = fog[Math.floor(f * fog.length)];
      out.push(pick);
      left.splice(left.indexOf(pick), 1);
    }
  }
  while (out.length < count && left.length) {
    const [f, next] = runRandom(state);
    state = next;
    out.push(left.splice(Math.floor(f * left.length), 1)[0]);
  }
  return [out, state];
}

/** Set per Old Friends win (with the node id): each pays one extra Trinket drop roll at run end. */
export const OLD_FRIENDS_WON_PREFIX = 'old-friends-won:';
/** Set once the Pigeon Who Was There is beaten (Gerald's skins, tower-5.md section 11). */
export const WAS_THERE_WON_FLAG = 'was-there-won';

/** Extra Feathers for a Masked node (Tower 4): paid on arrival at an event, or for a match win. */
export const MASKED_FEATHERS = 15;

/**
 * The Two-Faced Coin (Tower 4): after a Tough Match win, one offered card is one
 * of that opponent's cards (built, not a curse, not owned, not already offered).
 */
function twoFacedOffer(s: RunSession, node: MapNode, offer: string[], ctx: RunContext): [string[], RunState] {
  const run = s.run;
  if (run.tower !== 4 || !run.relics.includes(RELIC_IDS.twoFacedCoin) || !offer.length) return [offer, run];
  const npc = npcForRun(tower4Opponent(node, run.seed, s.map.floors[node.floor - 1] ?? []), run);
  const theirs = (npc?.cards ?? []).filter(id => ctx.implemented.has(id) && !isCurse(id) && !run.loadout.includes(id) && !offer.includes(id));
  if (!theirs.length) return [offer, run];
  const [f, next] = runRandom(run);
  const [g, last] = runRandom(next);
  const out = [...offer];
  const slot = Math.floor(g * out.length);
  const replaced = out[slot];
  const added = theirs[Math.floor(f * theirs.length)];
  out[slot] = added;
  // Fresh offers: the swapped-out card was never shown; the opponent's card was.
  if (!last.offered) return [out, last];
  return [out, { ...last, offered: [...last.offered.filter(id => id !== replaced && id !== added), added] }];
}

/** Two relics a Tough Match win offers. */
function toughRelicOffer(run: RunState): [string[], RunState] {
  const left = towerPool(run.tower).toughRelics.filter(id => !run.relics.includes(id));
  const out: string[] = [];
  let state = run;
  while (out.length < 2 && left.length) {
    const [f, next] = runRandom(state);
    state = next;
    out.push(left.splice(Math.floor(f * left.length), 1)[0]);
  }
  return [out, state];
}

export function newSession(record: Pick<RunRecord, 'tower' | 'seed' | 'teachingMap' | 'bonuses'> & Partial<Pick<RunRecord, 'version' | 'offerRules' | 'mapRules' | 'npcLoadouts'>>, ctx: RunContext): RunSession {
  return withTiers(ctx.tiers, () => withCosts(ctx.costs, () => newSessionWith(record, ctx)));
}

function newSessionWith(record: Pick<RunRecord, 'tower' | 'seed' | 'teachingMap' | 'bonuses'> & Partial<Pick<RunRecord, 'version' | 'offerRules' | 'mapRules' | 'npcLoadouts'>>, ctx: RunContext): RunSession {
  const teaching = record.teachingMap && record.tower === 1;
  const long = !teaching && record.mapRules === LONG_MAP_RULES;
  const map = teaching ? tower1TeachingMap() : generateMap(record.tower, record.seed, long);
  // The first Tower 2 or 3 run: the Stopped Clock or Compost Day waits on floor 2 (tower-2.md and tower-3.md section 5).
  const firstEvent = record.tower === 2 ? STOPPED_CLOCK_EVENT : record.tower === 3 ? COMPOST_DAY_EVENT : record.tower === 4 ? CLOAKROOM_TICKET_EVENT : record.tower === 5 ? BREAD_AT_DOOR_EVENT : null;
  if (record.teachingMap && firstEvent) {
    const node = map.floors[1][0];
    node.type = 'event';
    node.content = firstEvent.id;
    delete node.color;
    delete node.overgrown;
    delete node.masked;
  }
  // Version 3: Elite Tough Matches, from their own seed stream (story-run-shop.md section 2.1).
  if (ctx.shop) seedElites(map, record.seed, { teachingMap: record.teachingMap, pool: ctx.shop.house });
  let started = startRun({ tower: record.tower, seed: record.seed, bonuses: record.bonuses });
  if (record.version === 1) started = { ...started, flags: [RULES_V1_FLAG] };
  if (long) started = { ...started, longMap: true };
  // Opponents bring today's loadouts only on runs started with them (older runs replay as played).
  if (record.npcLoadouts === 1) started = { ...started, npcLoadouts: true };
  if (record.npcLoadouts === 2) started = { ...started, npcLoadouts: 2 };
  if (record.npcLoadouts === 3) started = { ...started, npcLoadouts: 3 };
  // Fresh offers: rewards remember what they showed, so the next ones show new cards first.
  if (isOfferRules(record.offerRules)) started = { ...started, offered: [] };
  // Offer rules 3: the Roost's card shelf is drawn the same way (#812).
  if (record.offerRules === FRESH_ROOST_RULES) started = { ...started, freshRoost: true };
  // Version 3: a hand, Boons and the shop's own PRNG stream (story-run-shop.md section 4.1).
  if (ctx.shop) started = { ...started, napkins: [], boons: [], shopRng: shopRngStart(record.seed) };
  // Tower 5: A Letter from Wren comes only when Margaret is not met on this map.
  if (record.tower === 5 && margaretOnMap(map, record.seed)) started = setFlag(started, MARGARET_ON_MAP_FLAG);
  const [offer, picked] = startingOffer(started, ctx, record.bonuses?.starterChoices ?? 3);
  // Fresh offers: the starting pick counts as offered too.
  const run = picked.offered ? { ...picked, offered: [...offer] } : picked;
  return { run, map, at: null, pending: { t: 'startPick', offer }, seenEvents: [] };
}

function afterNode(s: RunSession): RunSession {
  if (s.run.status !== 'active') return { ...s, pending: { t: 'over' } };
  return { ...s, run: clearFloor(s.run), pending: { t: 'map' } };
}

/**
 * Applies one action. An action that does not fit what is pending returns
 * the session unchanged with an error, so a bad record never corrupts a run.
 */
export function stepRun(s: RunSession, action: RunAction, ctx: RunContext): { session: RunSession; error: string | null } {
  return withTiers(ctx.tiers, () => withCosts(ctx.costs, () => stepRunWith(s, action, ctx)));
}

function stepRunWith(s0: RunSession, action: RunAction, ctx: RunContext): { session: RunSession; error: string | null } {
  const fail = (error: string) => ({ session: s0, error });
  // A Rain Check only answers the match just played: any other action ends the chance.
  let s = s0;
  if (s.rainCheck && !(action.t === 'napkin' && action.napkinId === NAPKIN_IDS.rainCheck)) {
    const { rainCheck: _r, ...rest } = s;
    s = rest;
  }
  if (action.t === 'napkin') {
    const played = playMapNapkin(s, action.napkinId, action.target, ctx, matchSeed);
    return played.error ? fail(played.error) : played;
  }
  const ok = (session: RunSession) => ({ session, error: null });
  const p = s.pending;
  if (action.t === 'abandon') {
    if (p.t === 'over') return fail('The run is over.');
    return ok({ ...s, run: endRun(s.run, 'abandoned'), pending: { t: 'over' } });
  }
  switch (p.t) {
    case 'startPick':
      if (action.t !== 'start' || !p.offer.includes(action.cardId)) return fail('Pick a starting card from the offer.');
      let run = addCard(s.run, action.cardId);
      // Version 3: the starting pack of Napkins, from the run seed alone (story-run-shop.md section 3.2).
      if (ctx.shop) run = { ...run, napkins: startingPack(run.seed, [...ctx.shop.napkins]) };
      // Familiar Faces (Redemption Tree): 1 of 2 starting relics, or none.
      if (run.flags.includes(STARTER_RELICS_FLAG)) {
        const [relics, drawn] = toughRelicOffer(run);
        if (relics.length) return ok({ ...s, run: drawn, pending: { t: 'relic', offer: relics } });
      }
      return ok({ ...s, run, pending: { t: 'map' } });
    case 'map': {
      if (action.t !== 'go' || !canGo(s, action.nodeId)) return fail('Not a reachable node.');
      const node = findNode(s.map, action.nodeId)!;
      let moved = { ...s, at: node.id };
      // The Hedge Maze Shortcut: the next move may skip a floor (not counted as cleared).
      if (s.run.flags.includes(SHORTCUT_FLAG)) {
        const flags = s.run.flags.filter(f => f !== SHORTCUT_FLAG);
        moved = { ...moved, run: { ...s.run, flags, floor: node.floor } };
      }
      // The Secret Passage: one move to any node on the next floor.
      if (s.run.flags.includes(PASSAGE_FLAG)) moved = { ...moved, run: { ...moved.run, flags: moved.run.flags.filter(f => f !== PASSAGE_FLAG) } };
      // The Pigeon Who Was There (Tower 5): the next match or event node is a Tough Match against it.
      if (moved.run.flags.includes(WAS_THERE_FLAG) && (node.type === 'match' || node.type === 'tough' || node.type === 'event') && node.content !== OLD_FRIENDS && node.content !== MAGNUS_ID) {
        const [seed, run] = matchSeed({ ...moved.run, flags: moved.run.flags.filter(f => f !== WAS_THERE_FLAG) });
        // An event node has no colour: the match seed picks one, so it is still seeded per node.
        const there: MapNode = { id: node.id, floor: node.floor, type: 'tough', next: node.next, content: WAS_THERE_ID, color: node.color ?? (seed & 1 ? 'black' : 'white') };
        return ok({ ...moved, run, pending: { t: 'match', node: there, seed } });
      }
      if (node.type === 'match' || node.type === 'tough' || node.type === 'boss') {
        const [seed, run] = matchSeed(moved.run);
        return ok({ ...moved, run, pending: { t: 'match', node, seed } });
      }
      if (node.type === 'perch') return ok({ ...moved, pending: { t: 'perch' } });
      if (node.type === 'roost') {
        let [stock, run] = rollRoostStock(moved.run, ctx.implemented);
        // Version 3: the Boon shelf and the Napkin row, from the shop's own stream (story-run-shop.md section 1.1).
        if (ctx.shop && (ctx.shop.boons.size || ctx.shop.napkins.size)) [stock, run] = shopShelves(run, stock, ctx.shop);
        return ok({ ...moved, run, pending: { t: 'roost', stock } });
      }
      const events = eventsFor(moved.run.tower);
      const fixed = node.content ? events.all.find(e => e.id === node.content) ?? null : null;
      // A Masked event pays on arrival (a Masked match pays when won).
      let run = node.masked ? changeFeathers(moved.run, MASKED_FEATHERS) : moved.run;
      let event = fixed;
      if (!event) [event, run] = drawEvent(run, events.random, s.seenEvents, node.floor);
      if (!event) return ok(afterNode({ ...moved, run }));
      return ok({ ...moved, run, pending: { t: 'event', event }, seenEvents: [...s.seenEvents, event.id] });
    }
    case 'match': {
      if (action.t !== 'match') return fail('Finish the match first.');
      const kind = p.node.type === 'tough' ? 'tough' : p.node.type === 'boss' ? 'boss' : 'match';
      // Version 3: a Match Napkin played in the match leaves the hand, win, lose or left.
      const played = (action.proof?.actions ?? []).filter((a): a is Extract<ReplayAction, { t: 'napkin' }> => a.t === 'napkin');
      if (played.length > 1) return fail('One Napkin per match.');
      let hand = s.run;
      if (played.length) {
        if (!(s.run.napkins ?? []).includes(played[0].id)) return fail('That Napkin was not in your hand.');
        hand = removeNapkin(s.run, played[0].id);
      }
      // A rematch keeps what Viktor brought (the first stalemate's cards, Trinkets and Quirks).
      if (p.rematch && action.proof && !sameRematchKit(p.rematch, action.proof)) return fail('A rematch brings the same cards.');
      // Breadcrumb Trail (story-run-shop.md B5): 3 Feathers a crumb, at most 9, never in a boss fight.
      const crumbs = action.crumbs ?? 0;
      if (crumbs !== 0 && (kind === 'boss' || !hasBoon(s.run, BOON_IDS.breadcrumbTrail) || !Number.isInteger(crumbs) || crumbs < 0 || crumbs > CRUMB_COUNT * CRUMB_FEATHERS || crumbs % CRUMB_FEATHERS !== 0)) return fail('Those crumbs were not on the board.');
      if (action.stalemate) {
        if (!ctx.stalemateRematch) return fail('This run has no stalemate rematches.');
        if (action.result !== 'draw') return fail('A stalemate is a draw.');
        const count = p.rematch?.count ?? 0;
        // Stalemate: play the same match again with a new seed, no Composure lost, at most STALEMATE_REMATCHES times.
        if (count < STALEMATE_REMATCHES) {
          const [seed, next] = matchSeed(hand);
          // Start choices (Tailor's Choice) are not kept: the new seed may move the pieces, so they are made again.
          const kit = p.rematch ?? { cards: [...(action.proof?.cards ?? [])], trinkets: [...(action.proof?.trinkets ?? [])], quirks: withoutChoices(action.proof?.quirks ?? []) };
          const rematch: StalemateRematch = { count: count + 1, cards: kit.cards, trinkets: kit.trinkets, quirks: kit.quirks };
          // Crumbs picked up in the stalemate are still paid.
          return ok({ ...s, run: crumbs ? changeFeathers(next, crumbs) : next, pending: { t: 'match', node: p.node, seed, rematch } });
        }
      }
      // Bookmark: once per run, a lost match before the boss is replayed with a new seed, free.
      if (action.result === 'loss' && kind !== 'boss' && s.run.relics.includes(RELIC_IDS.bookmark)) {
        const [seed, next] = matchSeed({ ...hand, relics: hand.relics.filter(id => id !== RELIC_IDS.bookmark) });
        return ok({ ...s, run: next, pending: { t: 'match', node: p.node, seed } });
      }
      let run = finishMatch(hand, kind, action.result);
      if (crumbs !== 0) run = changeFeathers(run, crumbs);
      const t5 = s.run.tower === 5 && kind !== 'boss' ? npcForRun(tower5Opponent(p.node, s.run.seed, s.map), s.run) : null;
      const oldFriend = t5 !== null && isOldFriend(t5.id);
      if (t5 && run.status === 'active') {
        // Margaret's Name Tag: after an Old Friends match, win or lose, recover 1 Composure.
        if (oldFriend && run.relics.includes(RELIC_IDS.margaretsNameTag)) run = changeComposure(run, 1);
        // The Stale Baguette: 5 Feathers per pigeon card in the match, at most 20.
        if (run.relics.includes(RELIC_IDS.staleBaguette)) {
          const extra = overgrownCard(p.node, s.run, t5.cards, ctx.implemented);
          const cards = new Set([...(action.proof?.cards ?? []), ...t5.cards, ...(extra ? [extra] : [])]);
          const pigeons = PIGEON_CARDS.filter(id => cards.has(id)).length;
          run = changeFeathers(run, Math.min(STALE_BAGUETTE_MAX, pigeons * STALE_BAGUETTE_FEATHERS));
        }
      }
      if (t5 && action.result === 'win' && run.status === 'active') {
        // Tower 5 pays more (tower-5.md section 4): Magnus 50, Tough Matches 35, Old Friends 30 and 1 Composure.
        if (p.node.content === MAGNUS_ID) run = setFlag(changeFeathers(run, MAGNUS_FEATHERS - 30), GATEKEEPER_FLAG);
        else if (kind === 'tough') run = changeFeathers(run, TOWER_5_TOUGH_FEATHERS - 30);
        if (oldFriend) run = setFlag(changeComposure(changeFeathers(run, OLD_FRIENDS_FEATHERS - 20), 1), `${OLD_FRIENDS_WON_PREFIX}${p.node.id}`);
        if (t5.id === WAS_THERE_ID) run = setFlag(run, WAS_THERE_WON_FLAG);
      }
      if (action.result === 'win' && kind !== 'boss' && run.status === 'active') {
        // The gatekeeper pays 40 Feathers and 2 extra Prestige (tower-2.md section 4).
        if (p.node.content === REGINALD_ID || p.node.content === HEDGE_PIGEON_ID || p.node.content === REFLECTION_ID) run = setFlag(changeFeathers(run, GATEKEEPER_FEATHERS - 30), GATEKEEPER_FLAG);
        // An Overgrown Path pays 10 extra Feathers (20 with the Trowel).
        if (p.node.overgrown) run = changeFeathers(run, overgrownFeathers(run));
        // Full Flock (Madness 100) pays 10 extra Feathers for a win (tower-5.md section 9).
        if (s.run.tower === 5 && madness(s.run.loadout) >= 100) run = changeFeathers(run, FULL_FLOCK_FEATHERS);
        // A Masked node pays 15 extra Feathers.
        if (p.node.masked) run = changeFeathers(run, MASKED_FEATHERS);
        // An Elite Tough Match pays 10 extra Feathers (only version 3 runs have Elites).
        if (p.node.elite) run = changeFeathers(run, ELITE_FEATHERS);
        // Curse Jar (a Perk): +3 per loadout curse, at most 12.
        run = changeFeathers(run, curseJarFeathers(run, loadoutCurses(run.loadout).length));
        // Early Bird Alarm: a win in 30 of Viktor's moves or fewer, counted from the match's moves.
        const viktor = nodeColour(p.node);
        const moves = action.proof?.actions.filter(a => a.t === 'move' && a.move.playerColor === viktor).length;
        if (run.relics.includes(RELIC_IDS.earlyBirdAlarm) && moves !== undefined && moves <= EARLY_BIRD_MOVES) run = changeFeathers(run, EARLY_BIRD_FEATHERS);
      }
      if (run.status !== 'active') return ok({ ...s, run, pending: { t: 'over' } });
      // Version 3: a lost or drawn non-boss match may be replayed with a Rain Check, as the next action.
      const rainCheck = ctx.shop && kind !== 'boss' && action.result !== 'win' ? { rainCheck: { node: p.node, run: s.run } } : {};
      if (kind === 'boss') {
        // A drawn boss is replayed with a new seed while Composure remains.
        const [seed, next] = matchSeed(run);
        return ok({ ...s, run: next, pending: { t: 'match', node: p.node, seed } });
      }
      if (action.result !== 'win') return ok({ ...s, run, pending: { t: 'map' }, ...rainCheck });
      let [offer, next] = cardRewardOffer(run, ctx.implemented, rewardCount(run));
      if (kind === 'tough') [offer, next] = twoFacedOffer({ ...s, run: next }, p.node, offer, ctx);
      if (next.flags.includes(STUDY_FLAG)) next = { ...next, flags: next.flags.filter(f => f !== STUDY_FLAG) };
      let relicOffer: string[] | null = null;
      if (kind === 'tough') [relicOffer, next] = toughRelicOffer(next);
      // Tower 5: beating the Pigeon Who Was There gives the Ballot Box; Margaret at Old Friends, her Name Tag.
      if (t5?.id === WAS_THERE_ID && !next.relics.includes(RELIC_IDS.ballotBox)) {
        // Given outright; with no room it is offered alone, to replace a relic.
        if (relicRoom(next, RELIC_IDS.ballotBox)) next = addRelic(next, RELIC_IDS.ballotBox);
        else relicOffer = [RELIC_IDS.ballotBox];
      }
      if (t5?.id === 'npc:margaret-old-friends' && !next.relics.includes(RELIC_IDS.margaretsNameTag)) relicOffer = [RELIC_IDS.margaretsNameTag];
      // Version 3: a Tough Match win offers 2 Napkins to pick from, an Elite 3 (story-run-shop.md section 3.4).
      let napkinOffer: string[] = [];
      if (kind === 'tough' && ctx.shop) [napkinOffer, next] = drawNapkins(next, [...ctx.shop.napkins], p.node.elite ? 3 : 2);
      // Version 3: the Bread Cart opens after a Tough Match win, last.
      let cart: CartStock | null = null;
      if (kind === 'tough' && ctx.shop) [cart, next] = cartStock(next, ctx.shop);
      if (cart && !cart.boon && !cart.napkin) cart = null;
      return ok({ ...s, run: next, pending: { t: 'reward', offer, relicOffer, skipPays: true, ...(napkinOffer.length ? { napkinOffer } : {}), ...(cart ? { cart } : {}) } });
    }
    case 'reward': {
      if (action.t !== 'reward') return fail('Pick a card or skip.');
      if (action.cardId !== null && !p.offer.includes(action.cardId)) return fail('Not in the offer.');
      let run = action.cardId !== null ? addCard(s.run, action.cardId) : p.skipPays ? skipReward(s.run) : s.run;
      // Tower 5 at Madness 51+: the curse in a reward pays 15 Feathers if taken (tower-5.md section 2).
      if (action.cardId !== null && s.run.tower === 5 && cardIsCurse(action.cardId)) run = changeFeathers(run, MADNESS_CURSE_FEATHERS);
      if (p.relicOffer?.length) return ok({ ...s, run, pending: { t: 'relic', offer: p.relicOffer, ...(p.napkinOffer ? { napkinOffer: p.napkinOffer } : {}), ...(p.cart ? { cart: p.cart } : {}) } });
      return ok({ ...s, run, pending: afterRewards(p.napkinOffer, p.cart) });
    }
    case 'relic': {
      if (action.t !== 'relic') return fail('Pick a relic or refuse it.');
      if (action.relicId !== null && !p.offer.includes(action.relicId)) return fail('Not in the offer.');
      const after = afterRewards(p.napkinOffer, p.cart);
      if (action.relicId === null) return ok({ ...s, pending: after });
      if (!relicRoom(s.run, action.relicId)) {
        if (!action.replaceId || !s.run.relics.includes(action.replaceId)) return fail('No room for another relic. Pick one to replace.');
        if (pouchHeld(s.run, action.replaceId)) return fail(POUCH_HELD);
        return ok({ ...s, run: replaceRelic(s.run, action.replaceId, action.relicId), pending: after });
      }
      return ok({ ...s, run: addRelic(s.run, action.relicId), pending: after });
    }
    case 'napkinPick': {
      if (action.t !== 'pickNapkin') return fail('Keep a Napkin or none.');
      if (action.napkinId === null) return ok({ ...s, pending: p.next });
      if (!p.offer.includes(action.napkinId)) return fail('Not in the offer.');
      return ok(gainNapkin(s, s.run, action.napkinId, p.next));
    }
    case 'discard': {
      if (action.t !== 'discard') return fail('Your hand is full. Throw one Napkin away.');
      if (action.napkinId === p.incoming) return ok({ ...s, pending: p.next });
      if (!(s.run.napkins ?? []).includes(action.napkinId)) return fail('Not in your hand.');
      return ok({ ...s, run: addNapkin(removeNapkin(s.run, action.napkinId), p.incoming), pending: p.next });
    }
    case 'cart': {
      if (action.t === 'leave') return ok({ ...s, pending: { t: 'map' } });
      if (action.t !== 'boon' && action.t !== 'buyNapkin') return fail('Shop at the Bread Cart or leave.');
      const r = buyShopItem(s, action, { boons: p.boon ? [p.boon] : [], napkins: p.napkin ? [p.napkin] : [] }, left => ({ t: 'cart', boon: left.boons[0] ?? null, napkin: left.napkins[0] ?? null }));
      return typeof r === 'string' ? fail(r) : ok(r);
    }
    case 'event': {
      if (action.t !== 'choose') return fail('Pick a choice.');
      const result = applyChoice(s.run, p.event, action.choiceId, ctx.implemented, action.curseId, action.cardId);
      if (result.error) return fail(result.error);
      const after = afterNode({ ...s, run: result.run });
      if (result.cardOffer && after.pending.t === 'map') return ok({ ...after, pending: { t: 'reward', offer: result.cardOffer, relicOffer: null, skipPays: false } });
      return ok(after);
    }
    case 'roost': {
      const stock = p.stock;
      switch (action.t) {
        case 'buyCard': {
          const r = buyCard(s.run, couponStock(s.run, stock), action.cardId);
          return r.error ? fail(r.error) : ok({ ...s, run: clearFlag(r.run, COUPON_FLAG), pending: { t: 'roost', stock: { ...stock, cards: stock.cards.filter(c => c.id !== action.cardId) } } });
        }
        case 'buyRelic': {
          const r = buyRelic(s.run, couponStock(s.run, stock), action.replaceId);
          return r.error ? fail(r.error) : ok({ ...s, run: clearFlag(r.run, COUPON_FLAG), pending: { t: 'roost', stock: { ...stock, relic: null } } });
        }
        case 'buyPacket': {
          const r = buyPacket(s.run, couponStock(s.run, stock));
          return r.error ? fail(r.error) : ok({ ...s, run: clearFlag(r.run, COUPON_FLAG), pending: { t: 'roost', stock: { ...stock, packet: null } } });
        }
        case 'removeCurse': {
          const r = removeCurse(s.run, action.cardId, s.run.curseDiscount ?? 0);
          return typeof r === 'string' ? fail(r) : ok({ ...s, run: r });
        }
        case 'juice': {
          const r = buyComposure(s.run);
          return typeof r === 'string' ? fail(r) : ok({ ...s, run: r });
        }
        case 'sell': {
          const r = sellCard(s.run, action.cardId);
          return typeof r === 'string' ? fail(r) : ok({ ...s, run: r });
        }
        case 'repair': {
          const r = repairCard(s.run, action.cardId, ctx.implemented);
          return typeof r === 'string' ? fail(r) : ok({ ...s, run: r });
        }
        case 'recoat': {
          const r = recoatCard(s.run, action.cardId, ctx.implemented);
          return typeof r === 'string' ? fail(r) : ok({ ...s, run: r });
        }
        case 'invite': {
          const r = inviteFlock(s.run, ctx.implemented);
          return typeof r === 'string' ? fail(r) : ok({ ...s, run: r });
        }
        case 'boon':
        case 'buyNapkin': {
          if (!ctx.shop) return fail('Not for sale.');
          const r = buyShopItem(s, action, { boons: stock.boons ?? [], napkins: stock.napkins ?? [] }, left => ({ t: 'roost', stock: { ...stock, boons: left.boons, napkins: left.napkins } }));
          return typeof r === 'string' ? fail(r) : ok(r);
        }
        case 'leave':
          return ok(afterNode(s));
        default:
          return fail('Shop or leave.');
      }
    }
    case 'perch': {
      if (action.t !== 'perch') return fail('Pick a Perch option.');
      const option = perchOptions(s.run, ctx.shop?.napkins).find(o => o.choice === action.choice);
      if (!option || option.blocker) return fail(option?.blocker ?? 'That option is not open.');
      const removes = action.choice === 'removeCurse' || action.second === 'removeCurse';
      if (removes && action.curseId !== undefined && !loadoutCurses(s.run.loadout).includes(action.curseId)) {
        return fail('Not a curse in your loadout.');
      }
      if ((action.choice === 'scribble' || action.second === 'scribble') && !ctx.shop) return fail('That option is not open.');
      let run = applyPerch(s.run, action.choice, action.curseId);
      if (action.second !== undefined) {
        // Grandfather's Key: a second, different option.
        if (!s.run.relics.includes(RELIC_IDS.grandfathersKey)) return fail('Only one Perch option.');
        if (action.second === action.choice) return fail('Pick a different second option.');
        const second = perchOptions(run, ctx.shop?.napkins).find(o => o.choice === action.second);
        if (!second || second.blocker) return fail(second?.blocker ?? 'That option is not open.');
        run = applyPerch(run, action.second, action.curseId);
      }
      const done = afterNode({ ...s, run });
      // Scribble (version 3): draw 3 Napkins, keep 1 (story-run-shop.md section 3.4).
      if (ctx.shop && (action.choice === 'scribble' || action.second === 'scribble') && done.pending.t === 'map') {
        const [offer, drawn] = drawNapkins(done.run, [...ctx.shop.napkins], SCRIBBLE_DRAW);
        if (offer.length) return ok({ ...done, run: drawn, pending: { t: 'napkinPick', offer, next: done.pending } });
      }
      return ok(done);
    }
    case 'over':
      return fail('The run is over.');
  }
}

/** After the card and relic picks: a Napkin pick if one was won, then the Bread Cart if open, then the map. */
function afterRewards(napkinOffer: readonly string[] | undefined, cart: CartStock | undefined): RunPending {
  const then: RunPending = cart ? { t: 'cart', ...cart } : { t: 'map' };
  return napkinOffer?.length ? { t: 'napkinPick', offer: [...napkinOffer], next: then } : then;
}

/** The Roost in a version 3 run: Loyalty Stamp Card prices, the Boon shelf and the Napkin row. */
function shopShelves(run: RunState, stock: RoostStock, shop: RunShopContext): [RoostStock, RunState] {
  const priced: RoostStock = {
    cards: stock.cards.map(c => ({ ...c, price: loyaltyPrice(run, c.price) })),
    relic: stock.relic ? { ...stock.relic, price: loyaltyPrice(run, stock.relic.price) } : null,
    ...(stock.packet !== undefined ? { packet: stock.packet ? { ...stock.packet, price: loyaltyPrice(run, stock.packet.price) } : null } : {}),
  };
  const [boons, r1] = boonStock(run, [...shop.boons], ROOST_BOONS);
  const [napkins, r2] = drawNapkins(r1, [...shop.napkins], ROOST_NAPKINS);
  return [{ ...priced, boons, napkins: napkinStock(napkins, r2) }, r2];
}

/** The Bread Cart's stock: 1 Boon and 1 Napkin. */
function cartStock(run: RunState, shop: RunShopContext): [CartStock, RunState] {
  const [boons, r1] = boonStock(run, [...shop.boons], 1);
  const [napkins, r2] = drawNapkins(r1, [...shop.napkins], 1);
  return [{ boon: boons[0] ?? null, napkin: napkinStock(napkins, r2)[0] ?? null }, r2];
}

/**
 * Buys a Boon or a Napkin from a shelf (the Roost or the Bread Cart). A Coupon
 * halves the price and is used up. `rest` rebuilds the shop with what is left.
 */
function buyShopItem(
  s: RunSession,
  action: Extract<RunAction, { t: 'boon' | 'buyNapkin' }>,
  shelf: { boons: ShopItem[]; napkins: ShopItem[] },
  rest: (left: { boons: ShopItem[]; napkins: ShopItem[] }) => RunPending,
): RunSession | string {
  const coupon = s.run.flags.includes(COUPON_FLAG);
  const price = (item: ShopItem) => (coupon ? couponPrice(item.price) : item.price);
  if (action.t === 'boon') {
    const item = shelf.boons.find(b => b.id === action.boonId);
    if (!item) return 'Not for sale.';
    const run = buyBoon(s.run, item.id, price(item), action.target);
    if (typeof run === 'string') return run;
    return { ...s, run: clearFlag(run, COUPON_FLAG), pending: rest({ ...shelf, boons: shelf.boons.filter(b => b !== item) }) };
  }
  const item = shelf.napkins.find(n => n.id === action.napkinId);
  if (!item) return 'Not for sale.';
  if (s.run.feathers < price(item)) return 'Not enough Feathers.';
  const paid = clearFlag(changeFeathers(s.run, -price(item)), COUPON_FLAG);
  return gainNapkin(s, paid, item.id, rest({ ...shelf, napkins: shelf.napkins.filter(n => n !== item) }));
}

/** Scribble at the Perch: draw this many, keep 1. */
export const SCRIBBLE_DRAW = 3;

/** A new Napkin for the hand. A full hand asks which to throw away first. */
export function gainNapkin(s: RunSession, run: RunState, napkinId: string, next: RunPending): RunSession {
  if (!handHasRoom(run)) return { ...s, run, pending: { t: 'discard', incoming: napkinId, next } };
  return { ...s, run: addNapkin(run, napkinId), pending: next };
}

/**
 * Whether Viktor may go to a node now: a node the map links to, or after the
 * Hedge Maze Shortcut, also a node two floors up that the map links to.
 */
export function canGo(s: Pick<RunSession, 'map' | 'at' | 'run'>, nodeId: string): boolean {
  if (canMoveTo(s.map, s.at, nodeId)) return true;
  if (s.at === null) return false;
  const here = findNode(s.map, s.at);
  // The Secret Passage (Tower 4): any node on the next floor.
  if (s.run.flags.includes(PASSAGE_FLAG)) return findNode(s.map, nodeId)?.floor === (here?.floor ?? -1) + 1;
  if (!s.run.flags.includes(SHORTCUT_FLAG)) return false;
  return here?.next.some(id => findNode(s.map, id)?.next.includes(nodeId)) ?? false;
}

/** The context a record replays in: the cards that were built when it started, with their costs and Tiers then. */
export function recordContext(record: RunRecord): RunContext {
  const ctx: RunContext = { implemented: new Set(record.implemented), costs: runCosts(record), tiers: runTiers(record), ...(record.stalemateRematch === STALEMATE_REMATCH_RULES ? { stalemateRematch: true } : {}) };
  if (record.version === SHOP_RUN_VERSION) {
    ctx.shop = { boons: new Set(record.boonPool ?? []), napkins: new Set(record.napkinPool ?? []), house: new Set(record.housePool ?? []) };
  }
  return ctx;
}

/** Rebuilds a run from its record, offering from the cards built when it started. Stops at the first action that does not apply. */
export function replayRun(record: RunRecord): { session: RunSession; applied: number; error: string | null } {
  const ctx = recordContext(record);
  let session = newSession(record, ctx);
  for (let i = 0; i < record.actions.length; i++) {
    const step = stepRun(session, record.actions[i], ctx);
    if (step.error) return { session, applied: i, error: step.error };
    session = step.session;
  }
  return { session, applied: record.actions.length, error: null };
}
