import {
  modifierRegistry,
  replayRun,
  runPrestige,
  stepRun,
  storyClearRewards,
  storyDrop,
  recordContext,
  type RunAction,
  type RunMatchResult,
  type RunRecord,
  type RunSession,
  type TowerId,
} from '@pigeon-chess/game-core';
import { reportItemsFound, reportStoryDrop } from '../progression';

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
  /** The run id whose Prestige was already paid. */
  paidRunId: string | null;
}

const EMPTY: StorySave = { record: null, prestige: 0, runsFinished: 0, cleared: [], paidRunId: null };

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

export function newRun(save: StorySave, tower: TowerId = 1): StorySave {
  const record: RunRecord = {
    version: 2,
    id: `run-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e6).toString(36)}`,
    tower,
    seed: (Math.random() * 0x7fffffff) | 0,
    teachingMap: tower === 1 && save.runsFinished === 0,
    bonuses: {},
    implemented: builtIds(),
    actions: [],
  };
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
  let next: StorySave = { ...save, record: { ...save.record, actions: [...save.record.actions, action] } };
  if (step.session.pending.t === 'over' && next.paidRunId !== save.record.id) {
    const run = step.session.run;
    const firstClear = run.endReason === 'bossWon' && !save.cleared.includes(run.tower);
    next = {
      ...next,
      prestige: next.prestige + runPrestige(run, firstClear),
      runsFinished: next.runsFinished + 1,
      cleared: firstClear ? [...next.cleared, run.tower] : next.cleared,
      paidRunId: save.record.id,
    };
  }
  writeStorySave(next);
  // A Story win can drop a Trinket (owner decision 3).
  if (action.t === 'match' && action.result === 'win') {
    const match = save.record.actions.filter(a => a.t === 'match').length;
    const drop = storyDrop(save.record.seed, match);
    if (drop) reportStoryDrop(save.record.seed, match);
  }
  if (next.cleared.length > save.cleared.length) reportItemsFound(next.cleared.filter(t => !save.cleared.includes(t)).flatMap(storyClearRewards));
  return { save: next, error: null };
}

/** Called by the match screen when a Story match ends. */
export function finishStoryMatch(result: RunMatchResult): void {
  const save = readStorySave();
  const session = save.record ? sessionOf(save.record) : null;
  if (session?.pending.t !== 'match') return;
  applyRunAction(save, { t: 'match', result });
}
