import {
  modifierRegistry,
  replayRun,
  runPrestige,
  snapshotCosts,
  stepRun,
  storyClearRewards,
  storyDrop,
  GOTH_GERALD_ID,
  WAS_THERE_WON_FLAG,
  TOWER_5_EPILOGUE,
  recordContext,
  type RunAction,
  type RunMatchResult,
  type RunRecord,
  type RunSession,
  type StoryLine,
  type StoryMatchProof,
  type TowerId,
} from '@pigeon-chess/game-core';
import { STORY_PAID_EVENT, reportItemsFound, reportStoryDrop } from '../progression';
import { syncStoryRun } from '../online/account';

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
export function newRun(save: StorySave, tower: TowerId = 1, issued: RunRecord | null = null): StorySave {
  if (issued) return { ...save, record: { ...issued, actions: [] }, checked: { runId: issued.id, through: 0, note: null } };
  const record: RunRecord = {
    version: 2,
    id: `run-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e6).toString(36)}`,
    tower,
    seed: (Math.random() * 0x7fffffff) | 0,
    teachingMap: isFirstRun(save, tower),
    bonuses: {},
    implemented: builtIds(),
    actions: [],
  };
  // The run keeps today's card costs, so a later balance change never breaks it.
  record.costs = snapshotCosts(record.implemented);
  return { ...save, record };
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
    const match = save.record.actions.filter(a => a.t === 'match').length;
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
export function finishStoryMatch(result: RunMatchResult, proof?: StoryMatchProof): void {
  const save = readStorySave();
  const session = save.record ? sessionOf(save.record) : null;
  if (session?.pending.t !== 'match') return;
  applyRunAction(save, { t: 'match', result, ...(proof ? { proof } : {}) });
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
