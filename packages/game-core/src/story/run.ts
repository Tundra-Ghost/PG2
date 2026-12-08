import { ALL_MODIFIERS } from '../modifiers/data';
import { prngStep } from '../engine/prng';
import { towerFloors, towerSettings, type TowerId } from './towers';
import { RELIC_IDS } from './relicIds';

/**
 * Story run state (docs/story/README.md, sections 1, 3 and 6). Pure data and
 * pure reducers: every function returns a new state and never mutates.
 */

export type RunStatus = 'active' | 'won' | 'lost' | 'abandoned';

/** Why a run ended. */
export type RunEndReason = 'bossWon' | 'bossLost' | 'composure' | 'abandoned';

/** The kind of match node a result came from. */
export type RunMatchKind = 'match' | 'tough' | 'boss';

export type RunMatchResult = 'win' | 'loss' | 'draw';

export interface RunState {
  tower: TowerId;
  /** The run seed. Maps, offers and stock all come from it. */
  seed: number;
  /** The run's PRNG state, advanced by every seeded run choice. */
  rngState: number;
  /** The floor Viktor is on, 1 to the Tower's floor count. */
  floor: number;
  /** Floors cleared so far (a node finished, win or lose, run still going). */
  floorsCleared: number;
  composure: number;
  maxComposure: number;
  feathers: number;
  /** Card ids Viktor owns this run, at most one copy each. */
  loadout: string[];
  /** Relic ids, at most MAX_RELICS. */
  relics: string[];
  toughWins: number;
  /** Boss draws so far (each costs 1 Composure and replays the fight). */
  bossDraws: number;
  /** Curses removed at the Roost this run; each removal costs more. */
  curseRemovals: number;
  /** Story flags set by events, e.g. 'margaret-ignored'. */
  flags: string[];
  status: RunStatus;
  endReason: RunEndReason | null;
  /**
   * Version 3 runs only (docs/design/story-run-shop.md): the Napkins in hand, in
   * the order gained. Unset on version 1 and 2 runs, which have no shop.
   */
  napkins?: string[];
  /** Version 3 runs only: the Boons Viktor owns, with the starting square a Piece Boon targets (for White). */
  boons?: RunBoon[];
  /** Version 3 runs only: a PRNG stream of its own for Napkin and Boon draws, so the shop never moves the run's other offers. */
  shopRng?: number;
  /**
   * Runs with fresh offers (RunRecord.offerRules 2 or 3): every card offered by a reward
   * this run (on rules 3, the Roost shelf and its rerolls too), so the next offers show
   * unseen cards first. Unset on older runs.
   */
  offered?: string[];
  /** Offer rules 3 (#812): the Roost's card shelf shows unseen cards first, and its cards count as offered. */
  freshRoost?: true;
  /** Runs on the longer map (RunRecord.mapRules 2): more floors. Unset on older runs and on Tower 1's teaching map. */
  longMap?: true;
  /**
   * The Story opponent loadouts the run started with. true: loadouts 1
   * (RunRecord.npcLoadouts 1, the 8 Dec 2026 loadouts, StoryNpc.loadoutV1). 2: loadouts 2
   * (after the Phase 2 costs, StoryNpc.loadoutV2), every fixed loadout 8 points or less.
   * 3: loadouts 3, no fixed opponent carries Ctrl+Z (a card no bot can press).
   * Unset on older runs, whose opponents keep the loadouts they had when the run started
   * (StoryNpc.before). See npcForRun.
   */
  npcLoadouts?: true | 2 | 3;
  /** Deeper Pockets (Redemption Tree): extra loadout draft budget. Unset: none. */
  bonusBudget?: number;
  /** Sweeping Up (Redemption Tree): Feathers off every curse removal. Unset: none. */
  curseDiscount?: number;
}

/** The run's floor count, boss included. */
export function runFloors(state: Pick<RunState, 'tower' | 'longMap'>): number {
  return towerFloors(state.tower, state.longMap === true);
}

/** A Boon Viktor owns. `target` is a Piece Boon's starting square as White; it mirrors when Viktor plays Black. */
export interface RunBoon {
  id: string;
  target?: string;
}

export const MAX_RELICS = 3;

/** Relics Viktor can hold: 4 with the Diplomatic Pouch (tower-4.md section 7). */
export function maxRelics(state: Pick<RunState, 'relics'>): number {
  return state.relics.includes('diplomatic-pouch') ? MAX_RELICS + 1 : MAX_RELICS;
}

