import { changeComposure, changeFeathers, clearFlag, loadoutCurses, removeCard, setFlag, type RunState } from './run';
import { RELIC_IDS, type RelicId } from './relicIds';
import { MATCH_RELICS } from '../engine/relics';
import { hasBoon } from './boonShop';
import { BOON_IDS } from './shopIds';

/**
 * Relics (docs/story/README.md section 5, tower-1.md section 7). This file
 * holds their data and the run-number effects. Match relics (The Bent Pawn,
 * Margaret's Feather, Bottle of Glue) change match rules: the engine reads
 * them from `GameState.relics` (engine/relics.ts). Crayon of Truth is read by
 * the boss framework.
 */

export type RelicSource = 'roost' | 'tough' | 'event';

export interface RelicDef {
  id: RelicId;
  name: string;
  rule: string;
  /** Changes match rules (needs the engine hook). */
  match: boolean;
}

export const RELICS: Readonly<Record<RelicId, RelicDef>> = {
  'bent-pawn': { id: 'bent-pawn', name: 'The Bent Pawn', rule: 'Your pawns promote when they reach the 7th rank (2nd rank for Black).', match: true },
  'margarets-feather': { id: 'margarets-feather', name: "Margaret's Feather", rule: "Once per match, cancel one pigeon interference: a Gerald landing, a flock landing or a pigeon hop. In a boss fight it cancels one of Margaret's regular Hatoful hops, never a boss effect such as a Pretend Rule.", match: true },
  'crumpled-draw-offer': { id: 'crumpled-draw-offer', name: 'The Crumpled Draw Offer', rule: 'Once per run, a lost match (not a boss match) counts as a draw instead. Then the relic is used up.', match: false },
  'gold-star-sticker': { id: 'gold-star-sticker', name: 'Gold Star Sticker', rule: '+5 Feathers for every match you win.', match: false },
  lunchbox: { id: 'lunchbox', name: 'Lunchbox', rule: 'The first non-curse card you bring to each match costs 1 point less (minimum 0).', match: false },
  'toy-telescope': { id: 'toy-telescope', name: 'Toy Telescope', rule: 'Opponent cards are always shown on the map.', match: false },
  'nap-mat': { id: 'nap-mat', name: 'Nap Mat', rule: "The Perch's \"recover Composure\" option recovers 2.", match: false },
  'crayon-of-truth': { id: 'crayon-of-truth', name: 'Crayon of Truth', rule: 'Boss effects are announced two rounds ahead instead of one.', match: true },
  'bottle-of-glue': { id: 'bottle-of-glue', name: 'Bottle of Glue', rule: 'The first time each match a piece of yours would be frozen or held (Winter, Gerald, Freeze Tag), it is not.', match: true },
  'pocket-watch': { id: 'pocket-watch', name: 'Pocket Watch', rule: 'Boss effects are announced one round earlier.', match: true },
  'library-card': { id: 'library-card', name: 'Library Card', rule: 'Card rewards offer 4 cards instead of 3.', match: false },
  'grandfathers-key': { id: 'grandfathers-key', name: "Grandfather's Key", rule: 'At each Perch, pick two different options instead of one.', match: false },
  'early-bird-alarm': { id: 'early-bird-alarm', name: 'Early Bird Alarm', rule: 'Win a match in 30 of your moves or fewer: gain 10 extra Feathers.', match: false },
  'oil-can': { id: 'oil-can', name: 'Oil Can', rule: 'Your Category C cards with a cooldown of 5 or more recharge one turn faster.', match: true },
  almanac: { id: 'almanac', name: 'Almanac', rule: 'Boss effects are announced one round earlier. Against the Groundskeeper, seedlings show a round before they are planted.', match: true },
  'wellington-boots': { id: 'wellington-boots', name: 'Wellington Boots', rule: 'The first time each match one of your pieces would be stopped or slowed by terrain (This Is My Swamp, Tide water), it is not.', match: true },
  'watering-can': { id: 'watering-can', name: 'Watering Can', rule: 'The Perch\'s "recover Composure" option also gives 15 Feathers.', match: false },
  'compost-bin': { id: 'compost-bin', name: 'Compost Bin', rule: 'Selling a card gives 20 Feathers, not 10.', match: false },
  'garden-gnome': { id: 'garden-gnome', name: 'Garden Gnome', rule: '+1 Composure now, and your max Composure is 1 higher this run.', match: false },
  trowel: { id: 'trowel', name: 'Trowel', rule: 'Overgrown nodes pay 20 extra Feathers instead of 10, and you see their extra card on the map.', match: false },
  lorgnette: { id: 'lorgnette', name: 'Lorgnette', rule: 'Boss effects are announced one round earlier. Against the Diplomat, each Treaty is laid a round before you must answer.', match: true },
  'opera-glasses': { id: 'opera-glasses', name: 'Opera Glasses', rule: "In the dark (It's Dark And I'm Scared, Night Shift, the Diplomat's fog and night) you see 1 square further, like Cat Mode. Does nothing more with Cat Mode.", match: true },
  'forged-invitation': { id: 'forged-invitation', name: 'Forged Invitation', rule: 'Opponent cards are always shown on the map, and Masked nodes are revealed.', match: false },
  'diplomatic-pouch': { id: 'diplomatic-pouch', name: 'Diplomatic Pouch', rule: 'You can hold 4 relics instead of 3.', match: false },
  'calling-card': { id: 'calling-card', name: 'Calling Card', rule: '+1 draft budget in Tough Matches, against the gatekeeper and against the boss.', match: false },
  'two-faced-coin': { id: 'two-faced-coin', name: 'Two-Faced Coin', rule: "After a Tough Match win, one of the three cards offered is one of that opponent's cards, when one fits.", match: false },
  'ballot-box': { id: 'ballot-box', name: 'Ballot Box', rule: 'Boss effects are announced one round earlier. Against the Flock, Motions are announced two rounds ahead.', match: true },
  'stale-baguette': { id: 'stale-baguette', name: 'Stale Baguette', rule: 'After each match, gain 5 Feathers for each pigeon card in it (The Birds, Distracted Piece, Hatoful Gambit, Monument To Gerald, Hatchery), either side, at most 20.', match: false },
  'viktors-old-scoresheet': { id: 'viktors-old-scoresheet', name: "Viktor's Old Scoresheet", rule: 'Your max Composure is 1 higher this run, and you recover 1 now.', match: false },
  'birdseed-pouch': { id: 'birdseed-pouch', name: 'Birdseed Pouch', rule: 'Each time your Madness state changes (Composed, Unsettled, Unravelling, Lost, Full Flock), gain 15 Feathers.', match: false },
  'pigeon-whistle': { id: 'pigeon-whistle', name: 'Pigeon Whistle', rule: 'At the Perch, Scout also shows the cards of the two matches after the next one (three in all).', match: false },
  'margarets-name-tag': { id: 'margarets-name-tag', name: "Margaret's Name Tag", rule: 'Recover 1 Composure now. At the next Perch, "recover Composure" recovers 1 more.', match: false },
  bookmark: { id: 'bookmark', name: 'Bookmark', rule: 'Once per run, after you lose a match before the boss, replay it with a new seed instead. You lose Composure only if you lose the replay.', match: false },
};

