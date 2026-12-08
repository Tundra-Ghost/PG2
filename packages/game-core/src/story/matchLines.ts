import type { MoveRecord, PieceType } from '../engine/types';
import type { ProdigyView } from './boss/prodigy';
import type { ArchivistView } from './boss/archivist';
import { FOOTNOTES, SCRIPT_BROKEN_LINES, SCRIPT_DONE_LINES } from './boss/archivistData';
import { ARCHIVIST_CHAPTER_LINES } from './tower2Script';
import { PRETEND_RULES, RULE_END_LINE } from './boss/prodigyData';
import { PRODIGY_PHASE_LINES } from './tower1Script';
import type { StoryLine } from './tower1Npcs';
import type { FlockView } from './boss/flock';
import { BLOC_DEFS, MOTION_REPLIES, MOTIONS } from './boss/flockData';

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
  'npc:archivist': {
    took: ['As written.', '(writes it down) Taken.'],
    tookBig: ['Page forty. I remember it well.'],
    lost: ['Hm. A footnote.', '(licks a finger, turns a page)'],
    lostBig: ['That is not in the book.'],
    check: ['Check. It says so here.'],
  },
  'npc:penny-farthing': {
    took: ['Sorry, sorry, mine now!', 'Got it, gotta go!'],
    tookBig: ['Oh! Big one! Sorry!'],
    lost: ["Oh no, I wasn't looking.", 'Late again.'],
    lostBig: ['That was my fastest piece!'],
    check: ['Check! Quick, quick.'],
  },
  'npc:tick-and-tock': {
    took: ['Tick: Taken at three.', 'Tock: Five past.'],
    tookBig: ['Tick and Tock: Right on the hour.'],
    lost: ["Tick: That's your fault.", "Tock: It's YOUR fault."],
    lostBig: ['Tick and Tock: (silence. Then both, at once) "Typical."'],
    check: ['Tick: Check at three.', 'Tock: Five past.'],
  },
  'npc:agatha-overdue': {
    took: ['(whispering) Returned.', '(whispering) That one is mine now.'],
    tookBig: ['(stamps it) Overdue.'],
    lost: ['(whispering) Shh.', '(whispering) Please do not run in the reading room.'],
    lostBig: ['(whispering, sharply) That was a reference copy.'],
    check: ['(whispering) Check. Shh.'],
  },
  'npc:barnaby-snooze': {
    took: ['(snores, takes it)', 'Mm. Mine.'],
    tookBig: ['(opens one eye) Ha.'],
    lost: ['(snores louder)', 'Mm? Oh.'],
    lostBig: ['(wakes up) Who did that?'],
    check: ['(without opening his eyes) Check.'],
  },
  'npc:wendell-hindsight': {
    took: ['As I predicted. Afterwards.', 'Historically, that piece was always going to fall.'],
    tookBig: ['A turning point. I shall write a chapter.'],
    lost: ['In hindsight, yes.', 'I knew that. Now.'],
    lostBig: ['History will be kind to me. I am writing it.'],
    check: ['Check. As it was in 1851.'],
  },
  'npc:the-carrier': {
    took: ['(stamps the piece RECEIVED)', '(puts it in the mail bag)'],
    tookBig: ['(rings a small bicycle bell)'],
    lost: ['(Return to sender.)', '(looks at the envelope. Sighs.)'],
    lostBig: ['(drops the whole bag)'],
    check: ['(delivers a small card: CHECK)'],
  },
  'npc:madame-horologe': {
    took: ['Tick.', 'On time. Unlike you.'],
    tookBig: ['Precisely.'],
    lost: ['Tock.', 'Hm. Late, but good.'],
    lostBig: ['I heard that one coming. I hated it.'],
    check: ['Check. Tick, tock.'],
  },
  'npc:blitz-bertrand': {
    took: ['Mine, mine, mine.', 'Next, next, next.'],
    tookBig: ['Big one! Big one! Big one!'],
    lost: ['Fine, fine, fine.', 'Whatever, whatever.'],
    lostBig: ['No, no, no, no.'],
    check: ['Check, check, check.'],
  },
  'npc:reginald-beak': {
    took: ['A capture. Derivative.', 'Correct. Unremarkable.'],
    tookBig: ['Four out of ten for your defence.'],
    lost: ['Bold. Wrong, but bold.', 'Noted.'],
    lostBig: ['Seven out of ten. I will allow it.'],
    check: ['Check. One star.'],
  },
  'npc:rowan-thistle': {
    took: ["That one's mulch now.", 'Into the compost.'],
    tookBig: ['Big one! That needs a wheelbarrow.'],
    lost: ['Oh, it was boggy there.', 'Fair enough.'],
    lostBig: ["I'll water it more next time."],
    check: ['Check! Mind the bog.'],
  },
  'npc:allotment-committee': {
    took: ['Chair: Motion to take it. Second: Seconded.', 'Third: Can we discuss it? (too late)'],
    tookBig: ['Carried unanimously.'],
    lost: ['Chair: Noted.', 'Third: I said we should have discussed it.'],
    lostBig: ['Chair: Motion to adjourn.'],
    check: ['Chair: Motion to check. Second: Seconded.'],
  },
  'npc:petunia-pottage': {
    took: ['Like picking a marrow.', 'Ripe.'],
    tookBig: ['Fourteen pounds of that!'],
    lost: ['My marrow would never.', 'Hm.'],
    lostBig: ["That was nearly as big as my marrow."],
    check: ['Check. Firmly.'],
  },
  'npc:ferdinand-fungus': {
    took: ['(sniffs it) Edible.', 'Foraged.'],
    tookBig: ["That'll feed me a week."],
    lost: ["I've had worse.", 'Bit chewy anyway.'],
    lostBig: ["I've eaten worse."],
    check: ['Check. It spreads.'],
  },
  'npc:barry-the-beekeeper': {
    took: ["(muffled) Don't mind the bees.", '(muffled) Got it.'],
    tookBig: ['(muffled) The bees did that.'],
    lost: ['(muffled) Ow.', '(lifts the veil, looks, puts it back down)'],
    lostBig: ["(muffled) They're very calm today."],
    check: ['(muffled) Check, I think.'],
  },
  'npc:dr-lichen': {
    took: ['Mine... (instant)', 'Taken... (instant)'],
    tookBig: ['Patience... pays.'],
    lost: ['Slow... and... steady.', 'Hm... (instant)'],
    lostBig: ['That... took... time.'],
    check: ['Check. (fast)'],
  },
  'npc:mortimer-mole': {
    took: ['Down the hole with you.', 'Another one for the hole.'],
    tookBig: ['Biggest thing I ever caught.'],
    lost: ['Fell in my own one.', 'Happens.'],
    lostBig: ['Mind the gap. I did not.'],
    check: ['Check. Watch your step.'],
  },
  'npc:mycelia-spore': {
    took: ['The network takes it.', 'Absorbed.'],
    tookBig: ['The network is grateful.'],
    lost: ['The network will remember this.', 'A setback for the network.'],
    lostBig: ['The network is very patient.'],
    check: ['Check. The network sees it.'],
  },
  'npc:groundskeeper': {
    took: ['Back into the ground, dear.', 'Nothing wasted.'],
    tookBig: ['Oh, that was a big one. Lovely root on it.'],
    lost: ['Hm. Pruned.', 'It will come up again.'],
    lostBig: ['(very quietly) Oh.'],
    check: ['Check, dear. Mind your feet.'],
  },
  'npc:hedge-maze-pigeon': {
    took: ['Coo.', '(pecks the piece off the board)'],
    tookBig: ['(adjusts his flat cap)'],
    lost: ['Coo?', '(looks at the hole in the roof)'],
    lostBig: ['(ruffles his feathers)'],
    check: ['Coo. (taps the King)'],
  },
  'npc:footman': {
    took: ['Announcing a capture.', 'Announcing that your piece has left.'],
    tookBig: ['Announcing a very large capture. With pleasure.'],
    lost: ['Announcing a loss. A small one.', 'Announcing... nothing. Carry on.'],
    lostBig: ['Announcing that I would like that back.'],
    check: ['Announcing check.'],
  },
  'npc:lady-lorgnette': {
    took: ['I saw that coming, darling.', 'Everyone will hear about this.'],
    tookBig: ['Oh, that was your favourite. I can tell.'],
    lost: ['How rude.', 'I shall tell everyone that was a trick.'],
    lostBig: ['(lowers the opera glasses) Well.'],
    check: ['Check, darling. Do keep up.'],
  },
  'npc:reflet-twins': {
    took: ['Reflet: Ours.', 'Reflet: Ours. (a beat late)'],
    tookBig: ['Both: Bravo.'],
    lost: ['Reflet: Yours.', 'Reflet: Yours. (a beat late)'],
    lostBig: ['Both: (look at each other accusingly)'],
    check: ['Both: Check. Check.'],
  },
  'npc:count-fumee': {
    took: ['(puff) Gone.', '(puff) Mine now.'],
    tookBig: ['(a very large puff)'],
    lost: ['(coughs in his own smoke)', 'A mere... (puff)'],
    lostBig: ['(puff. He reappears without his hat.)'],
    check: ['Check. (puff)'],
  },
  'npc:jester': {
    took: ['Ha! Honest capture.', 'Ha!'],
    tookBig: ['Ha! Ha! Ha! Sorry. Ha!'],
    lost: ['Ha! Fair.', 'Ha. That one was funny for you.'],
    lostBig: ['Ha... I liked that one.'],
    check: ['Ha! Check! Honestly!'],
  },
  'npc:pigeon-ambassador': {
    took: ['(files the piece in the briefcase)', '(bows)'],
    tookBig: ['(bows very low)'],
    lost: ['(a stiff, offended coo)', '(writes a small note)'],
    lostBig: ['(closes the briefcase slowly)'],
    check: ['(bows at the King)'],
  },
  'npc:madame-vex': {
    took: ['Wrong piece, darling.', 'Mine.'],
    tookBig: ['Never the one you were watching.'],
    lost: ['Lucky.', 'Rude.'],
    lostBig: ['You looked. You looked right at it.'],
    check: ['Check. Pick a card.'],
  },
  'npc:nobody': {
    took: ['Nobody took it.', '(from the dark) Gone.'],
    tookBig: ['Nobody needed that.'],
    lost: ['Nobody minds.', '(silence)'],
    lostBig: ['Nobody liked that one anyway.'],
    check: ['Check. From nowhere.'],
  },
  'npc:diplomat': {
    took: ['(bows) Thank you.', 'Noted.'],
    tookBig: ['(bows a little lower) A significant concession.'],
    lost: ['(bows) Of course.', 'A fair exchange.'],
    lostBig: ['(a pause) Noted.'],
    check: ['Check. With respect.'],
  },
  'npc:reflection': {
    took: ['Mine. (a beat late)', 'Taken. (a beat late)'],
    tookBig: ['I would have done that too. I did.'],
    lost: ['Hm. (a beat late)', 'I knew that. (a beat late)'],
    lostBig: ['...Yes. (a beat late)'],
    check: ['Check. (a beat late)'],
  },
  // Tower 5 (tower-5.md section 10): pigeons only coo. With Subtitles on, STORY_MATCH_SUBS shows what they mean.
  'npc:brother-pip': { took: ['Coo.'], tookBig: ['Coo. Coo.'], lost: ['(bows) Coo.'], lostBig: ['(the robe falls over its head) Coo.'], check: ['Coo?'] },
  'npc:sister-crumb': { took: ['(blesses it first) Coo.'], tookBig: ['(blesses it twice) Coo.'], lost: ['Coo.'], lostBig: ['(blesses the empty square) Coo.'], check: ['(blesses your King) Coo.'] },
  'npc:ambrose-quill': { took: ['(stamps it) Coo.'], tookBig: ['(stamps it twice) Coo.'], lost: ['(notes it down) Coo.'], lostBig: ['(underlines something) Coo.'], check: ['(stamps your King) Coo.'] },
  'npc:doug': { took: ['Coo. Coo. Coo.'], tookBig: ['(the coat cheers) Coo!'], lost: ['(the coat sways) Coo.', '(one beak blames another) Coo.'], lostBig: ['(the hat falls off. Someone puts it back.) Coo.'], check: ['(in harmony) Coo.'] },
  'npc:ruy-lopeck': { took: ['Coo.', 'Coo!'], tookBig: ['Coo!!'], lost: ['Coo?!'], lostBig: ['Coo??'], check: ['Coo+.'] },
  'npc:geraldine': { took: ['(sits on it) Coo.'], tookBig: ['(sits on it, firmly) Coo.'], lost: ['Coo.'], lostBig: ['(looks at your posture) Coo.'], check: ['Coo.'] },
  'npc:nimbus-pluvial': { took: ['(to the camera) Coo.'], tookBig: ['(to the camera) Coo, coo.'], lost: ['(taps the map) Coo.'], lostBig: ['(to the camera, smiling) Coo.'], check: ['Coo. Coo-coo.'] },
  'npc:feral-choir': { took: ['Coooo.'], tookBig: ['(a rising chord) Coooooo.'], lost: ['(one voice drops out) Coo.'], lostBig: ['(a minor chord) Cooo.'], check: ['(fortissimo) COOOO.'] },
  'npc:hildegard-plume': { took: ['(writes something) Coo.'], tookBig: ['(her Queen, gently) Coo.'], lost: ['Coo?'], lostBig: ['(very calm) Coo.'], check: ['Coo.'] },
  'npc:sid': { took: ['COO.'], tookBig: ['COO!'], lost: ['(screams) COO.'], lostBig: ['(screams louder) COO.'], check: ['COO.'] },
  'npc:flock': { took: ['(the tally shifts) Coo.'], tookBig: ['(three blocs at once) Coo!'], lost: ['(a perch empties) Coo.'], lostBig: ['(Beakonsfield bangs the gavel) Coo.'], check: ['(Gerald looks at your King) Coo.'] },
  'npc:magnus': { took: ['Coo.'], tookBig: ['Coo.'], lost: ['(not surprised) Coo.'], lostBig: ['(very slightly surprised) Coo.'], check: ['Coo.'] },
};

