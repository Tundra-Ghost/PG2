import type { MoveRecord, PieceType } from '../engine/types';
import type { ProdigyView } from './boss/prodigy';
import { PRETEND_RULES, RULE_END_LINE } from './boss/prodigyData';
import { PRODIGY_PHASE_LINES } from './tower1Script';
import type { StoryLine } from './tower1Npcs';

/**
 * What Story opponents say during a match (#339, #340), in their own voice.
 * Data only: the match screen asks for lines and shows them in the chat bubble.
 */

export type StoryReaction = 'took' | 'tookBig' | 'lost' | 'lostBig' | 'check';

/** In-match lines per opponent. One is picked by move number. */
export const STORY_MATCH_LINES: Readonly<Record<string, Partial<Record<StoryReaction, readonly string[]>>>> = {
  'npc:toby': {
    took: ['My dinosaur ate it.', 'Rawr. That means yum.'],
    tookBig: ['My dinosaur ate a BIG one!'],
    lost: ['Hey! He was my favourite.', 'That one was a T-rex.'],
    lostBig: ['Noooo. Can I have it back?'],
    check: ['Is that a check? Dinosaurs say check.'],
  },
  'npc:twins': {
    took: ['Priya: We saw...', 'Pim: ...that coming.'],
    tookBig: ['Priya and Pim: Ooooh.'],
    lost: ['Pim: That was...', 'Priya: ...your fault.'],
    lostBig: ['Priya and Pim: We need to think about it. Together.'],
    check: ['Priya and Pim: Check. (in perfect unison)'],
  },
  'npc:bartholomew': {
    took: ['Confiscated.', 'That piece was out of bounds.'],
    tookBig: ['That piece did not have a hall pass.'],
    lost: ["I'm writing this down.", 'That is going in the report.'],
    lostBig: ['This is highly irregular.'],
    check: ['Check. You are being written up.'],
  },
  'npc:daisy': {
    took: ['It danced onto your piece!', 'Twirl!'],
    tookBig: ['A big dance!'],
    lost: ['It stopped dancing.', 'Aww.'],
    lostBig: ['That was my best dancer.'],
    check: ['Your King has to dance now.'],
  },
  'npc:oliver': {
    took: ['Page twelve. "Take free pieces."', 'Just like the book.'],
    tookBig: ['My book calls that a fork. Or a spoon.'],
    lost: ['That is not in the book.', 'Hang on. I need to check a page.'],
    lostBig: ['The book did not cover this.'],
    check: ['Check! Page forty-one.'],
  },
  'npc:coach-plover': {
    took: ['Mind your pieces, Viktor.', 'Shoulders down. Breathe.'],
    tookBig: ['Gently does it. That one was loose.'],
    lost: ['Good. Very good.', 'There we are.'],
    lostBig: ['Well spotted. Have a sticker.'],
    check: ["Check. Don't panic."],
  },
  'npc:street-pigeon': {
    took: ['Coo.', '(eats a crumb off the square)'],
    tookBig: ['COO.'],
    lost: ['(looks away, as if nothing happened)', 'Coo...'],
    lostBig: ['(ruffles every feather at once)'],
    check: ['(taps the King with one foot) Coo.'],
  },
  'npc:wren': {
    took: ['Got it! Margaret, did you see?', 'That one goes in my collection.'],
    tookBig: ['A big one! The birds are cheering!'],
    lost: ['Hey! That was a nice one.', 'Okay, okay. My turn next.'],
    lostBig: ["That's fine. I'll make a new rule."],
    check: ['Check! Is that the real word? It is now.'],
  },
};

const BIG: ReadonlySet<PieceType> = new Set<PieceType>(['queen', 'rook', 'chancellor', 'archbishop']);

/** The opponent's line after a move, or null. The opponent plays `side`. */
export function storyReaction(npcId: string, record: MoveRecord, inCheck: boolean, ply: number, side: 'white' | 'black' = 'black'): string | null {
  const lines = STORY_MATCH_LINES[npcId];
  if (!lines) return null;
  const theirs = record.pieceMoved.color === side;
  const captured = record.pieceCaptured;
  let key: StoryReaction | null = null;
  if (captured && theirs) key = BIG.has(captured.type) ? 'tookBig' : 'took';
  else if (captured && !theirs) key = BIG.has(captured.type) ? 'lostBig' : 'lost';
  else if (theirs && inCheck) key = 'check';
  if (!key) return null;
  const pool = lines[key] ?? [];
  return pool.length ? pool[ply % pool.length] : null;
}

/** Once per fight Viktor objects (seeded), on the first or second announcement. */
export function dislikeAnnouncement(seed: number): number {
  return (Math.abs(seed | 0) % 2) + 1;
}

export const RULE_DISLIKE_LINES: readonly StoryLine[] = [
  { id: 'dislike.1', speaker: 'Viktor', text: 'That is not a real rule.' },
  { id: 'dislike.2', speaker: 'Wren', text: 'It is in my game.' },
];

export const MARGARET_HOP_LINES: readonly StoryLine[] = [
  { id: 'hop.1', speaker: 'Margaret', text: '(looks at the square. Looks at Viktor. Hops.)' },
  { id: 'hop.2', speaker: 'Margaret', text: '(adjusts her name tag first)' },
  { id: 'hop.3', speaker: 'Wren', text: "She's been planning that since Tuesday." },
];

export interface ProdigyLineContext {
  /** Announcements so far, this one included. */
  announced: number;
  seed: number;
  /** Madness 51+: Viktor's unravelling lines (README section 6). */
  unravelling: boolean;
  /** The piece Freeze Tag names, e.g. "bishop". */
  frozenPiece?: string;
}

/**
 * Wren's lines for what changed in the fight between two views: a phase
 * scene, a rule announced (Wren, then Viktor's reply), or a rule ending.
 */
export function prodigyLines(before: ProdigyView | null, after: ProdigyView, ctx: ProdigyLineContext): StoryLine[] {
  const out: StoryLine[] = [];
  if (before && after.phase > before.phase) {
    const key = after.phaseReason === 'margaret' ? `${after.phase}-margaret` : String(after.phase);
    out.push(...(PRODIGY_PHASE_LINES[key] ?? PRODIGY_PHASE_LINES[String(after.phase)] ?? []));
  }
  if (before?.active && !after.active) {
    out.push({ id: `end.${before.active.rule}`, speaker: 'Wren', text: RULE_END_LINE });
  }
  if (after.plan && (!before?.plan || before.plan.rule !== after.plan.rule || before.plan.startRound !== after.plan.startRound)) {
    const rule = PRETEND_RULES[after.plan.rule];
    out.push({ id: `wren.${rule.id}`, speaker: 'Wren', text: rule.wren.replace('{piece}', ctx.frozenPiece ?? 'piece') });
    if (ctx.announced === dislikeAnnouncement(ctx.seed)) out.push(...RULE_DISLIKE_LINES);
    else out.push({ id: `viktor.${rule.id}`, speaker: 'Viktor', text: (ctx.unravelling && rule.viktorUnravelling) || rule.viktor });
  }
  return out;
}
