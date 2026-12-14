import type { Color, GameState, Move, Square } from '../engine/types';
import { isCostTable, runCosts } from './costs';
import { isTierTable } from './tiers';
import { buildMove, isPromotionMove } from '../engine/gameLoop';
import { isBossChoice } from '../engine/bossChoice';
import type { StreakRules } from '../engine/streak';
import { isReplayAction, type ReplayAction } from '../replay/record';
import { applyReplayAction, startReplayState } from '../replay/replay';
import { modifierRegistry } from '../modifiers/registry';
import { storyClearRewards } from '../collection/catalog';
import { storyDrop } from '../collection/drops';
import { validateLoadoutPicks, type LoadoutDraftInput } from './loadout';
import { madness, runPrestige, type RunMatchKind, type RunMatchResult, type RunState } from './run';
import { matchRelicIds } from './relics';
import { completeRules, isRulesVersions, ruleCandidates, rulesOlderThanAt, type RulesVersions } from '../engine/rulesVersions';
import { isNpcLoadoutRules, isNpcQuirkRules, isOfferRules, newSession, STALEMATE_REMATCH_RULES, TEACHING_LINKS_RULES, recordContext, stepRun, type RunRecord, type RunSession } from './session';
import { firstRunNpc, npcForRun, tower1Opponent, type StoryNpc } from './tower1Npcs';
import { tower2Opponent } from './tower2Npcs';
import { tower3Opponent } from './tower3Npcs';
import { reflectionCards, tower4Opponent } from './tower4Npcs';
import { tower5Opponent } from './tower5Npcs';
import { CRYPT_ROLL_FLAG } from './tower5Events';
import { OLD_FRIENDS_WON_PREFIX, WAS_THERE_WON_FLAG } from './session';
import { DOSSIER_NO_FLAG, GOSSIP_FLAG } from './tower4Events';
import { RELIC_IDS } from './relicIds';
import { FAIRY_RING_FLAG, NOTEBOOK_READ_FLAG } from './tower3Events';
import { overgrownCard } from './overgrown';
import { TIME_CAPSULE_FLAG } from './tower2Events';
import { archivistCards, diplomatCards, FLOCK_DRAFT_BLOCKS, flockCards, GROUNDSKEEPER_DRAFT_BLOCKS, groundskeeperCards, PRODIGY_DRAFT_BLOCKS, prodigyCards } from './boss';
import { ARCHIVE_PUT_BACK_FLAG } from './tower2Events';
import { LONG_MAP_RULES, towerSettings, type TowerId } from './towers';
import { FULL_FLOCK_ID } from './fullFlock';
import { nodeColour, type MapNode } from './map';
import { RunTrail, type StoryRunFacts } from './runFacts';
import { SHOP_RUN_VERSION } from './shopPools';
import { withNapkins } from '../engine/napkins';
import { matchHouseRules } from './houseRules';
// Registers every built House Rule, so a replay finds them.
import './house';
import { hasBoon } from './boonShop';
import { MATCH_BOONS, type BoonPick } from '../engine/boons';
import { crumbFeathers } from '../engine/boonTerrain';
import { BOON_IDS } from './shopIds';
import type { DraftLimits } from '../draft/rules';

/** Bigger Tray (K1): +1 card in the loadout draft, same budget. */
function biggerTray(run: RunState, limits: Readonly<DraftLimits>): Readonly<DraftLimits> {
  return hasBoon(run, BOON_IDS.biggerTray) ? { ...limits, count: limits.count + 1 } : limits;
}

/**
 * Server-checked Story runs (docs/story/README.md section 11). A run record
 * carries every match's moves (`StoryMatchProof`), so the whole run can be
 * played again: the run choices through `stepRun`, and each match through the
 * engine from the seed the run gave it. Rewards are only paid for a run that
 * replays to exactly what was reported.
 */

/** What a Story match needs to be played again. Kept on the run's match action. */
export interface StoryMatchProof {
  /** The cards Viktor brought, curses included. */
  cards: string[];
  /** Trinkets Viktor brought on those cards (they ride with the match relics). */
  trinkets?: string[];
  /** Quirks Viktor brought on those cards, one per card (they ride with the match relics too). */
  quirks?: string[];
  /** Card rules versions the match was played under (engine/rulesVersions.ts). Missing: today's. */
  rules?: RulesVersions;
  /** Every action of the match, in order. */
  actions: ReplayAction[];
}

