import { useRef } from 'react';
import { getProdigyView, type GameState } from '@pigeon-chess/game-core';

/** A one-shot motion in Wren's boss strip. The key changes each time it should play again. */
export interface WrenMotion {
  /** The phase bell: rings once when the fight moves to a new phase. */
  bell: string | null;
  /** The Pretend Rule card: drops in when Wren announces a rule, and stamps down when it starts. */
  rule: { kind: 'announce' | 'start'; key: string } | null;
}

/** What the strip remembers between renders. */
export interface WrenMemory {
  /** The match this memory belongs to. A new match starts fresh. */
  matchId: string | null;
  moves: number;
  phase: number | null;
  rule: string | null;
  last: WrenMotion;
}

type View = Pick<NonNullable<ReturnType<typeof getProdigyView>>, 'phase' | 'plan' | 'active'>;

const NONE: WrenMotion = { bell: null, rule: null };

export const newWrenMemory = (): WrenMemory => ({ matchId: null, moves: 0, phase: null, rule: null, last: NONE });

const ruleKey = (view: View) =>
  view.active ? `start-${view.active.rule}-${view.active.startRound}` : view.plan ? `announce-${view.plan.rule}-${view.plan.startRound}` : null;

/**
 * One render of Wren's strip (tower-1.md section 9). Motion plays only when a
 * move just changed the phase or the rule: never when the match opens or is
 * resumed after a reload, and never after an undo. Pure, so it is easy to
 * test; `memory` is updated in place. A motion keeps its key until a newer one
 * replaces it, so React does not restart it.
 */
export function wrenMotionStep(memory: WrenMemory, matchId: string, moves: number, view: View | null): WrenMotion {
  if (!view) {
    Object.assign(memory, newWrenMemory());
    return NONE;
  }
  const rule = ruleKey(view);
  if (memory.matchId !== matchId) {
    Object.assign(memory, { matchId, moves, phase: view.phase, rule, last: NONE });
    return NONE;
  }
  if (moves === memory.moves) return memory.last;
  const forward = moves > memory.moves;
  const bell = forward && memory.phase !== null && view.phase > memory.phase ? `bell-${view.phase}` : null;
  const ruleMotion = forward && rule && rule !== memory.rule ? { kind: rule.startsWith('start') ? 'start' as const : 'announce' as const, key: rule } : null;
  // A motion stays until a newer one replaces it, so a re-render or the player's
  // next move never cuts it short (on phones it may still be waiting under Wren's
  // line). The rule motion goes once the rule changes; an undo clears both.
  const keptRule = forward && rule === memory.rule ? memory.last.rule : null;
  const keptBell = forward ? memory.last.bell : null;
  memory.moves = moves;
  memory.phase = view.phase;
  memory.rule = rule;
  memory.last = { bell: bell ?? keptBell, rule: ruleMotion ?? keptRule };
  return memory.last;
}

/** Wren's strip motion for this render. Looks only: it never waits for anything, and CSS turns it off with Reduce Motion. */
export function useWrenMotion(state: GameState): WrenMotion {
  const memory = useRef<WrenMemory>(newWrenMemory());
  return wrenMotionStep(memory.current, state.id, state.moveHistory.length, getProdigyView(state));
}
