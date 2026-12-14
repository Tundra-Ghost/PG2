import {
  modifierRegistry,
  replayRun,
  runPrestige,
  snapshotCosts,
  snapshotTiers,
  snapshotRunPools,
  rareNapkinUnlocks,
  runCountsAsFinished,
  SHOP_RUN_VERSION,
  LONG_MAP_RULES,
  NPC_LOADOUT_RULES,
  NPC_QUIRK_RULES,
  STALEMATE_REMATCH_RULES,
  TEACHING_LINKS_RULES,
  storyDropIndex,
  cleanTree,
  treeBlocker,
  treeBonuses,
  treeNode,
  OFFER_RULES,
  stepRun,
  storyClearRewards,
  storyDrop,
  GOTH_GERALD_ID,
  WAS_THERE_WON_FLAG,
  TOWER_5_EPILOGUE,
  recordContext,
  replayStoryMatch,
  storyMatchSetup,
  storyRunFacts,
  type GameState,
  type RunAction,
  type RunMatchResult,
  type RunRecord,
  type RunSession,
  type StoryLine,
  type StoryMatchProof,
  type StoryRunFacts,
  type TowerId,
} from '@pigeon-chess/game-core';
import { STORY_PAID_EVENT, reportItemsFound, reportStoryDrop } from '../progression';
import { syncStoryRun } from '../online/account';
import type { StoryMatchSpec } from '../components/Story/StoryScreen';
import { isRulesVersions, ruleCandidates } from '@pigeon-chess/game-core';
import type { SavedAction } from '../savedBotGames';
import type { MatchChatEntry } from '../matchChat';
import type { StoryVoiceMemory } from './storyVoices';

import { napkinsPlayedBy, recordNapkinsPlayed } from './napkinAlbum';
/**
 * The Story run save (docs/story/README.md section 11). The run is kept as
 * its record (seed plus every choice) and rebuilt with `replayRun`, so a
 * closed tab never loses a run. Loads with the game code, not the menu.
 */

const KEY = 'pigeon-chess:story:v1';

export interface StorySave {
  /** The run in progress, or the last finished run until a new one starts. */
  record: RunRecord | null;
  /** Prestige Tokens earned across runs (README section 7). Never lost. */
  prestige: number;
  /** Runs finished, win or lose. The first Tower 1 run uses the teaching map. */
  runsFinished: number;
  /** Towers whose boss has been beaten. */
  cleared: TowerId[];
  /** Runs with at least one match played, for Rare Napkin unlocks (quit runs with no match never count). */
  runsPlayed?: number;
  /** Runs finished per Tower: a Tower's first run gets its first-run content (Tower 2's Stopped Clock and tips). */
  towerRuns?: Partial<Record<TowerId, number>>;
  /** The Tower 5 epilogue has played (it follows the first Flock win only). */
  epilogueSeen?: boolean;
  /** The credits are owed: set with the epilogue, cleared when the credits open. A player who leaves mid-epilogue gets them next time. */
  creditsPending?: boolean;
  /** The run id whose Prestige was already paid. */
  paidRunId: string | null;
  /**
   * A server-checked run (id starts `srv-`): how many choices the server has
   * checked, and a friendly note when it would not pay the run.
   */
  checked?: { runId: string; through: number; note: string | null };
  /** Redemption Tree nodes bought with this device's Prestige (guests; redemption.ts). Missing: none. */
  tree?: string[];
}

const EMPTY: StorySave = { record: null, prestige: 0, runsFinished: 0, cleared: [], paidRunId: null };

/** Runs the server started and checks. Older runs and guests' runs stay local. */
export const isServerRun = (record: RunRecord | null): boolean => Boolean(record?.id.startsWith('srv-'));



export function readStorySave(): StorySave {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...EMPTY };
    const parsed = JSON.parse(raw) as Partial<StorySave>;
    return { ...EMPTY, ...parsed };
  } catch {
    return { ...EMPTY };
  }
}

export function writeStorySave(save: StorySave): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(save));
  } catch {
    // Storage full or blocked: the run keeps going in memory.
  }
}

function builtIds(): string[] {
  return modifierRegistry.getAll().map(def => def.id);
}

/** A Tower's first run: Tower 1's teaching map, Tower 2's Stopped Clock, Tower 3's Compost Day, Tower 4's Cloakroom Ticket, Tower 5's Bread at the Door, and their tips. */
export function isFirstRun(save: StorySave, tower: TowerId): boolean {
  if (tower === 1) return save.runsFinished === 0;
  if (tower >= 2 && tower <= 5) return !save.towerRuns?.[tower];
  return false;
}