/** Viktor's side in Tower 1 and every boss fight. From Tower 2 a match node seeds it (README section 4, Colours). */
export const VIKTOR: Color = 'white';

/** Limits on a proof's size, so a sent record cannot make the server work forever. */
export const PROOF_LIMITS = { cards: 12, trinkets: 12, quirks: 12, actions: 1500 } as const;

/** Limits on a whole run: choices, matches, and match actions replayed in all. */
export const RUN_LIMITS = { actions: 380, matches: 30, replayed: 15000 } as const;

/** Extra plies the run check allows for each rematched stalemate (a long game that pays nothing). */
const REMATCH_PLIES = 500;

export interface StoryMatchSetup {
  node: MapNode;
  npc: StoryNpc;
  kind: RunMatchKind;
  seed: number;
  /** Viktor's colour: White in Tower 1 and against every boss, seeded per node from Tower 2. */
  viktor: Color;
  /** The opponent's fixed cards, in activation order (an Overgrown card last). */
  opponentCards: string[];
  /** The board card an Overgrown Path adds (Tower 3), also in `opponentCards`. */
  overgrown?: string;
  /** The Reflection (Tower 4): the opponent's cards are a copy of Viktor's picks (matchOpponentCards); `opponentCards` holds only its House Rules. */
  mirror?: boolean;
  /** Cards Viktor has outside his loadout: Full Flock at Madness 100, never in a boss fight (tower-5.md section 9). */
  viktorExtra: string[];
  /** Viktor's match relics from the run (Trinkets and Quirks come on top). */
  relics: string[];
  /** The opponent's match relics: a named opponent's one fixed Quirk (modifier-upgrades.md section 4). */
  opponentRelics?: string[];
  /**
   * The enemy's House Rules (version 3 runs, story-run-shop.md section 2), also
   * at the end of `opponentCards`. Never Viktor's. Empty for older runs.
   */
  houseRules: string[];
  /** The loadout draft Viktor picks in. */
  input: LoadoutDraftInput;
  /**
   * Viktor's match Boons from the run (story-run-shop.md section 1.2), targets
   * as White. Empty in boss fights: Board and Piece Boons stay off there.
   */
  boons: BoonPick[];
  /** Version 3 runs: Viktor may play Match Napkins in this match. */
  napkins?: boolean;
}

const MATCH_BOON_IDS: ReadonlySet<string> = new Set(Object.values(MATCH_BOONS));

/** The run's Boons that act in a match: Board and Piece Boons, never in a boss fight. Perks stay on the run. */
export function matchBoons(run: Pick<RunState, 'boons'>, boss: boolean): BoonPick[] {
  if (boss) return [];
  return (run.boons ?? []).filter(b => MATCH_BOON_IDS.has(b.id)).map(b => (b.target ? { id: b.id, target: b.target as Square } : { id: b.id }));
}

/** What `storyMatchSetup` reads from the run record. */
export type StorySetupRecord = Pick<RunRecord, 'teachingMap' | 'implemented' | 'costs'> & Partial<Pick<RunRecord, 'version' | 'housePool' | 'npcQuirks'>>;

/** Who Viktor plays at a match node. The first run meets the gentler versions. */
export function storyOpponent(session: RunSession, node: MapNode, firstRun: boolean): StoryNpc | null {
  // A run keeps the opponent loadouts it started with (npcForRun).
  return npcForRun(towerOpponent(session, node, firstRun), session.run);
}

function towerOpponent(session: RunSession, node: MapNode, firstRun: boolean): StoryNpc | null {
  if (node.type !== 'match' && node.type !== 'tough' && node.type !== 'boss') return null;
  const floor = session.map.floors[node.floor - 1] ?? [];
  if (session.run.tower === 2) return tower2Opponent(node, session.run.seed, floor);
  if (session.run.tower === 3) return tower3Opponent(node, session.run.seed, floor);
  if (session.run.tower === 4) return tower4Opponent(node, session.run.seed, floor);
  if (session.run.tower === 5) return tower5Opponent(node, session.run.seed, session.map);
  if (session.run.tower !== 1) return null;
  const npc = tower1Opponent(node, session.run.seed, floor);
  return firstRun ? firstRunNpc(npc) : npc;
}

