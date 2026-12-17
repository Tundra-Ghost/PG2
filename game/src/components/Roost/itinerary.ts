import type { Goal } from './types';
import { challenges } from './winter';

// Fights that reward a similar opening should not be the only two options at a fork.
function approach(goal: Goal) {
  if (goal === 'hold' || goal === 'survive' || goal === 'turf') return 'defend';
  if (goal === 'hunt' || goal === 'clear' || goal === 'frenzy') return 'capture';
  return 'travel';
}

/**
 * Nine forks before each boss. Start with two choices, then deal two complete
 * sets of eight objectives over the next eight forks. Reserve scripted jobs
 * first, so taking a contract can turn a Hunt into the thief without changing
 * any other lane. All inputs are seed-derived and independent of player actions.
 */
export function itinerary(chapter: number, opening: Goal[], first: Goal[], second: Goal[]): Goal[][] {
  const start =
    chapter === 0
      ? (['hunt', 'heist'] as Goal[])
      : [opening[0], opening.find((goal) => approach(goal) !== approach(opening[0]))!];
  // After the opening, the fight rows are 1,3,4,5 and 7,8,9,11.
  // Scripted right lanes sit at rows 3 (elite), 8 (thief) and 9 (elite).
  // Keep the thief lane a Hunt with or without a bounty.
  const slots: (Goal | undefined)[] = Array(16).fill(undefined);
  slots[3] = challenges[chapter * 2].goal;
  slots[11] = 'hunt';
  slots[13] = challenges[chapter * 2 + 1].goal;
  const used = [new Set(slots.slice(0, 8)), new Set(slots.slice(8))];

  // Search both sets together. A legal early pairing may leave no distinct
  // opponent for an elite later. Only the order of candidates is random.
  function fill(at: number): boolean {
    if (at === slots.length) return true;
    const fixed = slots[at];
    const taken = used[Number(at >= 8)];
    for (const goal of fixed ? [fixed] : at < 8 ? first : second) {
      if (!fixed && taken.has(goal)) continue;
      if (at < 2 && start.includes(goal)) continue;
      if ((at === 8 || at === 9) && (slots[6] === goal || slots[7] === goal)) continue;
      if (at % 2 && !differentPair(at, goal)) continue;
      slots[at] = goal;
      if (!fixed) taken.add(goal);
      if (fill(at + 1)) return true;
      slots[at] = fixed;
      if (!fixed) taken.delete(goal);
    }
    return false;
  }
  function differentPair(at: number, right: Goal) {
    const left = slots[at - 1]!;
    if (approach(left) === approach(right)) return false;
    if (start.includes(left) && start.includes(right)) return false;
    for (let i = 0; i < at - 1; i += 2) {
      if ((slots[i] === left && slots[i + 1] === right) || (slots[i] === right && slots[i + 1] === left))
        return false;
    }
    return true;
  }
  if (!fill(0)) throw Error('Cannot schedule campaign objectives');
  const pairs = [start];
  for (let i = 0; i < 16; i += 2) pairs.push([slots[i]!, slots[i + 1]!]);
  return pairs;
}