/** A new run. `issued` is a run the server started for a signed-in player; without it the run is local. */
export function newRun(save: StorySave, tower: TowerId = 1, issued: RunRecord | null = null, noUpgrades = false): StorySave {
  if (issued) return { ...save, record: { ...issued, actions: [] }, checked: { runId: issued.id, through: 0, note: null } };
  const record: RunRecord = {
    version: SHOP_RUN_VERSION,
    id: `run-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e6).toString(36)}`,
    tower,
    seed: (Math.random() * 0x7fffffff) | 0,
    teachingMap: isFirstRun(save, tower),
    // The Redemption Tree upgrades owned now, frozen into the run.
    bonuses: noUpgrades ? {} : treeBonuses(tower, cleanTree(save.tree)),
    implemented: builtIds(),
    // The shop content when the run started, so new Boons or Napkins never change it.
    ...snapshotRunPools(rareNapkinUnlocks(save)),
    // Rewards and the Roost skip cards already offered this run.
    offerRules: OFFER_RULES,
    // The longer maps (docs/design/story-longer-towers-and-upgrades.md).
    mapRules: LONG_MAP_RULES,
    // Named opponents bring their fixed Quirk (modifier-upgrades.md section 4).
    npcQuirks: NPC_QUIRK_RULES,
    // Named opponents bring today's loadouts (loadouts 3: 8 points or less after the Phase 2 costs, and no Ctrl+Z, which bots cannot use).
    npcLoadouts: NPC_LOADOUT_RULES,
    // A stalemate is played again, twice at most, with no Composure lost.
    stalemateRematch: STALEMATE_REMATCH_RULES,
    // Tower 1's teaching map with paths that never cross (#1064).
    teachingLinks: TEACHING_LINKS_RULES,
    actions: [],
  };
  // The run keeps today's card costs, so a later balance change never breaks it.
  record.costs = snapshotCosts(record.implemented);
  // And today's card Tiers (Tower 5 offers draw by Tier), for the same reason.
  record.tiers = snapshotTiers(record.implemented);
  return { ...save, record };
}

/**
 * Buys a Redemption Tree node with this device's Prestige (a guest's tree).
 * Returns the new save, or the reason it cannot be bought.
 */
export function buyLocalTree(save: StorySave, nodeId: string): StorySave | string {
  const owned = cleanTree(save.tree);
  const blocker = treeBlocker(owned, save.prestige, nodeId);
  if (blocker) return blocker;
  return { ...save, prestige: save.prestige - treeNode(nodeId)!.cost, tree: cleanTree([...owned, nodeId]) };
}

/** The run rebuilt from its record. */
export function sessionOf(record: RunRecord): RunSession {
  return replayRun(record).session;
}

/**
 * Applies one run choice and keeps it. Pays Prestige once when the run ends.
 * Returns the error text when the choice does not fit the run.
 */
export function applyRunAction(save: StorySave, action: RunAction): { save: StorySave; error: string | null } {
  if (!save.record) return { save, error: 'No run in progress.' };
  const before = sessionOf(save.record);
  const step = stepRun(before, action, recordContext(save.record));
  if (step.error) return { save, error: step.error };
  // The Napkin Album: each Napkin the first time it is played (story-run-shop.md section 3.5).
  recordNapkinsPlayed(napkinsPlayedBy(action));
  // The server check runs on its own; keep what it last wrote, not this screen's older copy.
  const stored = readStorySave();
  const checked = stored.record?.id === save.record.id ? stored.checked : save.checked;
  let next: StorySave = { ...save, ...(checked ? { checked } : {}), record: { ...save.record, actions: [...save.record.actions, action] } };
  if (step.session.pending.t === 'over' && next.paidRunId !== save.record.id) {
    const run = step.session.run;
    const firstClear = run.endReason === 'bossWon' && !save.cleared.includes(run.tower);
    next = {
      ...next,
      prestige: next.prestige + runPrestige(run, firstClear),
      runsFinished: next.runsFinished + 1,
      runsPlayed: (next.runsPlayed ?? 0) + (runCountsAsFinished(next.record!.actions) ? 1 : 0),
      towerRuns: { ...next.towerRuns, [run.tower]: (next.towerRuns?.[run.tower] ?? 0) + 1 },
      cleared: firstClear ? [...next.cleared, run.tower] : next.cleared,
      paidRunId: save.record.id,
    };
  }
  writeStorySave(next);
  // A server-checked run is paid by the server: send the choices after each match and at the end.
  if (isServerRun(save.record)) {
    if (action.t === 'match' || step.session.pending.t === 'over') void checkStoryRun();
    return { save: next, error: null };
  }
  // A Story win can drop a Trinket (owner decision 3).
  if (action.t === 'match' && action.result === 'win') {
    // The roll skips rematched stalemates, as the server's (storyDropIndex).
    const match = storyDropIndex(save.record.actions, save.record.actions.filter(a => a.t === 'match').length);
    const drop = storyDrop(save.record.seed, match, save.record.tower);
    if (drop) reportStoryDrop(save.record.seed, match, save.record.tower);
  }
  if (next.cleared.length > save.cleared.length) reportItemsFound(next.cleared.filter(t => !save.cleared.includes(t)).flatMap(storyClearRewards));
  // Beating the Pigeon Who Was There (Tower 5) gives Goth Gerald, once the run is over (like the server).
  if (step.session.pending.t === 'over' && before.pending.t !== 'over' && step.session.run.flags.includes(WAS_THERE_WON_FLAG)) reportItemsFound([GOTH_GERALD_ID]);
  return { save: next, error: null };
}