/** The Diplomatic Pouch cannot be swapped out while it holds a fourth relic. */
export function pouchHeld(state: Pick<RunState, 'relics'>, replaceId: string): boolean {
  return replaceId === 'diplomatic-pouch' && state.relics.length > MAX_RELICS;
}

/** Whether a new relic fits without replacing one (the Pouch brings its own slot). */
export function relicRoom(state: Pick<RunState, 'relics'>, newId: string): boolean {
  return state.relics.length < maxRelics({ relics: [...state.relics, newId] });
}

export const POUCH_HELD = 'The Diplomatic Pouch holds your fourth relic. Replace another one.';

/** Set once a Tower's gatekeeper is beaten. */
export const GATEKEEPER_FLAG = 'gatekeeper-won';
/** Extra Prestige for beating a gatekeeper (README section 13). */
export const GATEKEEPER_PRESTIGE = 2;

/** Feathers paid per match result (README section 3). */
export const MATCH_FEATHERS: Readonly<Record<Exclude<RunMatchKind, 'boss'>, number>> = { match: 20, tough: 30 };
export const LOSS_FEATHERS = 5;
export const SKIP_CARD_FEATHERS = 8;
export const GOLD_STAR_FEATHERS = 5;

/** Run-start bonuses from the Redemption Tree (README section 7). */
export interface RunStartBonuses {
  /** Thick Skin: Composure starts (and caps) at this instead. */
  composure?: number;
  /** Bread in Pocket: Feathers start at this instead. */
  feathers?: number;
  /** Opening Theory: the free starting card comes from this many, not 3. */
  starterChoices?: number;
  /** Deeper Pockets: extra loadout draft budget. */
  budget?: number;
  /** Sweeping Up: Feathers off every curse removal at the Roost. */
  curseDiscount?: number;
  /** Familiar Faces: pick 1 of 2 relics after the starting card. */
  starterRelics?: boolean;
}

/** Set at run start by Familiar Faces: the starting pick is followed by a relic pick. */
export const STARTER_RELICS_FLAG = 'familiar-faces';

export interface StartRunOptions {
  tower: TowerId;
  seed: number;
  /** The free starting card, if picked already. */
  startingCard?: string | null;
  bonuses?: RunStartBonuses;
}

export function startRun({ tower, seed, startingCard = null, bonuses = {} }: StartRunOptions): RunState {
  const settings = towerSettings(tower);
  const composure = bonuses.composure ?? settings.startComposure;
  return {
    tower,
    seed: seed | 0,
    rngState: seed | 0,
    floor: 1,
    floorsCleared: 0,
    composure,
    maxComposure: composure,
    feathers: bonuses.feathers ?? settings.startFeathers,
    loadout: startingCard ? [startingCard] : [],
    relics: [],
    toughWins: 0,
    bossDraws: 0,
    curseRemovals: 0,
    flags: [],
    status: 'active',
    endReason: null,
    ...(bonuses.budget ? { bonusBudget: bonuses.budget } : {}),
    ...(bonuses.curseDiscount ? { curseDiscount: bonuses.curseDiscount } : {}),
    ...(bonuses.starterRelics ? { flags: [STARTER_RELICS_FLAG] } : {}),
  };
}

/** Draws a float in [0, 1) from the run's PRNG. Returns it with the next state. */
export function runRandom(state: RunState): [number, RunState] {
  const [f, next] = prngStep(state.rngState);
  return [f, { ...state, rngState: next }];
}

/** Feathers a match pays: full on a win, half (rounded down) on a draw, a little on a loss. */
export function matchFeathers(kind: RunMatchKind, result: RunMatchResult): number {
  if (kind === 'boss') return 0;
  const full = MATCH_FEATHERS[kind];
  if (result === 'win') return full;
  if (result === 'draw') return Math.floor(full / 2);
  return LOSS_FEATHERS;
}

/**
 * What a finished match does to the run (README section 1).
 * - Regular or Tough: a loss or a draw costs 1 Composure (#341). At 0 Composure the run ends.
 *   A loss turned into a draw by The Crumpled Draw Offer costs nothing: that is the relic.
 * - Boss: a win ends the run as won; a loss ends it as lost, whatever Composure is left.
 *   A draw costs 1 Composure and the boss is replayed with a new seed while Composure remains.
 * A finished non-boss match clears the floor and moves Viktor up one.
 */
/** A run from a version 1 record: draws outside the boss are free, and a second boss draw is a loss. */
export const RULES_V1_FLAG = 'rules-v1';

