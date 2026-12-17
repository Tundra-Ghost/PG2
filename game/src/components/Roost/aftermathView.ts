import { canUpgrade, courierPrice, district, relicShelf, type Deal, type Run } from './campaign';
import { cards, cursed, evolutions, mutations, relics, traits } from './lore';
import type { Unit } from './types';

export function unitName(u: Unit, squad: Unit[]) {
  const same = squad.filter((p) => p.kind === u.kind);
  const label = u.kind[0].toUpperCase() + u.kind.slice(1);
  const title = traits[u.mutation ?? u.evo ?? '']?.[0];
  return [label + (same.length > 1 ? ' ' + (same.findIndex((p) => p.id === u.id) + 1) : ''), title]
    .filter(Boolean)
    .join(' · ');
}

export function growth(u: Unit) {
  if (u.mutation || (u.evo ? !mutations[u.evo]?.length : !evolutions[u.kind])) return null;
  const goal = u.evo ? 14 : 6;
  const stage = u.evo ? 'Mutation' : 'Evolution';
  return { goal, stage, remaining: Math.max(0, goal - u.xp) };
}

export function battleGains(r: Run) {
  // Only the persistent squad receives XP. Summons may also appear in the battle log.
  return r.squad.map((unit) => {
    const earned = r.phase === 'loot' ? (r.battle?.xp[unit.id] ?? 0) : 0;
    return { unit, earned, prior: unit.xp - earned };
  });
}

export interface Preview {
  type: string;
  action: string;
  details: string[];
  warning?: string;
}

export function reviewOffer(r: Run, deal: Deal): Preview {
  // Do not resolve or leak the outcome of a seeded coin toss in the review.
  if (deal.id.startsWith('bet')) {
    return {
      type: 'Even odds',
      action: 'Place wager',
      warning: 'The stake is lost if the toss goes against you.',
      details: [
        'Wallet after a win · ' + (r.crumbs + deal.cost),
        'Wallet after a loss · ' + (r.crumbs - deal.cost),
      ],
    };
  }
  // Apply the exact same pure offer as the shop, without advancing the run or recording a purchase.
  const result = deal.apply({ ...r, crumbs: r.crumbs - deal.cost });
  const lost = r.squad.find((p) => !result.squad.some((q) => q.id === p.id));
  const joined = result.squad.find((p) => !r.squad.some((q) => q.id === p.id));
  const relic = result.relics.find((id) => !r.relics.includes(id));
  const curse = relic && cursed.includes(relic);
  const training = result.squad.filter((u) => r.squad.some((p) => p.id === u.id && p.xp < u.xp));
  const letter = deal.id === 'share' || deal.id === 'keep';
  const card = result.hand.length > r.hand.length;
  const type =
    deal.id === 'swap'
      ? result.hand.length < r.hand.length
        ? 'Card sale'
        : 'Card exchange'
      : deal.id === 'trade'
        ? 'Sacrifice'
        : lost
          ? 'Retirement'
          : curse
            ? 'Cursed relic'
            : letter
              ? r.winter
                ? deal.id === 'share'
                  ? 'Alliance'
                  : 'Feud'
                : 'Letter'
              : relic
                ? 'Relic'
                : joined
                  ? 'Recruit'
                  : card
                    ? 'One use'
                    : training.length
                      ? 'Training'
                      : result.crumbs > r.crumbs
                        ? 'Savings'
                        : 'Recovery';
  const details: string[] = [];
  const change = (label: string, before: number, after: number, max = '') => {
    if (before !== after) details.push(label + ' · ' + before + ' → ' + after + max);
  };
  if (lost) details.push(unitName(lost, r.squad) + ' · ' + lost.xp + ' XP lost');
  if (joined)
    details.push(
      unitName(joined, result.squad) +
        ' · ' +
        joined.xp +
        ' XP' +
        (canUpgrade(joined) ? ' · Upgrade ready' : ''),
    );
  if (relic) {
    details.push('Relic · ' + relics[relic][0]);
    const shelf = relicShelf(r);
    if (shelf && !curse)
      details.push(
        shelf.bought
          ? 'Last paid relic at this shop'
          : 'One restock · ' + shelf.second + ' crumbs if stock remains',
      );
  }
  change('Flock', r.squad.length, result.squad.length, ' / 10');
  change('Hand', r.hand.length, result.hand.length, ' / 5');
  if (deal.id === 'swap') {
    for (const key of Object.keys(cards) as (keyof typeof cards)[]) {
      change(
        cards[key][0],
        r.hand.filter((c) => c === key).length,
        result.hand.filter((c) => c === key).length,
      );
    }
    if (result.hand.length === 5) details.push('Hand stays full · 5 / 5');
  }
  change('Lives', r.life, result.life, ' / 6');
  change('Resting', r.injured.length, result.injured.length);
  change('Crumbs', r.crumbs, result.crumbs);
  if (
    deal.cost &&
    result.crumbs >= 0 &&
    r.winter?.marketVersion === 2 &&
    r.phase === 'shop' &&
    !r.winter.chargedDistricts?.includes(district(r))
  ) {
    const after = result.crumbs - courierPrice(r);
    details.push(
      'Bell courier · ' +
        courierPrice(r) +
        ' at the boss · ' +
        (after < 0 ? 'earn ' + -after + ' more' : 'covered'),
    );
  }
  if (deal.id === 'rest' && !r.injured.length) details.push('No birds need rest.');
  if (training.length === 1) {
    const u = training[0],
      before = r.squad.find((p) => p.id === u.id)!;
    change(unitName(u, r.squad) + ' XP', before.xp, u.xp);
    const progress = growth(u);
    if (progress)
      details.push(
        progress.stage + (progress.remaining ? ' · ' + progress.remaining + ' XP to go' : ' ready'),
      );
  } else if (training.length) {
    const ready = training.filter(
      (u) => canUpgrade(u) && !canUpgrade(r.squad.find((p) => p.id === u.id)!),
    ).length;
    details.push(training.length + ' birds trained' + (ready ? ' · ' + ready + ' new upgrades' : ''));
  }
  if (r.winter && result.winter) {
    change('Alliances', r.winter.allies.length, result.winter.allies.length);
    if (letter)
      details.push(
        result.winter.allies.length >= 2
          ? 'Winter Pact available with these allies'
          : 'Winter Pact needs two allies',
      );
    if (deal.id === 'trade')
      details.push(
        result.blessings >= 2 ? 'Empty Sky available at the summit' : 'One more sacrifice for Empty Sky',
      );
  }
  const warning = lost
    ? 'This bird leaves your flock permanently, including all upgrades.'
    : curse
      ? r.winter
        ? 'This curse stays with your flock until cleansed.'
        : 'This curse stays with your flock for the run.'
      : letter
        ? 'Your reply closes the other offer.'
        : undefined;
  const action = lost
    ? deal.id === 'trade'
      ? 'Sacrifice'
      : 'Retire piece'
    : deal.id === 'swap' && !deal.cost
      ? result.hand.length < r.hand.length
        ? 'Sell one card'
        : 'Swap cards'
      : r.phase === 'loot'
        ? 'Claim reward'
        : letter
          ? 'Send reply'
          : deal.cost
            ? 'Pay ' + deal.cost + ' crumbs'
            : 'Claim';
  return { type, action, details, warning };
}