/**
 * Tower 5's in-match lines with Subtitles on (owner decision, issue #298): the
 * same coos, each with its meaning in brackets. Same keys and order as above.
 */
export const STORY_MATCH_SUBS: Readonly<Record<string, Partial<Record<StoryReaction, readonly string[]>>>> = {
  'npc:brother-pip': { took: ['Coo. [Sorry.]'], tookBig: ['Coo. Coo. [Sorry. So sorry.]'], lost: ['(bows) Coo. [Sorry.]'], lostBig: ['(the robe falls over its head) Coo. [Sorry.]'], check: ['Coo? [Sorry, is that check?]'] },
  'npc:sister-crumb': { took: ['(blesses it first) Coo. [Bless.]'], tookBig: ['(blesses it twice) Coo. [Bless, bless.]'], lost: ['Coo. [Bless it anyway.]'], lostBig: ['(blesses the empty square) Coo. [Bless where it was.]'], check: ['(blesses your King) Coo. [He needs it, dear.]'] },
  'npc:ambrose-quill': { took: ['(stamps it) Coo. [Noted.]'], tookBig: ['(stamps it twice) Coo. [Noted, in triplicate.]'], lost: ['(notes it down) Coo. [Noted.]'], lostBig: ['(underlines something) Coo. [This will need a form.]'], check: ['(stamps your King) Coo. [Check. Witnessed.]'] },
  'npc:doug': { took: ['Coo. Coo. Coo. [Doug. Doug. Doug.]'], tookBig: ['(the coat cheers) Coo! [Doug!]'], lost: ['(the coat sways) Coo. [Not that one.]', '(one beak blames another) Coo. [You said that one.]'], lostBig: ['(the hat falls off. Someone puts it back.) Coo. [Doug.]'], check: ['(in harmony) Coo. [Check, says Doug.]'] },
  'npc:ruy-lopeck': { took: ['Coo. [Bxf7.]', 'Coo! [Nxe5!]'], tookBig: ['Coo!! [Qxd8!!]'], lost: ['Coo?! [?!]'], lostBig: ['Coo?? [??]'], check: ['Coo+. [+.]'] },
  'npc:geraldine': { took: ['(sits on it) Coo. [Mine now, dear.]'], tookBig: ['(sits on it, firmly) Coo. [There.]'], lost: ['Coo. [Shoulders back.]'], lostBig: ['(looks at your posture) Coo. [I blame the posture.]'], check: ['Coo. [Sit up, dear. You are in check.]'] },
  'npc:nimbus-pluvial': { took: ['(to the camera) Coo. [Scattered losses in the east.]'], tookBig: ['(to the camera) Coo, coo. [A big one coming down.]'], lost: ['(taps the map) Coo. [Unseasonal.]'], lostBig: ['(to the camera, smiling) Coo. [As I said. Bring a coat.]'], check: ['Coo. Coo-coo. [Pressure building on the king\'s side.]'] },
  'npc:feral-choir': { took: ['Coooo. [Coooo.]'], tookBig: ['(a rising chord) Coooooo. [Coooooo.]'], lost: ['(one voice drops out) Coo. [Coo.]'], lostBig: ['(a minor chord) Cooo. [Cooo.]'], check: ['(fortissimo) COOOO. [COOOO.]'] },
  'npc:hildegard-plume': { took: ['(writes something) Coo. [Interesting.]'], tookBig: ['(her Queen, gently) Coo. [She needs this. Let her have it.]'], lost: ['Coo? [And how did that feel?]'], lostBig: ['(very calm) Coo. [We will unpack that next week.]'], check: ['Coo. [Let\'s sit with that.]'] },
  'npc:sid': { took: ['COO. [MINE.]'], tookBig: ['COO! [MINE!]'], lost: ['(screams) COO. [MINE.]'], lostBig: ['(screams louder) COO. [MINE!!]'], check: ['COO. [MINE.]'] },
  'npc:flock': { took: ['(the tally shifts) Coo. [Carried.]'], tookBig: ['(three blocs at once) Coo! [Carried, by a large majority.]'], lost: ['(a perch empties) Coo. [The member has left the chamber.]'], lostBig: ['(Beakonsfield bangs the gavel) Coo. [ORDER.]'], check: ['(Gerald looks at your King) Coo. [Check. Carried.]'] },
  'npc:magnus': { took: ['Coo. [Expected.]'], tookBig: ['Coo. [Adequate.]'], lost: ['(not surprised) Coo. [Fine.]'], lostBig: ['(very slightly surprised) Coo. [Hm.]'], check: ['Coo. [Check.]'] },
};