/** The relics Viktor brings into a match, for `withRelics`. */
export function matchRelicIds(run: RunState): string[] {
  const engine: readonly string[] = Object.values(MATCH_RELICS);
  return run.relics.filter(id => engine.includes(id));
}

export function isRelicId(id: string): id is RelicId {
  return Object.prototype.hasOwnProperty.call(RELICS, id);
}

/** Opponent cards show on the map: Toy Telescope, or a scouting choice for the next match. */
export function opponentCardsShown(run: RunState): boolean {
  return run.relics.includes(RELIC_IDS.toyTelescope) || run.relics.includes(RELIC_IDS.forgedInvitation) || run.flags.includes('scout-next') || run.flags.includes('scout-two') || run.flags.includes('scout-two-left') || run.flags.includes('scout-three');
}

/** Masked nodes (Tower 4) show what they are: the Forged Invitation, or a Perch Scout for the next floor. */
export function maskedShown(run: RunState): boolean {
  // Weather Vane (a Perk) shows them too.
  return run.relics.includes(RELIC_IDS.forgedInvitation) || run.flags.includes('scout-next') || hasBoon(run, BOON_IDS.weatherVane);
}

/** Rounds of warning before a boss effect starts (Crayon of Truth, Pocket Watch, Almanac, Lorgnette or Ballot Box: 2; they do not stack). */
export function bossAnnounceLead(run: RunState): number {
  return [RELIC_IDS.crayonOfTruth, RELIC_IDS.pocketWatch, RELIC_IDS.almanac, RELIC_IDS.lorgnette, RELIC_IDS.ballotBox].some(id => run.relics.includes(id)) ? 2 : 1;
}