/**
 * Back from a Story match: the first Flock win plays the epilogue, once
 * (tower-5.md section 10), then the credits. Returns the lines and the save marked as seen.
 */
export function takeEpilogue(save: StorySave, npcId: string | undefined, result: RunMatchResult): { save: StorySave; lines: readonly StoryLine[] } {
  if (npcId !== 'npc:flock' || result !== 'win' || save.epilogueSeen) return { save, lines: [] };
  return { save: { ...save, epilogueSeen: true, creditsPending: true }, lines: TOWER_5_EPILOGUE };
}

/** Called by the match screen when a Story match ends. `proof` lets the server play it again. */
export function finishStoryMatch(result: RunMatchResult, proof?: StoryMatchProof, crumbs = 0, stalemate = false): void {
  clearStoryMatch();
  const save = readStorySave();
  const session = save.record ? sessionOf(save.record) : null;
  if (session?.pending.t !== 'match') return;
  // Breadcrumb Trail: the Feathers picked up in the match ride with the result, and the server checks them.
  // A stalemate on a run with rematches says so: the run plays the match again (RunRecord.stalemateRematch).
  const rematch = stalemate && result === 'draw' && save.record?.stalemateRematch !== undefined;
  applyRunAction(save, { t: 'match', result, ...(proof ? { proof } : {}), ...(crumbs ? { crumbs } : {}), ...(rematch ? { stalemate: true as const } : {}) });
}

/**
 * The run facts for a Story match that just ended (story/runFacts.ts), for its
 * achievements. Read from the run as it stood when the match began, so it does
 * not matter whether the result was saved yet. Null for a match from another run.
 */
export function storyRunFactsFor(spec: Pick<StoryMatchSpec, 'run' | 'trinkets' | 'quirks' | 'rules'>, result: RunMatchResult, proof?: StoryMatchProof, crumbs = 0, stalemate = false): StoryRunFacts | null {
  const record = readStorySave().record;
  if (!spec.run || !record || record.id !== spec.run.id || record.actions.length < spec.run.at) return null;
  // A stalemate on a run with rematches is stepped as the run steps it (played again, not a draw).
  return storyRunFacts({ ...record, actions: record.actions.slice(0, spec.run.at) }, result, proof ?? { cards: [], trinkets: spec.trinkets ?? [], ...(spec.quirks?.length ? { quirks: spec.quirks } : {}), ...(spec.rules ? { rules: spec.rules } : {}), actions: [] }, crumbs, stalemate && result === 'draw' && record.stalemateRematch !== undefined);
}

let checking: Promise<void> | null = null;

/**
 * Sends a server-checked run's choices to be checked and paid. Safe to call any
 * time: it does nothing for local runs, and a server that cannot be reached is
 * tried again next time. A run the server will not pay keeps going, with a note.
 */