/** The match waiting in a session: who, with what cards, from which seed. Null when no match is waiting. */
export function storyMatchSetup(session: RunSession, record: StorySetupRecord): StoryMatchSetup | null {
  const p = session.pending;
  if (p.t !== 'match') return null;
  const npc = storyOpponent(session, p.node, record.teachingMap);
  if (!npc) return null;
  const run = session.run;
  const boss = p.node.type === 'boss';
  const opponentCards = !boss
    ? [...npc.cards]
    : run.tower === 5
      ? flockCards().map(pick => pick.id)
    : run.tower === 4
      ? diplomatCards({ gossip: run.flags.includes(GOSSIP_FLAG), dossier: run.flags.includes(DOSSIER_NO_FLAG) }).map(pick => pick.id)
    : run.tower === 3
      ? groundskeeperCards({ notebook: run.flags.includes(NOTEBOOK_READ_FLAG) }).map(pick => pick.id)
    : run.tower === 2
      ? archivistCards({ short: run.flags.includes(ARCHIVE_PUT_BACK_FLAG) }).map(pick => pick.id)
      : prodigyCards({ margaretIgnored: run.flags.includes('margaret-ignored') }).map(pick => pick.id);
  const overgrown = boss ? null : overgrownCard(p.node, run, opponentCards, new Set(record.implemented));
  if (overgrown) opponentCards.push(overgrown);
  const kind: RunMatchKind = boss ? 'boss' : p.node.type === 'tough' ? 'tough' : 'match';
  // House Rules come last, after every card, and only from the run's pool (version 3).
  const pool = record.version === SHOP_RUN_VERSION ? new Set(record.housePool ?? []) : undefined;
  const houseRules = matchHouseRules({ tower: run.tower, kind, ...(p.node.content ? { content: p.node.content } : {}), ...(p.node.elite ? { elite: p.node.elite } : {}) }, pool);
  opponentCards.push(...houseRules);
  const base = towerSettings(run.tower).limits;
  // Deeper Pockets (Redemption Tree): extra budget for the whole run.
  const limits = run.bonusBudget ? { ...base, budget: base.budget + run.bonusBudget } : base;
  return {
    node: p.node,
    npc,
    kind,
    seed: p.seed,
    viktor: boss ? 'white' : nodeColour(p.node),
    opponentCards,
    ...(overgrown ? { overgrown } : {}),
    ...(npc.mirror ? { mirror: true } : {}),
    // Tower 5 only for now, so saved Tower 1 to 4 runs at Madness 100 replay as they were played.
    viktorExtra: run.tower === 5 && !boss && madness(run.loadout) >= 100 ? [FULL_FLOCK_ID] : [],
    relics: matchRelicIds(run),
    ...(run.napkins ? { napkins: true } : {}),
    // A named opponent's fixed Quirk, only on runs started with npcQuirks (older runs replay as played).
    // Not at an Elite: its House Rule is the one extra the enemy brings there.
    ...(npc.quirk && record.npcQuirks !== undefined && record.npcQuirks >= (npc.quirkRules ?? 1) && !p.node.elite ? { opponentRelics: [npc.quirk] } : {}),
    houseRules,
    boons: matchBoons(run, boss),
    input: {
      loadout: run.loadout,
      opponentIds: opponentCards,
      // The Calling Card (Tower 4): +1 budget in Tough Matches, the gatekeeper and the boss.
      limits: biggerTray(run, kind !== 'match' && run.relics.includes(RELIC_IDS.callingCard) ? { ...limits, budget: limits.budget + 1 } : limits),
      implementedIds: new Set(record.implemented),
      opponentName: npc.name,
      relics: run.relics,
      costs: runCosts(record),
      ...(boss && run.tower === 1 ? { bossBlocks: PRODIGY_DRAFT_BLOCKS } : {}),
      ...(boss && run.tower === 3 ? { bossBlocks: GROUNDSKEEPER_DRAFT_BLOCKS } : {}),
      ...(boss && run.tower === 5 ? { bossBlocks: FLOCK_DRAFT_BLOCKS } : {}),
    },
  };
}

