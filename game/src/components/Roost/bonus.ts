import type { Battle, Goal } from './types';
import { cards } from './lore';

export type Challenge = {
  title: string;
  goal: Goal;
  task: string;
  crumbs: number;
  noItems?: true;
  losses?: number;
  captures?: number;
  chain?: number;
  spare?: number;
  king?: true;
};

// Each district offers two optional tables. A missed bonus never invalidates a win.
export const challenges: Challenge[] = [
  { title: 'Bare Talons', goal: 'hunt', task: 'Use no consumables.', crumbs: 24, noItems: true },
  { title: 'Clean Sweep', goal: 'heist', task: 'Finish with no squad members down.', crumbs: 32, losses: 0 },
  { title: 'Night Watch', goal: 'hold', task: 'Capture at least two enemies.', crumbs: 26, captures: 2 },
  { title: 'Express', goal: 'escort', task: 'Arrive with at least two turns left.', crumbs: 35, spare: 2 },
  { title: 'Bull Market', goal: 'frenzy', task: 'Get two captures in one turn.', crumbs: 28, chain: 2 },
  {
    title: 'Last Bid',
    goal: 'clear',
    task: 'Finish with at most one squad member down.',
    crumbs: 36,
    losses: 1,
  },
  { title: 'Silent Run', goal: 'heist', task: 'Use no consumables.', crumbs: 30, noItems: true },
  { title: 'Cold Blood', goal: 'survive', task: 'Keep the king alive.', crumbs: 40, king: true },
  { title: 'Bell Guard', goal: 'turf', task: 'Finish with no squad members down.', crumbs: 42, losses: 0 },
  {
    title: 'Requiem',
    goal: 'clear',
    task: 'Leave a turn spare. Use no consumables.',
    crumbs: 44,
    noItems: true,
    spare: 1,
  },
  { title: 'Red Dawn', goal: 'frenzy', task: 'Get three captures in one turn.', crumbs: 46, chain: 3 },
  {
    title: 'High Wire',
    goal: 'escort',
    task: 'No consumables. Finish with no squad members down.',
    crumbs: 52,
    noItems: true,
    losses: 0,
  },
];

export function bonusProgress(c: Challenge, b: Battle) {
  const count = b.casualties.length;
  const first = b.usedCards?.[0];
  const king = b.units.find((u) => u.id === b.leader && !u.enemy);
  const deadline = c.spare && b.limit - c.spare;

  // Keep adjustable conditions live. Resurrection removes a casualty and Overtime
  // changes the actual finish line. Record streaks survive the end of the turn.
  if (first && c.noItems) {
    const name = Object.prototype.hasOwnProperty.call(cards, first)
      ? cards[first as keyof typeof cards][0]
      : 'Consumable';
    return { state: 'spent', label: name + ' used', ok: false } as const;
  }
  if (c.chain)
    return {
      state: b.combo >= c.chain ? 'ready' : 'building',
      label:
        b.combo >= c.chain ? b.combo + ' in one turn' : 'Best ' + b.combo + '/' + c.chain + ' in one turn',
      ok: b.combo >= c.chain,
    } as const;
  if (c.captures)
    return {
      state: b.kills >= c.captures ? 'ready' : 'building',
      label: (b.kills >= c.captures ? b.kills : b.kills + '/' + c.captures) + ' captures',
      ok: b.kills >= c.captures,
    } as const;
  if (c.king)
    return {
      state: king ? 'keep' : 'risk',
      label: king ? 'King standing' : 'King down',
      ok: !!king,
    } as const;
  if (deadline !== undefined)
    return {
      state: b.turn > deadline ? 'risk' : 'keep',
      label:
        b.turn > deadline
          ? 'Past turn ' + deadline
          : 'Win by turn ' + deadline + (c.noItems ? ' · no items' : ''),
      ok: b.turn <= deadline,
    } as const;
  if (c.losses !== undefined)
    return {
      state: count > c.losses ? 'risk' : 'keep',
      label: c.losses
        ? count + ' down · one allowed'
        : (count ? count + ' down' : 'Squad intact') + (c.noItems ? ' · no items' : ''),
      ok: count <= c.losses,
    } as const;
  return { state: 'keep', label: 'No consumables', ok: true } as const;
}
