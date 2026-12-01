import { changeComposure, clearFlag, loadoutCurses, removeCard, setFlag, type RunState } from './run';
import { RELIC_IDS, type RelicId } from './relicIds';
import { MATCH_RELICS } from '../engine/relics';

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
  return run.relics.includes(RELIC_IDS.toyTelescope) || run.flags.includes('scout-next');
}

/** Rounds of warning before a boss effect starts (Crayon of Truth: 2). */
export function bossAnnounceLead(run: RunState): number {
  return run.relics.includes(RELIC_IDS.crayonOfTruth) ? 2 : 1;
}

export type PerchChoice = 'recover' | 'removeCurse' | 'scout';

/** The Perch (README section 2): pick one. Nap Mat makes recovering 2. */
export function perchOptions(run: RunState): { choice: PerchChoice; blocker: string | null }[] {
  return [
    { choice: 'recover', blocker: run.composure >= run.maxComposure ? 'Composure is full.' : null },
    { choice: 'removeCurse', blocker: loadoutCurses(run.loadout).length ? null : 'No curse to remove.' },
    { choice: 'scout', blocker: null },
  ];
}

export function applyPerch(run: RunState, choice: PerchChoice, curseId?: string): RunState {
  if (run.status !== 'active') return run;
  const option = perchOptions(run).find(o => o.choice === choice);
  if (!option || option.blocker) return run;
  if (choice === 'recover') return changeComposure(run, run.relics.includes(RELIC_IDS.napMat) ? 2 : 1);
  if (choice === 'removeCurse') {
    const curses = loadoutCurses(run.loadout);
    if (curseId !== undefined && !curses.includes(curseId)) return run;
    return removeCard(run, curseId ?? curses[0]);
  }
  return setFlag(run, 'scout-next');
}

/** The scouting flag lasts one match: clear it once the match starts. */
export function clearScout(run: RunState): RunState {
  return clearFlag(run, 'scout-next');
}
