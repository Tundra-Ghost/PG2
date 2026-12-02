import {
  getProdigyState,
  getProdigyView,
  prodigyLines,
  storyReaction,
  MARGARET_HOP_LINES,
  PRODIGY_PHASE_LINES,
  TOWER_1_TIPS,
  type GameState,
  type StoryLine,
} from '@pigeon-chess/game-core';

/**
 * Story match voices (#339, #340): what the opponent, Wren, Margaret and
 * Viktor say as the match goes on. Loads with the game code.
 */

export interface StoryVoiceSpec {
  npcId: string;
  boss: boolean;
  seed: number;
  tutorial?: boolean;
  unravelling?: boolean;
}

/** Fight memory kept by the match screen between updates. */
export interface StoryVoiceMemory {
  /** The furthest ply already spoken for: after an undo the same plies stay quiet. */
  spokenPly: number;
  announced: number;
  tipPretend: boolean;
  tipPhase: boolean;
}

export const newStoryVoiceMemory = (): StoryVoiceMemory => ({ spokenPly: 0, announced: 0, tipPretend: false, tipPhase: false });

const TIP_SPEAKER = 'Tip';

/** Lines said when the match opens: Wren's phase 1 scene. */
export function storyOpeningLines(spec: StoryVoiceSpec): StoryLine[] {
  return spec.boss ? [...(PRODIGY_PHASE_LINES['1'] ?? [])] : [];
}

/**
 * Lines for the newest move: the opponent's own reaction, then (in Wren's
 * fight) rule, phase and Margaret lines, then a first-time tip.
 */
export function storyMoveLines(spec: StoryVoiceSpec, before: GameState | null, after: GameState, memory: StoryVoiceMemory): StoryLine[] {
  const out: StoryLine[] = [];
  const record = after.moveHistory[after.moveHistory.length - 1];
  const ply = after.moveHistory.length;
  if (ply <= memory.spokenPly) return out;
  memory.spokenPly = ply;
  if (record) {
    const text = storyReaction(spec.npcId, record, /[+#]$/.test(record.notation), ply);
    if (text) out.push({ id: `react.${ply}`, speaker: null, text });
  }
  if (!spec.boss) return out;
  const was = before ? getProdigyView(before) : null;
  const now = getProdigyView(after);
  if (!now) return out;
  const announcing = Boolean(now.plan && (!was?.plan || was.plan.rule !== now.plan.rule || was.plan.startRound !== now.plan.startRound));
  if (announcing) memory.announced += 1;
  const frozenId = now.plan?.rule === 'freeze' ? now.plan.pieceId : undefined;
  const frozen = frozenId ? [...after.pieces.values()].find(p => p.id === frozenId)?.type : undefined;
  out.push(...prodigyLines(was, now, { announced: memory.announced, seed: spec.seed, unravelling: Boolean(spec.unravelling), ...(frozen ? { frozenPiece: frozen } : {}) }));

  // Margaret hopped on her own (Hatoful), not moved by Wren.
  const margaretId = getProdigyState(after)?.margaretId;
  if (was?.margaretSquare && now.margaretSquare && was.margaretSquare !== now.margaretSquare && record?.pieceMoved.id !== margaretId) {
    out.push(MARGARET_HOP_LINES[Math.abs(spec.seed + ply) % MARGARET_HOP_LINES.length]);
  }

  if (spec.tutorial && announcing && !memory.tipPretend) {
    memory.tipPretend = true;
    out.push({ id: 'tip.pretend', speaker: TIP_SPEAKER, text: TOWER_1_TIPS.pretend });
  }
  if (spec.tutorial && was && now.phase > was.phase && !memory.tipPhase) {
    memory.tipPhase = true;
    out.push({ id: 'tip.phase', speaker: TIP_SPEAKER, text: TOWER_1_TIPS.phase });
  }
  return out;
}
