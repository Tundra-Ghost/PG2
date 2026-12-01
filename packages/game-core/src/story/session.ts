import { canMoveTo, findNode, generateMap, tower1TeachingMap, type MapNode, type RunMap } from './map';
import {
  clearFloor,
  endRun,
  finishMatch,
  isCurse,
  runRandom,
  startRun,
  addCard,
  addRelic,
  MAX_RELICS,
  replaceRelic,
  type RunMatchResult,
  type RunStartBonuses,
  type RunState,
} from './run';
import { towerPool } from './pools';
import { applyChoice, drawEvent, type StoryEvent } from './events';
import { ALL_TOWER_1_EVENTS, TOWER_1_EVENTS } from './tower1Events';
import {
  buyCard,
  buyComposure,
  buyRelic,
  cardRewardOffer,
  removeCurse,
  rollRoostStock,
  sellCard,
  skipReward,
  type RoostStock,
} from './roost';
import { applyPerch, clearScout, type PerchChoice } from './relics';
import type { TowerId } from './towers';

/**
 * A run in play: the run state plus where Viktor is on the map and what is
 * waiting for him (docs/story/README.md section 11). Every change comes from
 * a RunAction, so a run record (seed plus actions) rebuilds the run exactly.
 */

export type RunAction =
  | { t: 'start'; cardId: string }
  | { t: 'go'; nodeId: string }
  | { t: 'match'; result: RunMatchResult }
  | { t: 'reward'; cardId: string | null }
  /** With 3 relics held, `replaceId` names the one a new relic replaces. */
  | { t: 'relic'; relicId: string | null; replaceId?: string }
  | { t: 'choose'; choiceId: string; curseId?: string }
  | { t: 'buyCard'; cardId: string }
  | { t: 'buyRelic'; replaceId?: string }
  | { t: 'removeCurse'; cardId: string }
  | { t: 'juice' }
  | { t: 'sell'; cardId: string }
  | { t: 'leave' }
  | { t: 'perch'; choice: PerchChoice; curseId?: string }
  | { t: 'abandon' };

/** What the screen must ask next. */
export type RunPending =
  | { t: 'startPick'; offer: string[] }
  | { t: 'map' }
  | { t: 'match'; node: MapNode }
  | { t: 'reward'; offer: string[]; relicOffer: string[] | null }
  | { t: 'relic'; offer: string[] }
  | { t: 'event'; event: StoryEvent }
  | { t: 'roost'; stock: RoostStock }
  | { t: 'perch' }
  | { t: 'over' };

export interface RunSession {
  run: RunState;
  map: RunMap;
  /** The node Viktor stands on, or null before floor 1. */
  at: string | null;
  pending: RunPending;
  seenEvents: string[];
}

export interface RunRecord {
  version: 1;
  id: string;
  tower: TowerId;
  seed: number;
  /** Tower 1's first run uses the fixed teaching map. */
  teachingMap: boolean;
  bonuses: RunStartBonuses;
  actions: RunAction[];
}

export interface RunContext {
  /** Built cards: only these are ever offered. */
  implemented: ReadonlySet<string>;
}

function eventsFor(tower: TowerId): readonly StoryEvent[] {
  return tower === 1 ? TOWER_1_EVENTS : TOWER_1_EVENTS;
}