/** The opponent's cards once Viktor has picked: the Reflection copies his owner cards, then adds its House Rules. */
export function matchOpponentCards(setup: Pick<StoryMatchSetup, 'opponentCards' | 'mirror' | 'input'> & { houseRules?: readonly string[] }, viktorCards: readonly string[]): string[] {
  return setup.mirror ? [...reflectionCards(viktorCards, setup.input.implementedIds), ...(setup.houseRules ?? [])] : [...setup.opponentCards];
}

/**
 * The run result of a Story match as it stands. A finished match counts as it
 * ended. A match left after a move is a loss, like resigning. Null for a match
 * left before any move: it starts again from the run.
 */
export function storyMatchResult(state: GameState, viktor: Color = VIKTOR): RunMatchResult | null {
  if (state.status === 'active') return state.moveHistory.length > 0 ? 'loss' : null;
  if (state.status === 'draw') return 'draw';
  const lost =
    (state.status === 'checkmate' && state.turn === viktor) ||
    (state.status === 'resigned' && state.resignedBy === viktor) ||
    (state.status === 'timeout' && state.timedOut === viktor) ||
    state.status === 'abandoned';
  return lost ? 'loss' : 'win';
}

/**
 * Actions a Story match may hold. A bot never resigns, offers a draw or runs
 * out of time (Story is untimed), so those would only come from a made-up record.
 */
function storyAction(action: unknown, viktor: Color): action is ReplayAction {
  if (!isReplayAction(action)) return false;
  switch (action.t) {
    case 'move': {
      const m = action.move;
      return shortStr(m.from, 4) && shortStr(m.to, 4) && [m.ability, m.dropType, m.spoiler, m.promotion].every(v => v === undefined || shortStr(v));
    }
    case 'touch':
      return shortStr(action.square, 4);
    case 'recalc':
      return shortStr(action.from, 4) && shortStr(action.to, 4);
    case 'shoo':
    case 'undo':
      return true;
    case 'resign':
      return action.color === viktor;
    case 'bossChoice':
      // The choice itself is checked by the boss when it applies (engine/bossChoice.ts).
      return isBossChoice(action.choice);
    case 'napkin':
      // The engine checks the Napkin when it applies (engine/napkins.ts); the run checks the hand (session.ts).
      return true;
    default:
      return false;
  }
}

const shortStr = (value: unknown, max = 40): boolean => typeof value === 'string' && value.length <= max;

const isIdList = (value: unknown, max: number): value is string[] =>
  Array.isArray(value) && value.length <= max && value.every(id => typeof id === 'string' && id.length <= 60);

/** A proof of the right shape, or null. */
export function readProof(raw: unknown, viktor: Color = VIKTOR): StoryMatchProof | null {
  if (!raw || typeof raw !== 'object') return null;
  const proof = raw as Record<string, unknown>;
  if (!isIdList(proof.cards, PROOF_LIMITS.cards)) return null;
  if (proof.trinkets !== undefined && !isIdList(proof.trinkets, PROOF_LIMITS.trinkets)) return null;
  if (proof.quirks !== undefined && !isIdList(proof.quirks, PROOF_LIMITS.quirks)) return null;
  // Only versions this server knows: a run from a newer build waits for the server to catch up.
  if (proof.rules !== undefined && !isRulesVersions(proof.rules, true)) return null;
  if (!Array.isArray(proof.actions) || proof.actions.length > PROOF_LIMITS.actions || !proof.actions.every(a => storyAction(a, viktor))) return null;
  return {
    cards: [...proof.cards],
    ...(proof.trinkets ? { trinkets: [...(proof.trinkets as string[])] } : {}),
    ...(proof.quirks ? { quirks: [...(proof.quirks as string[])] } : {}),
    ...(proof.rules ? { rules: { ...(proof.rules as RulesVersions) } } : {}),
    actions: proof.actions as ReplayAction[],
  };
}

/**
 * A sent move rebuilt from the board, like an online move (rooms.ts): only the
 * squares and the player's own choices (promotion, spoiler, ability) are kept,
 * so castling and en passant flags always come from the position.
 */