export function checkStoryRun(): Promise<void> {
  if (checking) return checking.then(() => checkStoryRun());
  const save = readStorySave();
  const record = save.record;
  if (!record || !isServerRun(record)) return Promise.resolve();
  const checked = save.checked?.runId === record.id ? save.checked : { runId: record.id, through: 0, note: null };
  if (checked.note !== null || record.actions.length <= checked.through) return Promise.resolve();
  const through = record.actions.length;
  checking = Promise.resolve()
    .then(() => syncStoryRun(record.id, record.actions))
    .then(reply => {
      // No answer, or the server asked to try later: nothing was decided.
      if (!reply || (!reply.ok && reply.retry)) return;
      const latest = readStorySave();
      if (latest.record?.id !== record.id) return;
      writeStorySave({ ...latest, checked: { runId: record.id, through, note: reply.ok ? null : reply.note } });
      if (reply.ok && typeof window !== 'undefined') window.dispatchEvent(new CustomEvent(STORY_PAID_EVENT, { detail: reply.granted }));
    })
    .catch(() => {
      // Offline or signed out: tried again on the next match or visit.
    })
    .finally(() => {
      checking = null;
    });
  return checking;
}

/**
 * The Story match on the board, kept after every action so a reload or a closed
 * tab picks it up where it stopped. Like a bot game save it keeps the actions,
 * not the board: the match is rebuilt with `replayStoryMatch`, the same replay
 * the server checks, so a resumed match ends exactly as it would have.
 * Boss phases and boss state live in the game state and come back with it.
 */
const MATCH_KEY = 'pigeon-chess:story:match:v1';

export interface StoryMatchSave {
  /** The board's game id. */
  id: string;
  /** The run this match belongs to. */
  runId: string;
  /** How many run choices were made when the match started: the match is the next one. */
  at: number;
  /** The match as the app started it, Trinkets included. */
  spec: StoryMatchSpec;
  /** Every action of the match so far, in order. */
  actions: SavedAction[];
  startedAt: string;
  /**
   * The Story lines of the match so far, in order (#510). A line not yet read in the
   * dialogue box has no `shownInDialogue`, so it is spoken again after a reload.
   * Portraits are left out: they are build assets, picked again on the way back.
   */
  lines?: StoryMatchLine[];
  /** What the voices already said, e.g. how many rules Wren announced, so no line repeats after a reload. */
  voice?: StoryVoiceMemory;
}

export type StoryMatchLine = Omit<MatchChatEntry, 'portraitSrc' | 'avatarIcon'>;

function readRawMatch(): StoryMatchSave | null {
  try {
    const raw = localStorage.getItem(MATCH_KEY);
    const parsed = raw ? (JSON.parse(raw) as StoryMatchSave) : null;
    if (!parsed || typeof parsed.id !== 'string' || typeof parsed.runId !== 'string' || !Number.isInteger(parsed.at)) return null;
    if (!Array.isArray(parsed.actions) || !parsed.spec || !Array.isArray(parsed.spec.playerCards)) return null;
    if (parsed.voice !== undefined && !isVoiceMemory(parsed.voice)) delete parsed.voice;
    // Damaged rules versions would make the server refuse the run: drop them (today's rules then).
    if (parsed.spec.rules !== undefined && !isRulesVersions(parsed.spec.rules)) delete parsed.spec.rules;
    // Damaged lines are dropped, not the match.
    if (parsed.lines !== undefined) parsed.lines = Array.isArray(parsed.lines) ? parsed.lines.filter(isMatchLine) : [];
    return parsed;
  } catch {
    return null;
  }
}

function isVoiceMemory(voice: unknown): voice is StoryVoiceMemory {
  const v = voice as StoryVoiceMemory | null;
  return !!v && typeof v.spokenPly === 'number' && typeof v.announced === 'number' && typeof v.tipPretend === 'boolean' && typeof v.tipPhase === 'boolean'
    && (v.tipsShown === undefined || (Array.isArray(v.tipsShown) && v.tipsShown.every(id => typeof id === 'string')));
}

function isMatchLine(line: unknown): line is StoryMatchLine {
  const l = line as StoryMatchLine | null;
  return !!l && typeof l.id === 'string' && typeof l.author === 'string' && typeof l.text === 'string' && typeof l.order === 'number' && typeof l.ply === 'number';
}

/** Returns false when storage is full or blocked. */
function writeRawMatch(match: StoryMatchSave | null): boolean {
  try {
    if (match) localStorage.setItem(MATCH_KEY, JSON.stringify(match));
    else localStorage.removeItem(MATCH_KEY);
    return true;
  } catch {
    return false;
  }
}

