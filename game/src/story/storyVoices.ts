import {
  flockLines,
  getFlockView,
  FLOCK_SITTING_LINES,
  TOWER_5_TIPS,
  storyLineText,
  diplomatLines,
  getDiplomatView,
  TOWER_4_TIPS,
  SESSION_LINES as DIPLOMAT_SESSION_LINES,
  archivistLines,
  getArchivistView,
  getGroundskeeperView,
  groundskeeperLines,
  SEASON_LINES,
  TOWER_3_TIPS,
  ARCHIVIST_CHAPTER_LINES,
  TOWER_2_TIPS,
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
  /** Viktor's colour, so reactions read the opponent's side. */
  viktor?: 'white' | 'black';
  /** Subtitles (Settings): Tower 5's coos show what they mean. */
  subtitles?: boolean;
}

/** Lines as shown with the Subtitles setting: coos get their meaning, subtitle-only lines come and go. */
function subtitled(lines: StoryLine[], spec: StoryVoiceSpec): StoryLine[] {
  return lines.flatMap(l => {
    const text = storyLineText(l, Boolean(spec.subtitles));
    return text === null ? [] : [{ ...l, text }];
  });
}

/** Fight memory kept by the match screen between updates. */
export interface StoryVoiceMemory {
  /** The furthest ply already spoken for: after an undo the same plies stay quiet. */
  spokenPly: number;
  announced: number;
  tipPretend: boolean;
  tipPhase: boolean;
  /** Tower 2 tips already shown this fight. */
  tipsShown?: string[];
}

export const newStoryVoiceMemory = (): StoryVoiceMemory => ({ spokenPly: 0, announced: 0, tipPretend: false, tipPhase: false, tipsShown: [] });

/**
 * The voice memory of a match resumed after a reload: what was said before stays said.
 * Plies already on the board count as spoken, also for an old save with no memory.
 */
export function restoreStoryVoiceMemory(saved: StoryVoiceMemory | undefined, plies: number): StoryVoiceMemory {
  const voice = saved ?? newStoryVoiceMemory();
  return { ...voice, tipsShown: [...(voice.tipsShown ?? [])], spokenPly: Math.max(voice.spokenPly, plies) };
}

const TIP_SPEAKER = 'Tip';

/** Lines said when the match opens: Wren's phase 1 scene. */
export function storyOpeningLines(spec: StoryVoiceSpec): StoryLine[] {
  if (!spec.boss) return [];
  if (spec.npcId === 'npc:flock') return subtitled([...FLOCK_SITTING_LINES['1']], spec);
  if (spec.npcId === 'npc:archivist') return [...(ARCHIVIST_CHAPTER_LINES['1'] ?? [])];
  if (spec.npcId === 'npc:groundskeeper') return SEASON_LINES[1].map((l, i) => ({ id: `season1.${i}`, speaker: l.speaker, text: l.text }));
  if (spec.npcId === 'npc:diplomat') return DIPLOMAT_SESSION_LINES[1].map((l, i) => ({ id: `session1.${i}`, speaker: l.speaker, text: l.text }));
  return [...(PRODIGY_PHASE_LINES['1'] ?? [])];
}

/** A Tower 2 or 3 tip, once per fight (tower-2.md and tower-3.md section 12). */
function tipOnce(memory: StoryVoiceMemory, id: string, tips: Readonly<Record<string, string>> = TOWER_2_TIPS): StoryLine[] {
  if (memory.tipsShown?.includes(id)) return [];
  memory.tipsShown = [...(memory.tipsShown ?? []), id];
  return [{ id: `tip.${id}`, speaker: TIP_SPEAKER, text: tips[id] }];
}

/**
 * Lines for the newest move: the opponent's own reaction, then (in Wren's
 * fight) rule, phase and Margaret lines, then a first-time tip.
 */
export function storyMoveLines(spec: StoryVoiceSpec, before: GameState | null, after: GameState, memory: StoryVoiceMemory): StoryLine[] {
  return subtitled(moveLines(spec, before, after, memory), spec);
}