function rebuildMove(state: GameState, sent: Move): Move {
  // The streak payoff: game-core checks it when it is applied.
  if (sent.nuke) return { from: sent.from, to: sent.to, playerColor: sent.playerColor, nuke: true };
  if (sent.ability) {
    const ability: Move = { from: sent.from, to: sent.to, playerColor: sent.playerColor, ability: sent.ability };
    if (sent.dropType) ability.dropType = sent.dropType;
    if (sent.spoiler) ability.spoiler = sent.spoiler as Square;
    return ability;
  }
  const move: Move = { ...buildMove(state, sent.from, sent.to), playerColor: sent.playerColor };
  if (sent.promotion && isPromotionMove(state, sent.from, sent.to)) move.promotion = sent.promotion;
  if (sent.spoiler) move.spoiler = sent.spoiler as Square;
  return move;
}

/** Plays a Story match from its seed. Null when a card is missing or an action does not apply. */
/**
 * The capture streak in a Story match (engine/streak.ts): on in normal
 * matches, counter only in a boss fight, so the payoff never skips a boss's ending.
 */
export function storyStreakRules(kind: RunMatchKind | undefined): StreakRules {
  return kind === 'boss' ? 'show' : 'on';
}

export function replayStoryMatch(setup: Pick<StoryMatchSetup, 'seed' | 'opponentCards' | 'relics' | 'opponentRelics' | 'napkins'> & { viktor?: Color; viktorExtra?: readonly string[]; kind?: RunMatchKind; boons?: readonly BoonPick[] }, proof: StoryMatchProof, id = 'story'): GameState | null {
  if ([...proof.cards, ...setup.opponentCards].some(cardId => !modifierRegistry.get(cardId))) return null;
  try {
    const black = setup.viktor === 'black';
    const relics = {
      [black ? 'black' : 'white']: [...setup.relics, ...(proof.trinkets ?? []), ...(proof.quirks ?? [])],
      ...(setup.opponentRelics?.length ? { [black ? 'white' : 'black']: [...setup.opponentRelics] } : {}),
    };
    const viktorCards = [...proof.cards, ...(setup.viktorExtra ?? [])];
    const boons = setup.boons?.length ? { [black ? 'black' : 'white']: setup.boons } : undefined;
    let state = black
      ? startReplayState(id, setup.seed, setup.opponentCards, viktorCards, relics, storyStreakRules(setup.kind), proof.rules, boons)
      : startReplayState(id, setup.seed, viktorCards, setup.opponentCards, relics, storyStreakRules(setup.kind), proof.rules, boons);
    // Version 3 runs: Viktor may play one Match Napkin (engine/napkins.ts).
    if (setup.napkins) state = withNapkins(state, setup.viktor ?? VIKTOR, { boss: setup.kind === 'boss' });
    for (const sent of proof.actions) {
      const action: ReplayAction = sent.t === 'move' ? { t: 'move', move: rebuildMove(state, sent.move) } : sent;
      const next = applyReplayAction(state, action);
      if (!next) return null;
      state = next;
    }
    return state;
  } catch {
    return null;
  }
}

/** A Story match that replayed to the result the run recorded. */
export interface VerifiedMatch {
  /** Counts the run's matches from 0, like `storyDrop`. */
  index: number;
  kind: RunMatchKind;
  npcId: string;
  bot: StoryNpc['bot'];
  /** Viktor's colour in this match. */
  viktor: Color;
  result: RunMatchResult;
  cards: string[];
  trinkets: string[];
  /** Quirks Viktor brought, so the run records which were on. */
  quirks: string[];
  /** The board when the match ended. */
  state: GameState;
  /** Madness while it was played. */
  madness: number;
  /** The run up to the end of this match, for the Story achievements. */
  run: StoryRunFacts;
  /** A stalemate that was played again (RunRecord.stalemateRematch): no Mastery XP, no achievements. */
  rematched?: true;
  /** Its Trinket drop roll: its place among the run's matches, rematched stalemates skipped. */
  dropIndex: number;
}

export interface VerifyOptions {
  /**
   * The run as the server started it. The record's opening details (id, tower,
   * seed, map, rules version, bonuses, built cards, their costs and Tiers) must match it exactly, so a
   * player cannot pick a lucky seed, a teaching map, bonuses or a card pool.
   */
  issued?: Omit<RunRecord, 'actions'>;
  /** Checks the Trinkets Viktor brought on his cards. Without it, no Trinkets are accepted. */
  trinketsAllowed?: (cards: readonly string[], trinkets: readonly string[]) => boolean;
  /** Checks the Quirks Viktor brought on his cards (quirksAllowed with the server's Mastery). Without it, no Quirks are accepted. */
  quirksAllowed?: (cards: readonly string[], quirks: readonly string[]) => boolean;
  /**
   * When the server started the run (ms). A proof may not claim card rules older than
   * the ones in force then; a proof with no versions (from before them) tries the
   * versions in force then, today's, then the oldest.
   */
  startedAt?: number;
}

