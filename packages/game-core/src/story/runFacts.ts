import { madness, type RunMatchKind, type RunMatchResult } from './run';
import { recordContext, newSession, stepRun, type RunAction, type RunRecord, type RunSession } from './session';
import type { TowerId } from './towers';
import type { StoryMatchProof } from './verify';

/**
 * What a Story run looked like up to the end of one match, for the Story
 * achievements (docs/story/README.md section 10). Worked out from the run's
 * choices only, so the browser and the server (verify.ts) agree.
 */
export interface StoryRunFacts {
  tower: TowerId;
  /** The match node: a regular match, a Tough Match or the boss. */
  kind: RunMatchKind;
  /** This match ended the run (boss won or lost, or Composure ran out). */
  runOver: boolean;
  /** This match beat the Tower's boss. */
  cleared: boolean;
  /** Roost nodes (each Tower's shop) Viktor went to this run. */
  roosts: number;
  /** The highest Madness at any point in the run so far. */
  maxMadness: number;
  /** The most Feathers held at once in the run so far. */
  maxFeathers: number;
  /** Matches in the run, this one included, that Viktor brought Trinkets to. */
  trinketMatches: number;
}

/** Keeps the running totals a run's choices add up to. */
export class RunTrail {
  private roosts = 0;
  private maxMadness = 0;
  private maxFeathers = 0;
  private trinketMatches = 0;

  constructor(session: RunSession) {
    this.see(session);
  }

  /** Call after each choice is applied. `trinkets` are the ones a match action brought. */
  step(action: RunAction, after: RunSession): void {
    if (action.t === 'go' && after.map.floors.flat().find(node => node.id === action.nodeId)?.type === 'roost') this.roosts += 1;
    if (action.t === 'match' && (action.proof?.trinkets?.length ?? 0) > 0) this.trinketMatches += 1;
    this.see(after);
  }

  private see(session: RunSession): void {
    this.maxMadness = Math.max(this.maxMadness, madness(session.run.loadout));
    this.maxFeathers = Math.max(this.maxFeathers, session.run.feathers);
  }

  /** The facts for the match `action` just applied, from the session before and after it. */
  facts(before: RunSession, after: RunSession, kind: RunMatchKind): StoryRunFacts {
    return {
      tower: after.run.tower,
      kind,
      runOver: before.run.status === 'active' && after.run.status !== 'active',
      cleared: before.run.endReason !== 'bossWon' && after.run.endReason === 'bossWon',
      roosts: this.roosts,
      maxMadness: this.maxMadness,
      maxFeathers: this.maxFeathers,
      trinketMatches: this.trinketMatches,
    };
  }
}

/** The match kind a session is waiting on, or null when no match is waiting. */
function waitingKind(session: RunSession): RunMatchKind | null {
  const p = session.pending;
  if (p.t !== 'match') return null;
  return p.node.type === 'boss' ? 'boss' : p.node.type === 'tough' ? 'tough' : 'match';
}

/**
 * The run facts for a match about to be added to `record` with `result`.
 * `record` must stop just before the match (its run waits on a match). Null
 * when it does not, or a choice does not apply. Pass the match's `proof`:
 * some relics pay Feathers from its cards and moves, as on the server.
 */
export function storyRunFacts(record: RunRecord, result: RunMatchResult, proof: StoryMatchProof = { cards: [], actions: [] }, crumbs = 0, stalemate = false): StoryRunFacts | null {
  const ctx = recordContext(record);
  let session = newSession(record, ctx);
  const trail = new RunTrail(session);
  for (const action of record.actions) {
    const step = stepRun(session, action, ctx);
    if (step.error) return null;
    trail.step(action, step.session);
    session = step.session;
  }
  const kind = waitingKind(session);
  if (!kind) return null;
  // Breadcrumb Trail Feathers ride with the result, as the server steps them.
  const match: RunAction = { t: 'match', result, proof, ...(crumbs ? { crumbs } : {}), ...(stalemate ? { stalemate: true as const } : {}) };
  const step = stepRun(session, match, ctx);
  if (step.error) return null;
  trail.step(match, step.session);
  return trail.facts(session, step.session, kind);
}