export function finishMatch(state: RunState, kind: RunMatchKind, result: RunMatchResult): RunState {
  if (state.status !== 'active') return state;
  // Scouting (Perch, Nap Time) shows the next match's cards only.
  if (state.flags.includes('scout-next')) state = { ...state, flags: state.flags.filter(f => f !== 'scout-next') };
  // The Masked Ball's watch (Tower 4) shows two matches: one is left after this match.
  if (state.flags.includes('scout-two-left')) state = { ...state, flags: state.flags.filter(f => f !== 'scout-two-left') };
  if (state.flags.includes('scout-two')) state = { ...state, flags: [...state.flags.filter(f => f !== 'scout-two'), 'scout-two-left'] };
  // The Pigeon Whistle (Tower 5): three matches in all, so one more stage.
  if (state.flags.includes('scout-three')) state = { ...state, flags: [...state.flags.filter(f => f !== 'scout-three'), 'scout-two'] };
  if (kind === 'boss') {
    if (result === 'win') return endRun({ ...state, floorsCleared: state.floorsCleared + 1 }, 'bossWon');
    const v1 = state.flags.includes(RULES_V1_FLAG);
    if (result === 'loss' || (v1 && state.bossDraws >= 1)) return endRun(state, 'bossLost');
    const composure = Math.max(0, state.composure - 1);
    // The replay gets a new seed: the caller draws it with runRandom from here.
    const [, rngState] = prngStep(state.rngState);
    const next = { ...state, composure, rngState, bossDraws: state.bossDraws + 1 };
    return composure === 0 ? endRun(next, 'composure') : next;
  }
  // The Crumpled Draw Offer: once per run, a lost match counts as a draw. Then it is used up.
  let saved = false;
  if (result === 'loss' && state.relics.includes(RELIC_IDS.crumpledDrawOffer)) {
    state = { ...state, relics: state.relics.filter(id => id !== RELIC_IDS.crumpledDrawOffer) };
    result = 'draw';
    saved = true;
  }
  // Gold Star Sticker: +5 Feathers for every match won.
  const bonus = result === 'win' && state.relics.includes(RELIC_IDS.goldStarSticker) ? GOLD_STAR_FEATHERS : 0;
  const free = result === 'win' || saved || (result === 'draw' && state.flags.includes(RULES_V1_FLAG));
  const composure = free ? state.composure : Math.max(0, state.composure - 1);
  const next: RunState = {
    ...state,
    composure,
    feathers: state.feathers + matchFeathers(kind, result) + bonus,
    toughWins: state.toughWins + (kind === 'tough' && result === 'win' ? 1 : 0),
  };
  if (composure === 0) return endRun(next, 'composure');
  return clearFloor(next);
}

/** Marks the current floor done and moves up one (events, Roost, Perch and matches). */
export function clearFloor(state: RunState): RunState {
  if (state.status !== 'active') return state;
  const last = runFloors(state);
  // The boss floor is cleared only by beating the boss (finishMatch).
  if (state.floor >= last) return state;
  return { ...state, floorsCleared: state.floorsCleared + 1, floor: state.floor + 1 };
}

/** Ends the run. A run that already ended stays as it was. */
export function endRun(state: RunState, reason: RunEndReason): RunState {
  if (state.status !== 'active') return state;
  const status: RunStatus = reason === 'bossWon' ? 'won' : reason === 'abandoned' ? 'abandoned' : 'lost';
  return { ...state, status, endReason: reason };
}

/** Changes Composure, clamped to 0..max. Reaching 0 ends the run. */
export function changeComposure(state: RunState, delta: number): RunState {
  if (state.status !== 'active') return state;
  const composure = Math.max(0, Math.min(state.maxComposure, state.composure + delta));
  const next = { ...state, composure };
  return composure === 0 ? endRun(next, 'composure') : next;
}

export function canAfford(state: RunState, price: number): boolean {
  return state.feathers >= price;
}

/** Changes Feathers. A spend Viktor cannot afford changes nothing. */
export function changeFeathers(state: RunState, delta: number): RunState {
  if (state.status !== 'active' || state.feathers + delta < 0) return state;
  return { ...state, feathers: state.feathers + delta };
}

/** Adds a card to the loadout. Owning it already changes nothing. */
export function addCard(state: RunState, cardId: string): RunState {
  if (state.status !== 'active' || state.loadout.includes(cardId)) return state;
  return birdseed(state, { ...state, loadout: [...state.loadout, cardId] });
}

export function removeCard(state: RunState, cardId: string): RunState {
  if (state.status !== 'active') return state;
  return birdseed(state, { ...state, loadout: state.loadout.filter(id => id !== cardId) });
}