export type VerifiedRun =
  | { ok: true; session: RunSession; matches: VerifiedMatch[] }
  | { ok: false; reason: string; at: number };

/**
 * Plays a whole run again: every choice through the run rules and every match
 * through the engine. Fails at the first thing that does not check out.
 */
export function verifyStoryRun(record: RunRecord, options: VerifyOptions = {}): VerifiedRun {
  try {
    return verifyUnsafe(record, options);
  } catch {
    // A record that makes the rules throw is not a run that checks out.
    return { ok: false, reason: 'The run could not be checked.', at: 0 };
  }
}

const OPENING: readonly (keyof Omit<RunRecord, 'actions'>)[] = ['version', 'id', 'tower', 'seed', 'teachingMap', 'bonuses', 'implemented', 'costs', 'tiers', 'boonPool', 'napkinPool', 'housePool', 'offerRules', 'mapRules', 'npcQuirks', 'npcLoadouts', 'stalemateRematch', 'teachingLinks'];

const POOL_KEYS = ['boonPool', 'napkinPool', 'housePool'] as const;

/** Version 3 records carry the three shop pools; older ones carry none (shopPools.ts). */
function poolsFit(record: RunRecord): boolean {
  if (record.version !== 1 && record.version !== 2 && record.version !== SHOP_RUN_VERSION) return false;
  if (record.version !== SHOP_RUN_VERSION) return POOL_KEYS.every(key => record[key] === undefined);
  return POOL_KEYS.every(key => isIdList(record[key], 100));
}