/** Watering Can: the Perch's recover option also pays this. */
export const WATERING_CAN_FEATHERS = 15;

/** Cards a reward offers: 4 with the Library Card or after Daylight Saving's study hour. */
export function rewardCount(run: RunState): number {
  // Second Helping (a Perk) also makes it 4; they do not stack.
  return run.relics.includes(RELIC_IDS.libraryCard) || run.flags.includes(STUDY_FLAG) || hasBoon(run, BOON_IDS.secondHelping) ? 4 : 3;
}

/** Daylight Saving, "Spend it studying": the next card reward offers 4. Cleared when used. */
export const STUDY_FLAG = 'study-next';

/** Early Bird Alarm: a win in this many of Viktor's moves or fewer pays extra. */
export const EARLY_BIRD_MOVES = 30;
export const EARLY_BIRD_FEATHERS = 10;

/** `scribble`: version 3 runs only, draw 3 Napkins and keep 1 (story-run-shop.md section 3.4). */
export type PerchChoice = 'recover' | 'removeCurse' | 'scout' | 'scribble';

/** The Perch (README section 2): pick one. Nap Mat makes recovering 2. */
/** `napkinPool`: the run's Napkin pool (version 3). Scribble is offered only when it can draw something. */
export function perchOptions(run: RunState, napkinPool?: ReadonlySet<string>): { choice: PerchChoice; blocker: string | null }[] {
  return [
    { choice: 'recover', blocker: run.composure >= run.maxComposure ? 'Composure is full.' : null },
    { choice: 'removeCurse', blocker: loadoutCurses(run.loadout).length ? null : 'No curse to remove.' },
    { choice: 'scout', blocker: null },
    // Only a run with a Napkin hand (version 3) and Napkins to draw can Scribble.
    ...(run.napkins && napkinPool?.size ? [{ choice: 'scribble' as const, blocker: null }] : []),
  ];
}

export function applyPerch(run: RunState, choice: PerchChoice, curseId?: string): RunState {
  if (run.status !== 'active') return run;
  const option = perchOptions(run).find(o => o.choice === choice);
  if (!option || option.blocker) return run;
  if (choice === 'recover') {
    const tag = run.relics.includes(RELIC_IDS.margaretsNameTag) && !run.flags.includes(NAME_TAG_USED) ? 1 : 0;
    let rested = changeComposure(run, (run.relics.includes(RELIC_IDS.napMat) ? 2 : 1) + tag);
    if (tag) rested = setFlag(rested, NAME_TAG_USED);
    return run.relics.includes(RELIC_IDS.wateringCan) ? changeFeathers(rested, WATERING_CAN_FEATHERS) : rested;
  }
  if (choice === 'removeCurse') {
    const curses = loadoutCurses(run.loadout);
    if (curseId !== undefined && !curses.includes(curseId)) return run;
    return removeCard(run, curseId ?? curses[0]);
  }
  // Scribble draws its Napkins in the session (session.ts), which knows the run's pool.
  if (choice === 'scribble') return run;
  // The Pigeon Whistle (Tower 5): the two matches after the next one show too.
  if (run.relics.includes(RELIC_IDS.pigeonWhistle)) return setFlag(setFlag(run, 'scout-next'), 'scout-three');
  return setFlag(run, 'scout-next');
}

/** Margaret's Name Tag's extra Perch Composure is used. */
export const NAME_TAG_USED = 'name-tag-used';

/** The scouting flag lasts one match: clear it once the match starts. */
export function clearScout(run: RunState): RunState {
  return clearFlag(run, 'scout-next');
}
