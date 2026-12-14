import type { Color, GameState } from '../engine/types';
import { chessEngine } from '../engine/ChessEngine';
import { drawByAgreement, flagOnTime, resign } from '../engine/result';
import { modifierRegistry } from '../modifiers/registry';
import { touchPiece } from '../modifiers/definitions/commitment-issues';
import { canCtrlZ, ctrlZ } from '../modifiers/definitions/ctrl-z';
import { matchWinner, type ReplayAction } from './record';
import { withRelics } from '../engine/relics';
import { withBoons, withBoonTerrain } from '../engine/boonRules';
import { wideBoardReady } from '../draft/rules';
import type { BoonPick } from '../engine/boons';
import { withStreak, type StreakRules } from '../engine/streak';
import { applyBossChoice, pendingBossChoice } from '../engine/bossChoice';
import { playMatchNapkin, withNapkins } from '../engine/napkins';
import { completeRules, olderRules, ruleCandidates, rulesKnown, type RulesVersions } from '../engine/rulesVersions';
import type { MatchRecord } from './record';
import { canPassOnFakeDot, pickFakeHint } from '../modifiers/definitions/recalculating';

/** Plays match records and saved games back through the engine (#274). The shape is in `record.ts`. */

/** The position a match starts from: the drafted cards on, first turn begun. */
export function startReplayState(
  id: string,
  prngSeed: number,
  whiteModifierIds: string[],
  blackModifierIds: string[],
  relics: Partial<Record<Color, readonly string[]>> = {},
  /** The capture streak (engine/streak.ts). Missing: off. */
  streak?: StreakRules,
  /** Card rules versions the game was played under (engine/rulesVersions.ts). Missing: current rules. */
  rules?: RulesVersions,
  /** Story match Boons each side brought (engine/boons.ts). */
  boons?: Partial<Record<Color, readonly BoonPick[]>>,
): GameState {
  // A recorded map leaves out cards that were on version 1 when it was written.
  const older = olderRules(completeRules(rules, [...whiteModifierIds, ...blackModifierIds]));
  let state: GameState = withBoons(withStreak(withRelics({ ...chessEngine.getInitialState(), id, prngSeed, prngState: prngSeed, ...(older ? { rules: older } : {}) }, relics), streak), boons, { wideBoard: wideBoardReady([...whiteModifierIds, ...blackModifierIds]) });
  if (whiteModifierIds.length > 0 || blackModifierIds.length > 0) {
    state = chessEngine.activateDraftModifiers(state, [
      ...whiteModifierIds.map(modId => ({ id: modId, sourceColor: 'white' as const })),
      ...blackModifierIds.map(modId => ({ id: modId, sourceColor: 'black' as const })),
    ]);
  }
  // Terrain Boons go down once the cards are set up, so they never clash.
  if (state.boons) state = withBoonTerrain(state);
  return chessEngine.beginTurn(state);
}

/** Applies one action, or returns null if it is not legal in this position. */
export function applyReplayAction(state: GameState, action: ReplayAction): GameState | null {
  if (state.status !== 'active') return null;
  // A waiting boss choice comes first (engine/bossChoice.ts): no move, shoo, touch or undo before it.
  if ((action.t === 'move' || action.t === 'shoo' || action.t === 'recalc' || action.t === 'touch' || action.t === 'undo') && pendingBossChoice(state)) return null;
  switch (action.t) {
    case 'move':
      // An echo flag is the engine's own (Bandersnatch); a recorded move never carries it.
      if (action.move.echo || !chessEngine.validateMove(state, action.move).valid) return null;
      return chessEngine.applyMove(state, action.move);
    case 'shoo':
      return chessEngine.canShooGerald(state) ? chessEngine.shooGerald(state) : null;
    case 'recalc':
      return canPassOnFakeDot(state, action.from, action.to) ? pickFakeHint(state, action.from, action.to) : null;
    case 'undo':
      return canCtrlZ(state) ? ctrlZ(state) : null;
    case 'flag':
      return flagOnTime(state, action.color);
    case 'resign':
      return resign(state, action.color);
    case 'draw':
      return drawByAgreement(state);
    case 'abandon':
      return { ...state, status: 'abandoned' };
    case 'bossChoice':
      return applyBossChoice(state, action.choice);
    case 'napkin':
      return playMatchNapkin(state, action.id, action.targets);
    case 'touch': {
      const next = touchPiece(state, action.square);
      return next === state ? null : next;
    }
    default:
      return null;
  }
}