function verifyUnsafe(record: RunRecord, options: VerifyOptions): VerifiedRun {
  const fail = (reason: string, at: number): VerifiedRun => ({ ok: false, reason, at });
  if (!record || typeof record !== 'object' || !Array.isArray(record.actions)) return fail('The run has no choices.', 0);
  if (record.actions.length > RUN_LIMITS.actions) return fail('The run has too many choices.', 0);
  if (!isIdList(record.implemented, 400)) return fail('The run has no card list.', 0);
  if (record.costs !== undefined && !isCostTable(record.costs, 400)) return fail('The run has a bad cost list.', 0);
  if (record.tiers !== undefined && !isTierTable(record.tiers, 400)) return fail('The run has a bad Tier list.', 0);
  if (!poolsFit(record)) return fail('The run has a bad shop list.', 0);
  if (record.offerRules !== undefined && !isOfferRules(record.offerRules)) return fail('The run has unknown offer rules.', 0);
  if (record.mapRules !== undefined && record.mapRules !== LONG_MAP_RULES) return fail('The run has unknown map rules.', 0);
  if (record.npcQuirks !== undefined && !isNpcQuirkRules(record.npcQuirks)) return fail('The run has unknown opponent Quirk rules.', 0);
  if (record.npcLoadouts !== undefined && !isNpcLoadoutRules(record.npcLoadouts)) return fail('The run has unknown opponent loadouts.', 0);
  if (record.stalemateRematch !== undefined && record.stalemateRematch !== STALEMATE_REMATCH_RULES) return fail('The run has unknown stalemate rules.', 0);
  if (record.teachingLinks !== undefined && record.teachingLinks !== TEACHING_LINKS_RULES) return fail('The run has unknown teaching map links.', 0);
  if (options.issued && OPENING.some(key => JSON.stringify(record[key]) !== JSON.stringify(options.issued![key]))) return fail('The run is not the one that was started.', 0);
  const ctx = recordContext(record);
  let session = newSession(record, ctx);
  const trail = new RunTrail(session);
  const matches: VerifiedMatch[] = [];
  let replayed = 0;
  for (let i = 0; i < record.actions.length; i++) {
    const action = record.actions[i];
    let played: Omit<VerifiedMatch, 'run' | 'dropIndex'> | null = null;
    if (action?.t === 'match') {
      const setup = storyMatchSetup(session, record);
      if (!setup) return fail('No match was waiting.', i);
      // Rematched stalemates do not count toward the limits: each may add a long game.
      const rematches = matches.filter(m => m.rematched).length;
      if (matches.length - rematches >= RUN_LIMITS.matches) return fail('The run has too many matches.', i);
      const proof = readProof(action.proof, setup.viktor);
      if (!proof) return fail('A match has no moves to check.', i);
      replayed += proof.actions.length;
      if (replayed > RUN_LIMITS.replayed + rematches * REMATCH_PLIES) return fail('The run is too long to check.', i);
      if (validateLoadoutPicks(proof.cards, setup.input).length > 0) return fail('A match brought cards the loadout could not.', i);
      const trinkets = proof.trinkets ?? [];
      if (trinkets.length > 0 && !options.trinketsAllowed?.(proof.cards, trinkets)) return fail('A match brought Trinkets that do not fit.', i);
      const quirks = proof.quirks ?? [];
      if (quirks.length > 0 && !options.quirksAllowed?.(proof.cards, quirks)) return fail('A match brought Quirks that are not unlocked.', i);
      const opponentCards = matchOpponentCards(setup, proof.cards);
      const cards = [...proof.cards, ...(setup.viktorExtra ?? []), ...opponentCards];
      // A map that leaves out a changed card plays it on version 1, so check the filled-in map.
      const rules = completeRules(proof.rules, cards);
      if (rules && options.startedAt !== undefined && rulesOlderThanAt(rules, options.startedAt)) return fail('A match used card rules older than the run.', i);
      // A proof from before rules versions: the match may have used older rules (docs/replays.md).
      const tries = rules ? [rules] : ruleCandidates(cards, options.startedAt !== undefined ? [options.startedAt] : []);
      let state: GameState | null = null;
      for (const rules of tries) {
        state = replayStoryMatch({ ...setup, opponentCards }, rules ? { ...proof, rules } : proof, `${record.id}:${matches.length}`);
        if (state) break;
      }
      if (!state) return fail('A match does not replay.', i);
      if (storyMatchResult(state, setup.viktor) !== action.result) return fail('A match result does not match its moves.', i);
      // A stalemate rematch needs a real stalemate, not another kind of draw.
      if (action.stalemate && !(state.status === 'draw' && state.drawReason === 'stalemate')) return fail('A match claims a stalemate it did not have.', i);
      // Breadcrumb Trail: the Feathers the run is paid must be the crumbs picked up in the match.
      if ((action.crumbs ?? 0) !== crumbFeathers(state, setup.viktor)) return fail('A match claims crumbs it did not pick up.', i);
      played = {
        index: matches.length,
        kind: setup.kind,
        npcId: setup.npc.id,
        bot: setup.npc.bot,
        viktor: setup.viktor,
        result: action.result,
        cards: proof.cards,
        trinkets,
        quirks,
        state,
        madness: madness(session.run.loadout),
      };
    }
    const step = stepRun(session, action, ctx);
    if (step.error) return fail(step.error, i);
    trail.step(action, step.session);
    // A stalemate that sends the match round again pays nothing; only the deciding game counts.
    const rematched = action.t === 'match' && action.stalemate === true && step.session.pending.t === 'match' && step.session.pending.rematch !== undefined;
    if (played) matches.push({ ...played, run: trail.facts(session, step.session, played.kind), dropIndex: matches.filter(m => !m.rematched).length, ...(rematched ? { rematched: true as const } : {}) });
    session = step.session;
  }
  return { ok: true, session, matches };
}

/** True once a run is over. */
export const runOver = (session: RunSession) => session.pending.t === 'over';

/**
 * The Madness a Tower was cleared at: the lowest Madness of any boss match (a drawn
 * boss is played again), so the whole final floor counts. Null unless the boss was beaten.
 */
export function clearMadness(run: RunState, matches: readonly VerifiedMatch[]): number | null {
  if (run.endReason !== 'bossWon') return null;
  const boss = matches.filter(m => m.kind === 'boss');
  return boss.length > 0 ? Math.min(...boss.map(m => m.madness)) : null;
}

/**
 * Viktor's Monocle (docs/progression.md section 4): the boss beaten with
 * Madness at 100 for the whole final floor, so every boss match (a drawn boss
 * is played again) was played at 100.
 */