/** The Birdseed Pouch (tower-5.md section 7) pays this each time the Madness state changes. */
export const BIRDSEED_FEATHERS = 15;

function birdseed(before: RunState, after: RunState): RunState {
  if (!after.relics.includes(RELIC_IDS.birdseedPouch)) return after;
  if (madnessState(madness(before.loadout)) === madnessState(madness(after.loadout))) return after;
  return { ...after, feathers: after.feathers + BIRDSEED_FEATHERS };
}

/** Adds a relic if there is room and it is not held. Use replaceRelic when full. */
export function addRelic(state: RunState, relicId: string): RunState {
  if (state.status !== 'active' || state.relics.includes(relicId) || !relicRoom(state, relicId)) return state;
  const added = gnome({ ...state, relics: [...state.relics, relicId] }, relicId, 1);
  // Margaret's Name Tag (Tower 5): recover 1 Composure now.
  return relicId === RELIC_IDS.margaretsNameTag ? changeComposure(added, 1) : added;
}

export function replaceRelic(state: RunState, oldId: string, newId: string): RunState {
  if (state.status !== 'active' || !state.relics.includes(oldId) || state.relics.includes(newId) || pouchHeld(state, oldId)) return state;
  const swapped = gnome({ ...state, relics: state.relics.map(id => (id === oldId ? newId : id)) }, oldId, -1);
  return gnome(swapped, newId, 1);
}

/**
 * The Garden Gnome (tower-3.md section 7) and Viktor's Old Scoresheet
 * (tower-5.md section 7): +1 max Composure and +1 Composure while held.
 */
function gnome(state: RunState, relicId: string, delta: 1 | -1): RunState {
  if (relicId !== RELIC_IDS.gardenGnome && relicId !== RELIC_IDS.viktorsOldScoresheet) return state;
  const maxComposure = state.maxComposure + delta;
  return { ...state, maxComposure, composure: Math.max(1, Math.min(maxComposure, state.composure + delta)) };
}

/**
 * Curses are the Category B cards with a curse level (bible: "Curses fill the
 * Madness Meter"). Their rating is that level. Other cards can carry a curse
 * level or a negative cost (Elephant In The Room), but they are not curses.
 */
const CURSE_RATINGS = new Map(
  ALL_MODIFIERS.filter(card => card.category === 'B' && card.curseLevel > 0).map(card => [card.id, card.curseLevel]),
);

export function isCurse(cardId: string): boolean {
  return CURSE_RATINGS.has(cardId);
}

/** A card's curse rating: 0 for a card that is not a curse. */
export function curseRating(cardId: string): number {
  return CURSE_RATINGS.get(cardId) ?? 0;
}

/** The loadout's curses. They are always brought to every match. */
export function loadoutCurses(loadout: readonly string[]): string[] {
  return loadout.filter(isCurse);
}

/** Madness = total curse rating of loadout curses × 10, capped at 100 (README section 6). */
export function madness(loadout: readonly string[]): number {
  const total = loadout.reduce((sum, id) => sum + curseRating(id), 0);
  return Math.min(100, total * 10);
}

export type MadnessState = 'Composed' | 'Unsettled' | 'Unravelling' | 'Lost' | 'Full Flock';

/** The five Madness states (art direction 2.3). */
export function madnessState(value: number): MadnessState {
  if (value >= 100) return 'Full Flock';
  if (value >= 76) return 'Lost';
  if (value >= 51) return 'Unravelling';
  if (value >= 26) return 'Unsettled';
  return 'Composed';
}

/** Prestige Tokens a run pays at its end (README section 7). */
export function runPrestige(state: RunState, firstClear: boolean): number {
  let tokens = state.floorsCleared + state.toughWins;
  // A gatekeeper win pays 2 extra (README section 13).
  if (state.flags.includes(GATEKEEPER_FLAG)) tokens += GATEKEEPER_PRESTIGE;
  if (state.endReason === 'bossWon') tokens += 5 + (firstClear ? 5 : 0);
  return tokens;
}

/** Sets a story flag. Setting it twice changes nothing. */
export function setFlag(state: RunState, flag: string): RunState {
  if (state.flags.includes(flag)) return state;
  return { ...state, flags: [...state.flags, flag] };
}

/** Clears a story flag. */
export function clearFlag(state: RunState, flag: string): RunState {
  return state.flags.includes(flag) ? { ...state, flags: state.flags.filter(f => f !== flag) } : state;
}
