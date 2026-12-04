import { STREAK_GOAL } from '../gameCoreLite';
import type { SfxName } from '../sfx';

/**
 * Player-facing words for the capture streak and its payoff (docs/design/tactical-nuke.md).
 * The feature is secret until the owner announces it. Until then the game shows
 * placeholder names. At launch, set REVEAL_REAL_NAMES to true: nothing else changes.
 */
export const REVEAL_REAL_NAMES = false;

const REAL = { payoff: 'Tactical Nuke', streak: 'Kill streak', incoming: 'TACTICAL NUKE INCOMING' } as const;
const PLACEHOLDER = { payoff: 'Big Finish', streak: 'Streak', incoming: 'BIG FINISH INCOMING' } as const;

const NAMES = REVEAL_REAL_NAMES ? REAL : PLACEHOLDER;

/** The payoff's name: "Big Finish" until launch. */
export const PAYOFF_NAME: string = NAMES.payoff;
/** The counter's name: "Streak" until launch. */
export const STREAK_NAME: string = NAMES.streak;
/** The countdown banner. */
export const INCOMING_TEXT: string = NAMES.incoming;

/** The rule in one line, for the badge's hold-to-read text. */
export const STREAK_RULE = `${STREAK_NAME}: each enemy piece you capture adds 1. Losing any of your pieces sets it back to 0.`;

/** The result line: "Win by Big Finish". */
export function payoffResultLine(winnerName: string): string {
  return `${winnerName} wins by ${PAYOFF_NAME}.`;
}

/** Seconds the countdown runs; it can be skipped after the first. */
export const COUNTDOWN_SECONDS = 5;
export const SKIP_AFTER_MS = 1000;
/** The result screen ignores taps this long after the countdown, so a skip tap never hits Rematch. */
export const RESULT_TAP_GUARD_MS = 300;

export interface StreakToast {
  text: string;
  /** Stays until the streak changes (the opponent's last warning). */
  sticky?: boolean;
  sound: SfxName | null;
  /** Amber warning for the opponent. */
  warning?: boolean;
}

/**
 * The popup for a streak that just reached `count`, for the streak's owner
 * (`mine`) or the opponent. Null when nothing shows. With fog the opponent sees none.
 */
export function milestoneToast(count: number, mine: boolean): StreakToast | null {
  if (mine) {
    switch (count) {
      case 5: return { text: `${STREAK_NAME}: 5`, sound: STREAK_SOUNDS.streak };
      case 10: return { text: `${STREAK_NAME}: 10`, sound: STREAK_SOUNDS.streak };
      case 15: return { text: `${STREAK_NAME}: 15. Unstoppable pigeon.`, sound: STREAK_SOUNDS.streak };
      case 20: return { text: `20. ${STREAK_GOAL - 20} more.`, sound: STREAK_SOUNDS.streak };
      case STREAK_GOAL - 1: return { text: 'ONE MORE.', sound: STREAK_SOUNDS.warning };
      case STREAK_GOAL: return { text: `${PAYOFF_NAME} ready`, sound: STREAK_SOUNDS.ready };
      default: return null;
    }
  }
  switch (count) {
    case 10: return { text: `Enemy ${STREAK_NAME.toLowerCase()}: 10`, sound: null, warning: true };
    case 15: return { text: `Enemy ${STREAK_NAME.toLowerCase()}: 15`, sound: null, warning: true };
    case 20: return { text: `Enemy ${STREAK_NAME.toLowerCase()}: 20. Take a piece!`, sound: null, warning: true };
    case STREAK_GOAL - 1: return { text: `Enemy is 1 away from a ${PAYOFF_NAME}`, sound: STREAK_SOUNDS.warning, warning: true, sticky: true };
    case STREAK_GOAL: return { text: `Enemy ${PAYOFF_NAME} ready`, sound: STREAK_SOUNDS.ready, warning: true };
    default: return null;
  }
}

/**
 * Placeholder sounds until the real ones are made (docs/audio/sfx-list.md, section 5 rows
 * nuke-streak, nuke-warning, nuke-ready, nuke-siren, nuke-tick, nuke-boom).
 */
export const STREAK_SOUNDS: Record<'streak' | 'warning' | 'ready' | 'siren' | 'tick' | 'boom', SfxName> = {
  streak: 'coo',
  warning: 'check',
  ready: 'chime',
  siren: 'storm',
  tick: 'ability',
  boom: 'gong',
};