const BIG: ReadonlySet<PieceType> = new Set<PieceType>(['queen', 'rook', 'chancellor', 'archbishop']);

/** The opponent's line after a move, or null. The opponent plays `side`. */
export function storyReaction(npcId: string, record: MoveRecord, inCheck: boolean, ply: number, side: 'white' | 'black' = 'black', subtitles = false): string | null {
  const lines = (subtitles ? STORY_MATCH_SUBS[npcId] : undefined) ?? STORY_MATCH_LINES[npcId];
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

/**
 * What the Archivist, Folio and Viktor say as the fight moves (tower-2.md
 * section 10): a Chapter scene, the Script read out with Viktor's reply to its
 * Footnote, a Prophecy, and a line when a Script breaks or completes.
 */
export function archivistLines(was: ArchivistView | null, now: ArchivistView, options: { seed: number; unravelling: boolean }): StoryLine[] {
  const out: StoryLine[] = [];
  const pick = <T,>(items: readonly T[], salt: number) => items[Math.abs(options.seed + salt) % items.length];
  if (was && now.chapter > was.chapter) {
    const key = now.chapter === 2 && now.chapterReason === 'broken' ? '2-broken' : String(now.chapter);
    return [...(ARCHIVIST_CHAPTER_LINES[key] ?? [])];
  }
  const revealed = now.script && (!was?.script || was.script.labels.join() !== now.script.labels.join() || was.writing);
  if (revealed && now.script) {
    const def = FOOTNOTES[now.script.footnote.id];
    out.push({ id: `script.${now.round}`, speaker: 'Archivist', text: `${now.script.labels.map((l, i) => `${i + 1}. ...${l}`).join(' ')}. ${def.archivist}` });
    out.push({ id: `script.reply.${now.round}`, speaker: 'Viktor', text: options.unravelling && def.viktorUnravelling ? def.viktorUnravelling : def.viktor });
    if (now.script.prophecy) out.push({ id: `prophecy.${now.round}`, speaker: 'Archivist', text: `You will play ${now.script.prophecy.to}.` });
    return out;
  }
  if (was?.script && now.script && was.script.prophecyResult === 'pending' && now.script.prophecyResult !== 'pending') {
    return now.script.prophecyResult === 'kept'
      ? [{ id: `kept.${now.round}`, speaker: 'Archivist', text: 'Yes.' }, { id: `kept2.${now.round}`, speaker: 'Viktor', text: 'I was going to anyway.' }, { id: `kept3.${now.round}`, speaker: 'Archivist', text: 'Yes.' }]
      : [{ id: `refused.${now.round}`, speaker: 'Archivist', text: '(writes in the margin)' }, { id: `refused2.${now.round}`, speaker: 'Viktor', text: 'What did you write?' }, { id: `refused3.${now.round}`, speaker: 'Archivist', text: "'Sulked.'" }];
  }
  if (was && now.stats.broken > was.stats.broken) {
    return pick(SCRIPT_BROKEN_LINES, now.stats.broken).map((l, i) => ({ id: `broken.${now.round}.${i}`, speaker: l.speaker, text: l.text }));
  }
  if (was && now.stats.completed > was.stats.completed) {
    return pick(SCRIPT_DONE_LINES, now.stats.completed).map((l, i) => ({ id: `done.${now.round}.${i}`, speaker: l.speaker, text: l.text }));
  }
  return out;
}

// ── The Flock (Tower 5) ──────────────────────────────────────────────────────

const fcoo = (id: string, speaker: string, sound: string, meaning: string): StoryLine => ({ id, speaker, text: sound, sub: `${sound} [${meaning}]` });
const slug = (name: string): string => name.toLowerCase().replace(/[^a-z]+/g, '-');
const faside = (id: string, aside: string, sound: string, nonsense: string): StoryLine => ({ id, speaker: 'Viktor', text: `(to himself) ${aside}`, sub: `${sound} [${nonsense}]` });

/** The Sitting scenes (tower-5.md section 10). Pigeons coo; Subtitles give the meaning. */
export const FLOCK_SITTING_LINES: Readonly<Record<'1' | '2' | '2bloc' | '3', readonly StoryLine[]>> = {
  '1': [
    fcoo('sit1.1', 'Beakonsfield', 'Coo. Coo.', 'Order. Order.'),
    { id: 'sit1.2', speaker: null, text: '(The tally lights up. Doves 4, Hawks 4, Crumbs 3.)' },
    faside('sit1.3', 'They are voting on their moves.', 'Coo.', 'I am voting for soup.'),
    fcoo('sit1.4', 'The Flock', 'Coo.', 'Carried.'),
  ],
  '2': [
    { id: 'sit2.1', speaker: null, text: '(Every pigeon starts cooing at once. Beakonsfield bangs the gavel. It does nothing.)' },
    faside('sit2.2', 'Is this a debate?', 'Coo?', 'Is this a sandwich?'),
    fcoo('sit2.3', 'Beakonsfield', 'COO.', 'ORDER.'),
    { id: 'sit2.4', speaker: null, text: '(It is a debate.)' },
  ],
  '2bloc': [
    { id: 'sit2b.1', speaker: null, text: '(The last of a bloc flies up to the gallery. The others look at the empty perches.)' },
    fcoo('sit2b.2', 'The Flock', '(a sound like a motion of no confidence) Coo.', 'No confidence.'),
  ],
  '3': [
    { id: 'sit3.1', speaker: null, text: '(Gerald stands up. Every pigeon in the room turns to look at him. He has never stood up.)' },
    { id: 'sit3.2', speaker: null, text: '(He votes.)' },
    faside('sit3.3', '...He votes?', 'Coo?', 'Gerald is a kettle?'),
    fcoo('sit3.4', 'Beakonsfield', '(puts the gavel down. Very quietly) Coo.', 'Order.'),
    { id: 'sit3.5', speaker: null, text: '(Every pigeon in the tower lands at once, on every ledge, every beam, every frame. None of them on a square. All of them watching.)' },
  ],
};

/**
 * The ten voters' own lines (tower-5.md section 9, their quirks): one when they
 * second a Motion their bloc tables, one when their piece is captured and they
 * leave the chamber. Beakonsfield (the Speaker) only says "Order"; Gerald abstains.
 */
export const VOTER_LINES: Readonly<Record<string, { second: [string, string]; leave: [string, string] }>> = {
  'Dovey Jones': { second: ['Coo.', 'Seconded. Any crumbs will be confiscated.'], leave: ['(clutches a small locker key) Coo.', 'Nobody touch my locker.'] },
  Plumella: { second: ['(does not look up from her knitting) Coo.', 'Seconded. Purl two.'], leave: ['(takes the knitting with her) Coo.', 'I will finish this in the gallery.'] },
  'Coo-per': { second: ['(writes it down) Coo.', 'Seconded. It is in the minutes.'], leave: ['(hands the minutes to nobody) Coo.', 'The minutes are adjourned.'] },
  Wingston: { second: ['(rises, as if for the last time) Coo!', 'I second this with my whole heart.'], leave: ['(a very long speech, then) Coo.', 'Remember me.'] },
  Squabrina: { second: ['Coo.', 'Seconded. Fight me.'], leave: ['(on her way out) Coo.', 'Suspension number five. Worth it.'] },
  Peckham: { second: ['(hops) Coo! Coo!', 'Seconded! Seconded!'], leave: ['(hops off the board) Coo!', 'That was so exciting!'] },
  Hatchworth: { second: ['Coo?', 'Seconded? Is that what I do?'], leave: ['Coo?', 'Was I meant to move?'] },
  Crumbert: { second: ['(mouth full of sandwich) Coo.', 'Shegunded.'], leave: ['(holds the sandwich up, safe) Coo.', 'The sandwich survives.'] },
  'Gustav Grain': { second: ['Coo.', 'Seconded. I object.'], leave: ['Coo.', 'Let it be noted that I object.'] },
  'Pidge Podge': { second: ['Coo.', 'Seconded. Whatever the last one said.'], leave: ['Coo.', 'I agree with whoever took me.'] },
};

/**
 * What the Flock and Viktor say as the fight moves: a new Sitting, a Motion
 * tabled (Beakonsfield coos "Order", Viktor answers), a bloc leaving the
 * chamber. Subtitles versions ride on each line (`sub`).
 */
export function flockLines(was: FlockView | null, now: FlockView, options: { unravelling: boolean }): StoryLine[] {
  const out: StoryLine[] = [];
  if (was && now.sitting > was.sitting) {
    const key = now.sitting === 3 ? '3' : now.sittingReason === 'bloc' ? '2bloc' : '2';
    out.push(...FLOCK_SITTING_LINES[key].map(l => ({ ...l, id: `${l.id}.${now.round}` })));
  }
  const m = now.motion;
  if (m && !m.started && (!was?.motion || was.motion.id !== m.id || was.motion.startRound !== m.startRound)) {
    const def = MOTIONS[m.id];
    const reply = MOTION_REPLIES[m.id];
    out.push({ id: `motion.${now.round}.b`, speaker: 'Beakonsfield', text: def.coo, sub: `${def.coo} [${def.sub}]` });
    // A member of the tabling bloc still in the chamber seconds it, taking turns by round.
    const seconders = now.voters.filter(v => v.bloc === m.bloc && v.square !== null && VOTER_LINES[v.name]);
    const seconder = seconders.length ? seconders[now.round % seconders.length] : null;
    if (seconder) {
      const [sound, meaning] = VOTER_LINES[seconder.name].second;
      out.push(fcoo(`motion.${now.round}.s`, seconder.name, sound, meaning));
    }
    const aside = options.unravelling && reply.mad ? reply.mad : reply.aside;
    out.push({ ...faside(`motion.${now.round}.v`, aside, 'Coo.', reply.nonsense) });
  }
  if (was) {
    // A voter whose piece is taken says goodbye on the way out. One per move, so a card
    // that takes several at once does not fill the speech box.
    const gone = now.voters.find(v => VOTER_LINES[v.name] && v.square === null && was.voters.find(w => w.name === v.name)?.square);
    if (gone) out.push(fcoo(`leave.${slug(gone.name)}`, gone.name, ...VOTER_LINES[gone.name].leave));
    for (const bloc of ['doves', 'hawks', 'crumbs'] as const) {
      if (was.tally[bloc] > 0 && now.tally[bloc] === 0) {
        const name = BLOC_DEFS[bloc].name;
        out.push(faside(`left.${bloc}`, `Their ${name} have left the chamber.`, 'Coo.', `My ${name.toLowerCase()} are in my coat.`));
      }
    }
  }
  return out;
}