export function monocleEarned(run: RunState, matches: readonly VerifiedMatch[]): boolean {
  if (run.endReason !== 'bossWon') return false;
  const boss = matches.filter(m => m.kind === 'boss');
  return boss.length > 0 && boss.every(m => m.madness >= 100);
}

export const MONOCLE_ID = 'avatar:viktors_monocle';

/** The match index the Time Capsule's extra drop roll is counted under (no run has this many matches). */
export const TIME_CAPSULE_DROP = 900;
/** The match index the Fairy Ring's extra drop roll is counted under. */
export const FAIRY_RING_DROP = 901;
/** The match index the Crypt of Lost Bread's extra drop roll is counted under (Tower 5). */
export const CRYPT_DROP = 902;
/** Old Friends wins (Tower 5) count their extra drop rolls from here, one per win. */
export const OLD_FRIENDS_DROP = 910;

export interface StoryRunRewards {
  /** Trinkets dropped by won matches, by match index. */
  drops: { match: number; trinket: string }[];
  /** Set once the run is over. */
  end: null | {
    prestige: number;
    firstClear: boolean;
    tower: TowerId;
    /** Tower clear items, the Monocle and Goth Gerald. */
    items: string[];
  };
}

/** What a verified run pays. `cleared` lists the Towers already beaten before this run. */
/** Goth Gerald, Gerald's companion skin from the Pigeon Who Was There (tower-5.md section 11). */
export const GOTH_GERALD_ID = 'companion:gerald_goth';

export function storyRunRewards(record: Pick<RunRecord, 'seed'>, verified: { session: RunSession; matches: readonly VerifiedMatch[] }, cleared: readonly TowerId[]): StoryRunRewards {
  const drops = verified.matches
    .filter(m => m.result === 'win')
    .map(m => ({ match: m.index, trinket: storyDrop(record.seed, m.dropIndex, verified.session.run.tower) }))
    .filter((d): d is { match: number; trinket: string } => d.trinket !== null);
  if (!runOver(verified.session)) return { drops, end: null };
  // The Time Capsule (Tower 2): one extra drop roll at run end, counted as match TIME_CAPSULE_DROP.
  if (verified.session.run.flags.includes(TIME_CAPSULE_FLAG)) {
    const trinket = storyDrop(record.seed, TIME_CAPSULE_DROP, verified.session.run.tower);
    if (trinket) drops.push({ match: TIME_CAPSULE_DROP, trinket });
  }
  // The Fairy Ring (Tower 3): one extra drop roll at run end, counted as match FAIRY_RING_DROP.
  if (verified.session.run.flags.includes(FAIRY_RING_FLAG)) {
    const trinket = storyDrop(record.seed, FAIRY_RING_DROP);
    if (trinket) drops.push({ match: FAIRY_RING_DROP, trinket });
  }
  // The Crypt of Lost Bread (Tower 5): one extra drop roll.
  if (verified.session.run.flags.includes(CRYPT_ROLL_FLAG)) {
    const trinket = storyDrop(record.seed, CRYPT_DROP, verified.session.run.tower);
    if (trinket) drops.push({ match: CRYPT_DROP, trinket });
  }
  // Each Old Friends win (Tower 5): one extra drop roll.
  verified.session.run.flags.filter(f => f.startsWith(OLD_FRIENDS_WON_PREFIX)).forEach((_, i) => {
    const trinket = storyDrop(record.seed, OLD_FRIENDS_DROP + i, verified.session.run.tower);
    if (trinket) drops.push({ match: OLD_FRIENDS_DROP + i, trinket });
  });
  const run = verified.session.run;
  const firstClear = run.endReason === 'bossWon' && !cleared.includes(run.tower);
  const items = [
    ...(firstClear ? storyClearRewards(run.tower) : []),
    ...(monocleEarned(run, verified.matches) ? [MONOCLE_ID] : []),
    // Beating the Pigeon Who Was There (Tower 5) gives Goth Gerald.
    ...(run.flags.includes(WAS_THERE_WON_FLAG) ? [GOTH_GERALD_ID] : []),
  ];
  return { drops, end: { prestige: runPrestige(run, firstClear), firstClear, tower: run.tower, items } };
}