/**
 * Every position of a match, start first: frame i is the board after i
 * actions. Null if a card is missing from this build or an action no longer
 * applies, so a record the rules have moved past is never shown wrong.
 */
export function replayFrames(
  id: string,
  prngSeed: number,
  modifiers: Record<Color, string[]>,
  actions: readonly ReplayAction[],
  relics: Partial<Record<Color, readonly string[]>> = {},
  streak?: StreakRules,
  rules?: RulesVersions,
  boons?: Partial<Record<Color, readonly BoonPick[]>>,
  /** Story matches on a version 3 run: Napkins were on, as in story/verify.ts replayStoryMatch. */
  napkins?: { side: Color; boss?: boolean },
): GameState[] | null {
  const ids = [...modifiers.white, ...modifiers.black];
  if (ids.some(modId => !modifierRegistry.get(modId))) return null;
  try {
    let state = startReplayState(id, prngSeed, modifiers.white, modifiers.black, relics, streak, rules, boons);
    if (napkins) state = withNapkins(state, napkins.side, napkins.boss ? { boss: true } : {});
    const frames = [state];
    for (const action of actions) {
      const next = applyReplayAction(state, action);
      if (!next) return null;
      state = next;
      frames.push(state);
    }
    return frames;
  } catch {
    return null;
  }
}

/** Who won, also for an abandoned game: the side that stopped moving loses. */
export function replayWinner(state: GameState): Color | 'draw' | null {
  return matchWinner(state);
}

/**
 * The last position of a match only, without keeping every frame (stats backfill).
 * Null when replayFrames would be.
 */
export function replayFinalState(
  id: string,
  prngSeed: number,
  modifiers: Record<Color, string[]>,
  actions: readonly ReplayAction[],
  relics: Partial<Record<Color, readonly string[]>> = {},
  rules?: RulesVersions,
  boons?: Partial<Record<Color, readonly BoonPick[]>>,
): GameState | null {
  const ids = [...modifiers.white, ...modifiers.black];
  if (ids.some(modId => !modifierRegistry.get(modId))) return null;
  try {
    let state = startReplayState(id, prngSeed, modifiers.white, modifiers.black, relics, undefined, rules, boons);
    for (const action of actions) {
      const next = applyReplayAction(state, action);
      if (!next) return null;
      state = next;
    }
    return state;
  } catch {
    return null;
  }
}

/**
 * The card rules versions to replay a record under, best guess first: the ones it
 * recorded; for a record from before versions, `ruleCandidates` (the ones in force
 * when it finished and started, then today's, then the oldest).
 */
export function recordRuleCandidates(record: Pick<MatchRecord, 'modifiers' | 'rules' | 'finishedAt' | 'startedAt'>): (RulesVersions | undefined)[] {
  const cards = [...record.modifiers.white, ...record.modifiers.black];
  if (record.rules) return [completeRules(record.rules, cards)];
  return ruleCandidates(cards, [record.finishedAt, record.startedAt]);
}

/**
 * Plays a match record back under the card rules it was played with.
 * Null if it no longer replays; `older` lists the cards it plays under older rules.
 */
export function replayRecord(record: MatchRecord): { frames: GameState[]; older?: RulesVersions } | null {
  for (const rules of recordRuleCandidates(record)) {
    // A record from a newer build: this one does not know those rules.
    if (!rulesKnown(rules)) continue;
    const frames = replayFrames(record.id, record.prngSeed, record.modifiers, record.actions, record.relics, record.streak, rules, record.boons, record.napkins);
    if (frames) {
      const older = olderRules(completeRules(rules, [...record.modifiers.white, ...record.modifiers.black]));
      return older ? { frames, older } : { frames };
    }
  }
  return null;
}
