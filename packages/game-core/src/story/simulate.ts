import { chessEngine } from '../engine/ChessEngine';
import { getEggBotMove, getPigeonBotMove } from '../engine/bot';
import { resolveBossChoice, resolvePlayerChoice } from '../engine/bossChoice';
import type { GameState } from '../engine/types';
import type { ReplayAction } from '../replay/record';
import { canMoveTo } from './map';
import { loadoutBlocker, lockedPicks } from './loadout';
import { newSession, recordContext, stepRun, type RunAction, type RunRecord, type RunSession } from './session';
import { crumbFeathers } from '../engine/boonTerrain';
import { matchOpponentCards, replayStoryMatch, storyMatchResult, storyMatchSetup, type StoryMatchProof, type StorySetupRecord } from './verify';

/**
 * Plays a whole Story run with bots, as an honest player would record it:
 * Viktor is a Pigeon (depth 1), every opponent an Egg, and every other choice
 * the simplest one. For tests and tools: the server checks real runs the same way.
 */

const MAX_PLIES = 240;

/** Plays the match waiting in `session`, bringing every card the draft allows. */
export function simulateStoryMatch(session: RunSession, record: StorySetupRecord): { proof: StoryMatchProof; state: GameState } {
  const found = storyMatchSetup(session, record);
  if (!found) throw new Error('No match is waiting.');
  // A stalemate rematch brings the same cards again.
  const rematch = session.pending.t === 'match' ? session.pending.rematch : undefined;
  const cards = rematch ? [...rematch.cards] : lockedPicks(session.run.loadout);
  if (!rematch) for (const id of session.run.loadout) if (!loadoutBlocker(id, cards, found.input)) cards.push(id);
  // The Reflection copies the picks (Tower 4).
  const setup = { ...found, opponentCards: matchOpponentCards(found, cards) };
  const actions: ReplayAction[] = [];
  const viktor = setup.viktor;
  let state = replayStoryMatch(setup, { cards, actions })!;
  while (state.status === 'active' && actions.length < MAX_PLIES) {
    // A boss choice waits (the Archivist's Script): make it as the client's worker would.
    const choice = resolveBossChoice(state) ?? resolvePlayerChoice(state);
    if (choice) {
      const chosen = replayStoryMatch(setup, { cards, actions: [...actions, { t: 'bossChoice', choice }] });
      if (!chosen) break;
      actions.push({ t: 'bossChoice', choice });
      state = chosen;
      continue;
    }
    const move = state.turn === viktor ? getPigeonBotMove(state, viktor, { depth: 1, timeBudgetMs: Infinity }) : getEggBotMove(state, state.turn);
    const action: ReplayAction | null = move ? { t: 'move', move } : chessEngine.canShooGerald(state) ? { t: 'shoo' } : null;
    if (!action) break;
    const next = replayStoryMatch(setup, { cards, actions: [...actions, action] });
    if (!next) break;
    actions.push(action);
    state = next;
  }
  if (state.status === 'active') {
    actions.push({ t: 'resign', color: viktor });
    state = replayStoryMatch(setup, { cards, actions })!;
  }
  return { proof: { cards, actions }, state };
}

/**
 * Plays a run from `record` (its actions are ignored) until it ends, or until
 * `stopAfter` choices. Returns the record with every choice and proof.
 */
export function simulateStoryRun(record: RunRecord, stopAfter = Infinity): { record: RunRecord; session: RunSession } {
  const ctx = recordContext(record);
  let session = newSession(record, ctx);
  const actions: RunAction[] = [];
  const tryStep = (action: RunAction) => {
    const step = stepRun(session, action, ctx);
    if (step.error) return false;
    session = step.session;
    actions.push(action);
    return true;
  };
  for (let guard = 0; guard < 120 && session.pending.t !== 'over' && actions.length < stopAfter; guard++) {
    // A match with no opponent yet (a boss not built): stop here.
    if (session.pending.t === 'match' && !storyMatchSetup(session, record)) break;
    const p = session.pending;
    switch (p.t) {
      case 'startPick':
        tryStep({ t: 'start', cardId: p.offer[0] });
        break;
      case 'map': {
        const next = session.map.floors.flat().find(n => canMoveTo(session.map, session.at, n.id));
        if (!next) throw new Error('No reachable node.');
        tryStep({ t: 'go', nodeId: next.id });
        break;
      }
      case 'match': {
        const { proof, state } = simulateStoryMatch(session, record);
        const viktor = storyMatchSetup(session, record)!.viktor;
        const crumbs = crumbFeathers(state, viktor);
        // A run with stalemate rematches says when its draw was a stalemate.
        const stalemate = record.stalemateRematch !== undefined && state.status === 'draw' && state.drawReason === 'stalemate';
        tryStep({ t: 'match', result: storyMatchResult(state, viktor)!, proof, ...(crumbs ? { crumbs } : {}), ...(stalemate ? { stalemate: true as const } : {}) });
        break;
      }
      case 'reward':
        tryStep({ t: 'reward', cardId: p.offer[0] ?? null }) || tryStep({ t: 'reward', cardId: null });
        break;
      case 'relic':
        tryStep({ t: 'relic', relicId: null });
        break;
      case 'event':
        if (!p.event.choices.some(c => tryStep({ t: 'choose', choiceId: c.id }))) throw new Error('No event choice applies.');
        break;
      case 'roost':
        tryStep({ t: 'leave' });
        break;
      case 'napkinPick':
        tryStep({ t: 'pickNapkin', napkinId: p.offer[0] ?? null });
        break;
      case 'cart':
        tryStep({ t: 'leave' });
        break;
      case 'discard':
        tryStep({ t: 'discard', napkinId: p.incoming });
        break;
      case 'perch':
        if (!tryStep({ t: 'perch', choice: 'recover' })) tryStep({ t: 'perch', choice: 'scout' });
        break;
    }
  }
  return { record: { ...record, actions }, session };
}