/** The free starting pick: 3 non-curse pool cards (README section 1). */
function startingOffer(run: RunState, ctx: RunContext, count = 3): [string[], RunState] {
  const pool = towerPool(run.tower);
  const left = pool.cards.filter(id => ctx.implemented.has(id) && !isCurse(id) && !pool.notReward.includes(id) && !pool.eventsOnly.includes(id));
  const out: string[] = [];
  let state = run;
  while (out.length < count && left.length) {
    const [f, next] = runRandom(state);
    state = next;
    out.push(left.splice(Math.floor(f * left.length), 1)[0]);
  }
  return [out, state];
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

export function newSession(record: Pick<RunRecord, 'tower' | 'seed' | 'teachingMap' | 'bonuses'>, ctx: RunContext): RunSession {
  const map = record.teachingMap && record.tower === 1 ? tower1TeachingMap() : generateMap(record.tower, record.seed);
  const [offer, run] = startingOffer(startRun({ tower: record.tower, seed: record.seed, bonuses: record.bonuses }), ctx);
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
  const fail = (error: string) => ({ session: s, error });
  const ok = (session: RunSession) => ({ session, error: null });
  const p = s.pending;
  if (action.t === 'abandon') {
    if (p.t === 'over') return fail('The run is over.');
    return ok({ ...s, run: endRun(s.run, 'abandoned'), pending: { t: 'over' } });
  }
  switch (p.t) {
    case 'startPick':
      if (action.t !== 'start' || !p.offer.includes(action.cardId)) return fail('Pick a starting card from the offer.');
      return ok({ ...s, run: addCard(s.run, action.cardId), pending: { t: 'map' } });
    case 'map': {
      if (action.t !== 'go' || !canMoveTo(s.map, s.at, action.nodeId)) return fail('Not a reachable node.');
      const node = findNode(s.map, action.nodeId)!;
      const moved = { ...s, at: node.id };
      if (node.type === 'match' || node.type === 'tough' || node.type === 'boss') return ok({ ...moved, pending: { t: 'match', node } });
      if (node.type === 'perch') return ok({ ...moved, pending: { t: 'perch' } });
      if (node.type === 'roost') {
        const [stock, run] = rollRoostStock(s.run, ctx.implemented);
        return ok({ ...moved, run, pending: { t: 'roost', stock } });
      }
      const fixed = node.content ? ALL_TOWER_1_EVENTS.find(e => e.id === node.content) ?? null : null;
      let run = s.run;
      let event = fixed;
      if (!event) [event, run] = drawEvent(s.run, eventsFor(s.run.tower), s.seenEvents, node.floor);
      if (!event) return ok(afterNode(moved));
      return ok({ ...moved, run, pending: { t: 'event', event }, seenEvents: [...s.seenEvents, event.id] });
    }
    case 'match': {
      if (action.t !== 'match') return fail('Finish the match first.');
      const kind = p.node.type === 'tough' ? 'tough' : p.node.type === 'boss' ? 'boss' : 'match';
      const before = clearScout(s.run);
      const run = finishMatch(before, kind, action.result);
      if (run.status !== 'active') return ok({ ...s, run, pending: { t: 'over' } });
      if (kind === 'boss') return ok({ ...s, run, pending: { t: 'match', node: p.node } }); // a drawn boss is replayed
      if (action.result !== 'win') return ok({ ...s, run, pending: { t: 'map' } });
      let [offer, next] = cardRewardOffer(run, ctx.implemented);
      let relicOffer: string[] | null = null;
      if (kind === 'tough') [relicOffer, next] = toughRelicOffer(next);
      return ok({ ...s, run: next, pending: { t: 'reward', offer, relicOffer } });
    }
    case 'reward': {
      if (action.t !== 'reward') return fail('Pick a card or skip.');
      if (action.cardId !== null && !p.offer.includes(action.cardId)) return fail('Not in the offer.');
      const run = action.cardId === null ? skipReward(s.run) : addCard(s.run, action.cardId);
      if (p.relicOffer?.length) return ok({ ...s, run, pending: { t: 'relic', offer: p.relicOffer } });
      return ok({ ...s, run, pending: { t: 'map' } });
    }
    case 'relic': {
      if (action.t !== 'relic') return fail('Pick a relic or refuse it.');
      if (action.relicId !== null && !p.offer.includes(action.relicId)) return fail('Not in the offer.');
      if (action.relicId === null) return ok({ ...s, pending: { t: 'map' } });
      if (s.run.relics.length >= MAX_RELICS) {
        if (!action.replaceId || !s.run.relics.includes(action.replaceId)) return fail('No room for another relic. Pick one to replace.');
        return ok({ ...s, run: replaceRelic(s.run, action.replaceId, action.relicId), pending: { t: 'map' } });
      }
      return ok({ ...s, run: addRelic(s.run, action.relicId), pending: { t: 'map' } });
    }
    case 'event': {
      if (action.t !== 'choose') return fail('Pick a choice.');
      const result = applyChoice(s.run, p.event, action.choiceId, ctx.implemented, action.curseId);
      if (result.error) return fail(result.error);
      const after = afterNode({ ...s, run: result.run });
      if (result.cardOffer && after.pending.t === 'map') return ok({ ...after, pending: { t: 'reward', offer: result.cardOffer, relicOffer: null } });
      return ok(after);
    }
    case 'roost': {
      const stock = p.stock;
      switch (action.t) {
        case 'buyCard': {
          const r = buyCard(s.run, stock, action.cardId);
          return r.error ? fail(r.error) : ok({ ...s, run: r.run, pending: { t: 'roost', stock: r.stock } });
        }
        case 'buyRelic': {
          const r = buyRelic(s.run, stock, action.replaceId);
          return r.error ? fail(r.error) : ok({ ...s, run: r.run, pending: { t: 'roost', stock: r.stock } });
        }
        case 'removeCurse': {
          const r = removeCurse(s.run, action.cardId);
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
        case 'leave':
          return ok(afterNode(s));
        default:
          return fail('Shop or leave.');
      }
    }
    case 'perch': {
      if (action.t !== 'perch') return fail('Pick a Perch option.');
      const run = applyPerch(s.run, action.choice, action.curseId);
      if (run === s.run) return fail('That option is not open.');
      return ok(afterNode({ ...s, run }));
    }
    case 'over':
      return fail('The run is over.');
  }
}

/** Rebuilds a run from its record. Stops at the first action that does not apply. */
export function replayRun(record: RunRecord, ctx: RunContext): { session: RunSession; applied: number; error: string | null } {
  let session = newSession(record, ctx);
  for (let i = 0; i < record.actions.length; i++) {
    const step = stepRun(session, record.actions[i], ctx);
    if (step.error) return { session, applied: i, error: step.error };
    session = step.session;
  }
  return { session, applied: record.actions.length, error: null };
}