/** Keeps a Story match that just started, tied to the run's waiting match. */
export function beginStoryMatch(id: string, spec: StoryMatchSpec, startedAt: string): void {
  const record = readStorySave().record;
  if (!record) return;
  writeRawMatch({ id, runId: record.id, at: record.actions.length, spec, actions: [], startedAt });
}

/** Saves the match's actions so far. Does nothing for a match that was not begun here. */
export function updateStoryMatch(id: string, actions: readonly SavedAction[]): void {
  const saved = readRawMatch();
  if (saved?.id !== id) return;
  // A save that could not keep up would reopen an older board: drop it, so the match plays
  // on unsaved (the update pop-up then waits for it to end).
  if (!writeRawMatch({ ...saved, actions: [...actions] })) clearStoryMatch();
}

/** Saves the match's Story lines so far. Does nothing for a match that was not begun here. */
export function updateStoryMatchLines(id: string, lines: readonly StoryMatchLine[]): void {
  const saved = readRawMatch();
  if (saved?.id !== id) return;
  // If storage cannot take the lines, the save keeps the lines it had. A later move that
  // cannot be saved drops the whole match (see updateStoryMatch).
  writeRawMatch({ ...saved, lines: [...lines] });
}

/** Saves what the match's voices already said. Does nothing for a match that was not begun here. */
export function updateStoryMatchVoice(id: string, voice: StoryVoiceMemory): void {
  const saved = readRawMatch();
  if (saved?.id !== id) return;
  writeRawMatch({ ...saved, voice: { ...voice, ...(voice.tipsShown ? { tipsShown: [...voice.tipsShown] } : {}) } });
}

export function clearStoryMatch(): void {
  writeRawMatch(null);
}

/** The id of the saved Story match, without checking it against the run. Cheap. */
export function savedStoryMatchId(): string | null {
  return readRawMatch()?.id ?? null;
}

/**
 * The saved Story match, if it is still the run's waiting match. A save from
 * another run, or one the run has moved past, is dropped.
 */
export function readStoryMatch(save: StorySave = readStorySave()): StoryMatchSave | null {
  const saved = readRawMatch();
  if (!saved) return null;
  const record = save.record;
  const session = record && record.id === saved.runId && record.actions.length === saved.at ? sessionOf(record) : null;
  const setup = session ? storyMatchSetup(session, record!) : null;
  if (!setup || setup.seed !== saved.spec.seed || setup.npc.id !== saved.spec.npcId) {
    clearStoryMatch();
    return null;
  }
  return saved;
}

/** True while the run still waits for this match. A tab that waited on another tab may show an old one. */
export function storyMatchIsWaiting(spec: { seed: number; npcId: string }, save: StorySave = readStorySave()): boolean {
  const record = save.record;
  const session = record ? sessionOf(record) : null;
  const setup = session ? storyMatchSetup(session, record!) : null;
  return !!setup && setup.seed === spec.seed && setup.npc.id === spec.npcId;
}

/** The board of a saved Story match, rebuilt the way the server replays it. Null if it no longer replays. */
export function rebuildStoryMatch(saved: StoryMatchSave): GameState | null {
  const { spec } = saved;
  const trinkets = spec.trinkets ?? [];
  const quirks = spec.quirks ?? [];
  // The app put the Trinkets and Quirks on top of the run's relics; the replay adds them back itself.
  const relics = spec.relics.slice(0, spec.relics.length - trinkets.length - quirks.length);
  const setup = { seed: spec.seed, opponentCards: spec.opponentCards, relics, viktor: spec.viktor ?? 'white', viktorExtra: spec.playerExtra ?? [], ...(spec.opponentRelics ? { opponentRelics: spec.opponentRelics } : {}), ...(spec.boons?.length ? { boons: spec.boons } : {}), ...(spec.napkins ? { napkins: true } : {}), kind: spec.boss ? 'boss' as const : 'match' as const };
  // A match saved before rules versions: try the rules in force when it started, today's, then the oldest.
  const tries = spec.rules ? [spec.rules] : ruleCandidates([...spec.playerCards, ...(spec.playerExtra ?? []), ...spec.opponentCards], [saved.startedAt]);
  for (const rules of tries) {
    const state = replayStoryMatch(setup, { cards: spec.playerCards, trinkets, ...(quirks.length ? { quirks } : {}), ...(rules ? { rules } : {}), actions: saved.actions }, saved.id);
    if (state) return state;
  }
  return null;
}