function moveLines(spec: StoryVoiceSpec, before: GameState | null, after: GameState, memory: StoryVoiceMemory): StoryLine[] {
  const out: StoryLine[] = [];
  const record = after.moveHistory[after.moveHistory.length - 1];
  const ply = after.moveHistory.length;
  const moved = ply > memory.spokenPly;
  if (moved) {
    memory.spokenPly = ply;
    if (record) {
      const text = storyReaction(spec.npcId, record, /[+#]$/.test(record.notation), ply, spec.viktor === 'black' ? 'white' : 'black', Boolean(spec.subtitles));
      if (text) out.push({ id: `react.${ply}`, speaker: null, text });
    }
  }
  if (!spec.boss) return out;
  // The Archivist (Tower 2): his Script, Footnotes, Prophecy and Chapters. A Script arrives without a move.
  const arch = getArchivistView(after);
  if (arch) {
    const archWas = before ? getArchivistView(before) : null;
    out.push(...archivistLines(archWas, arch, { seed: spec.seed, unravelling: Boolean(spec.unravelling) }));
    if (spec.tutorial) {
      if (arch.script && !archWas?.script) out.push(...tipOnce(memory, 'script'));
      if (arch.active && !archWas?.active) out.push(...tipOnce(memory, 'footnote'));
      if (arch.script?.prophecy && !archWas?.script?.prophecy) out.push(...tipOnce(memory, 'prophecy'));
    }
    return out;
  }
  // The Flock (Tower 5): Sittings, Motions and blocs leaving. The first Motion and the first bloc gone bring a tip.
  const flock = getFlockView(after);
  if (flock) {
    const flockWas = before ? getFlockView(before) : null;
    out.push(...flockLines(flockWas, flock, { unravelling: Boolean(spec.unravelling) }));
    if (spec.tutorial && flock.motion && !flock.motion.started && !flockWas?.motion) out.push(...tipOnce(memory, 'motion', TOWER_5_TIPS));
    if (spec.tutorial && flockWas && (['doves', 'hawks', 'crumbs'] as const).some(b => flockWas.tally[b] > 0 && flock.tally[b] === 0)) out.push(...tipOnce(memory, 'wiped', TOWER_5_TIPS));
    return out;
  }
  // The Diplomat (Tower 4): Treaties, answers, Noted and Sessions. A Treaty answer is not a move, so it speaks then too.
  const diplomat = getDiplomatView(after);
  if (diplomat) {
    const diplomatWas = before ? getDiplomatView(before) : null;
    out.push(...diplomatLines(diplomatWas, diplomat, { unravelling: Boolean(spec.unravelling) }));
    if (spec.tutorial) {
      if (diplomat.treaty && !diplomatWas?.treaty) out.push(...tipOnce(memory, 'treaty', TOWER_4_TIPS));
      if (diplomatWas && diplomat.stats.noted > diplomatWas.stats.noted) out.push(...tipOnce(memory, 'noted', TOWER_4_TIPS));
    }
    return out;
  }
  // The Groundskeeper (Tower 3): plantings, hedges, tramples and Seasons.
  const keeper = getGroundskeeperView(after);
  if (keeper) {
    if (!moved) return out;
    const keeperWas = before ? getGroundskeeperView(before) : null;
    out.push(...groundskeeperLines(keeperWas, keeper, { unravelling: Boolean(spec.unravelling) }));
    if (spec.tutorial) {
      if (keeper.row?.stage === 'seedling' && keeperWas?.row?.stage !== 'seedling') out.push(...tipOnce(memory, 'seedling', TOWER_3_TIPS));
      if (keeper.row?.stage === 'hedge' && keeperWas?.row?.stage !== 'hedge') out.push(...tipOnce(memory, 'hedge', TOWER_3_TIPS));
      if (keeperWas && keeper.stats.trampled > keeperWas.stats.trampled) out.push(...tipOnce(memory, 'trample', TOWER_3_TIPS));
      if (keeper.row?.stage === 'compost' && keeperWas?.row?.stage !== 'compost') out.push(...tipOnce(memory, 'compost', TOWER_3_TIPS));
      if (keeper.ring && !keeperWas?.ring) out.push(...tipOnce(memory, 'ring', TOWER_3_TIPS));
    }
    return out;
  }
  if (!moved) return out;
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
