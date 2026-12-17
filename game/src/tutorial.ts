import type { Screen } from './routes';

/** What the coach's main button does. 'wait' shows no button: the player acts. */
export type TutorialAction = 'next' | 'start-match' | 'wait' | 'finish';

export interface TutorialStep {
  id: string;
  /** The screen this step explains. */
  screen: Screen;
  title: string;
  body: string;
  /** Phone wording, when touch works differently from a mouse. */
  touchBody?: string;
  action: TutorialAction;
  button?: string;
}

/** The guided first match against Chick: menu, draft, match. */
export const TUTORIAL_STEPS: TutorialStep[] = [
  {
    id: 'welcome',
    screen: 'menu',
    title: 'Welcome to Pigeon Chess',
    body: 'Draft cards to change the rules of chess, then test them against Chick, a gentle bot.',
    action: 'start-match',
    button: 'Play Chick',
  },
  {
    id: 'draft-cards',
    screen: 'draft',
    title: 'Draft your modifiers',
    body: 'Click a card to read it. Draft up to five.',
    touchBody: 'Tap a card to read it. Draft up to five.',
    action: 'next',
  },
  {
    id: 'draft-budget',
    screen: 'draft',
    title: 'Budget and curses',
    body: 'Cards cost points. Curses hurt you but refund points.',
    action: 'next',
  },
  {
    id: 'draft-start',
    screen: 'draft',
    title: 'Ready?',
    body: 'Picks are optional. Press Start match when ready.',
    action: 'wait',
  },
  {
    id: 'match-move',
    screen: 'game',
    title: 'Your move',
    body: 'You play white. Click a piece, then click a highlighted square to move it.',
    touchBody: 'You play white. Tap a piece, then tap a highlighted square to move it.',
    action: 'next',
  },
  {
    id: 'match-read',
    screen: 'game',
    title: 'Read the board',
    body: 'Hover over a square to see what is on it: a piece\'s powers, lava, smoke and more.',
    touchBody: 'Hold your finger on a square to see what is on it. Let go to close it.',
    action: 'next',
  },
  {
    id: 'match-modifiers',
    screen: 'game',
    title: 'Modifiers in play',
    body: 'Look for Modifiers to see the cards in play. If a piece vanishes, check Moves and chat for the cause.',
    action: 'next',
  },
  {
    id: 'match-chat',
    screen: 'game',
    title: 'Chick talks back',
    body: 'Lines pop up in a dialogue box. Click it to skip ahead. You can chat too in the Moves and chat panel.',
    touchBody: 'Lines pop up in a dialogue box. Tap it to skip ahead. You can chat too under Moves and chat.',
    action: 'next',
  },
  {
    id: 'match-goal',
    screen: 'game',
    title: 'Win the game',
    body: 'Trap Chick’s king in check. If Chick can’t move the king to safety, capture the attacker or block the attack, that’s checkmate. You win!',
    action: 'finish',
    button: 'Got it',
  },
];

const KEY = 'pg2-tutorial';

/** True once the player finished or skipped the tour, so it is not offered again. */
export function tutorialSeen(): boolean {
  try {
    return localStorage.getItem(KEY) !== null;
  } catch {
    return true;
  }
}

export function markTutorialSeen(outcome: 'done' | 'skipped'): void {
  try {
    localStorage.setItem(KEY, outcome);
  } catch {
    // Storage blocked: the offer may show again next visit.
  }
}

/**
 * The step to show after the screen changes. Moving forward to a screen the
 * tour covers jumps to that screen's first step; leaving the tour's path ends it.
 */
export function stepForScreen(current: number, screen: Screen): number | null {
  if (TUTORIAL_STEPS[current].screen === screen) return current;
  if (screen === 'settings') return current;
  const next = TUTORIAL_STEPS.findIndex((step, index) => index > current && step.screen === screen);
  return next === -1 ? null : next;
}

/**
 * The tour's step once the tutorial match has ended: the last step, so the
 * player can still press Got it (after See board on a phone, where the result
 * card comes first). Steps on other screens stay as they are.
 */
export function stepAfterMatchEnd(current: number): number {
  if (TUTORIAL_STEPS[current]?.screen !== 'game') return current;
  return TUTORIAL_STEPS.length - 1;
}

/** How leaving the tour's path is recorded: a finished tutorial match counts as done, not skipped. */
export function leaveOutcome(current: number, matchOver: boolean): 'done' | 'skipped' {
  return matchOver && TUTORIAL_STEPS[current]?.screen === 'game' ? 'done' : 'skipped';
}

/**
 * The step number the tour card shows, as "n of total". The tour now starts on
 * the draft (the Coach's M10), so the menu's welcome step does not count when
 * it is not shown.
 */
export function tourCount(step: number): { n: number; of: number } {
  const first = TUTORIAL_STEPS.findIndex(s => s.screen !== 'menu');
  const start = step >= first ? first : 0;
  return { n: step - start + 1, of: TUTORIAL_STEPS.length - start };
}
