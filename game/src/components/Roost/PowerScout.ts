import { fallout } from './ArenaScout';
import { stormTargets, strikeZone } from './thunder';
import { keepsSteps, legal, mobility, partner, useCard } from './battle';
import { square } from './scouting';
import type { Battle, Fighter } from './types';

export interface Aim {
  text: string;
  sites?: number[];
  label?: string;
  cover?: boolean;
  danger?: number[];
}

type Line = { attacker: Fighter; target: Fighter };

// Visible lines only. Never ask a masked rival which moves it can make.
// Computing changes in reach rather than playing out the turn keeps a preview
// independent of the bot, the deck, on-power procs, and the weather.
function lines(b: Battle) {
  const visible = b.units.filter((p) => !p.hidden);
  const strikes: Line[] = [];
  for (const attacker of visible) {
    const reach = legal(b, attacker);
    for (const target of visible) {
      if (target.enemy !== attacker.enemy && reach.includes(target.at)) strikes.push({ attacker, target });
    }
  }
  return strikes.sort((a, z) => Number(z.target.id === b.leader) - Number(a.target.id === b.leader));
}

function masonry(b: Battle, at: number, before: Line[]): Aim {
  const terrain = { ...b.terrain };
  const remove = terrain[at] === 'wall';
  if (remove) delete terrain[at];
  else terrain[at] = 'wall';
  const after = lines({ ...b, terrain });
  const changed = (remove ? after : before).filter(
    (x) => !(remove ? before : after).some((y) => x.attacker === y.attacker && x.target === y.target),
  );
  const danger = changed.find((x) => x.attacker.enemy);
  const strike = changed.find((x) => !x.attacker.enemy);
  if (!danger && !strike) return { text: remove ? 'Remove wall' : 'Build wall' };
  const describe = ({ attacker: a, target: t }: Line) =>
    (a.enemy ? 'Rival ' : 'Your ') +
    a.kind +
    ' ' +
    square(b, a.at) +
    ' → ' +
    (t.id === b.leader ? 'leader' : square(b, t.at));
  return {
    text:
      (remove ? 'Opens ' : 'Blocks ') +
      [danger, strike]
        .filter((x): x is Line => !!x)
        .map(describe)
        .join(' · '),
    cover: !remove && !!danger,
    label: 'Affected attack line',
    sites: [...new Set(changed.flatMap((x) => [x.attacker.at, x.target.at]))],
  };
}

export function powerScout(b: Battle, targets: number[]): Record<number, Aim> {
  const result: Record<number, Aim> = {};
  const leader = b.units.find((p) => p.id === b.leader);
  const visibleLines = b.spec.hero === 6 ? lines(b) : [];
  for (const at of targets) {
    const p = b.units.find((u) => u.at === at);
    const danger = (i: number) => b.danger.includes(i);
    switch (b.spec.hero) {
      case 0:
        result[at] = { text: 'Extra action for any ally' };
        break;
      case 1:
        result[at] = {
          text: p?.hidden
            ? 'Charm or expose the boss and gain cover'
            : 'Control ' + p?.kind + ' through turn ' + (b.turn + 1),
        };
        break;
      case 2:
        result[at] = {
          text:
            'Revive ' +
            b.fallen[b.fallen.length - 1]?.kind +
            ' with a shield' +
            (danger(at) ? ' · In danger' : ''),
        };
        break;
      case 3: {
        const other = partner(b, at);
        const sites = [at, other];
        const pickups = sites.filter((i) => b.bread.includes(i)).length;
        result[at] = {
          sites,
          label: 'Rat arrival',
          text:
            'Pawns on ' +
            sites.map((i) => square(b, i)).join(' + ') +
            (pickups ? ' · ' + pickups + ' bread' : '') +
            (sites.some(danger) ? ' · In danger' : ''),
        };
        break;
      }
      case 4: {
        const sites = b.units
          .filter(
            (u) =>
              !u.enemy &&
              !u.shield &&
              Math.abs((u.at % b.w) - (at % b.w)) <= 1 &&
              Math.abs(Math.floor(u.at / b.w) - Math.floor(at / b.w)) <= 1,
          )
          .map((u) => u.at);
        result[at] = {
          text: sites.length
            ? 'Protect ' + sites.length + (sites.length === 1 ? ' bird' : ' birds')
            : 'Already shielded',
          sites,
          label: 'New shield',
        };
        break;
      }
      case 5: {
        if (!p || !leader) break;
        if (p.hidden) {
          result[at] = { text: 'Copy unknown movement · +3 crumbs' };
          break;
        }
        const movement = mobility(b, p);
        const before = legal(b, leader);
        const after = legal(b, { ...leader, movement });
        const gain = after.filter((i) => !before.includes(i));
        const lost = before.filter((i) => !after.includes(i));
        const bonus = b.used?.includes('pilferGuard')
          ? ''
          : p.shield
            ? ' · Steal shield'
            : p.kind === 'pawn'
              ? ' · Gain shield'
              : '';
        result[at] = {
          text:
            movement +
            (keepsSteps(b, leader) ? ' + king' : '') +
            ' · +' +
            gain.length +
            ' / −' +
            lost.length +
            ' moves' +
            bonus,
          sites: gain,
          label: 'New destination',
        };
        break;
      }
      case 6:
        result[at] = masonry(b, at, visibleLines);
        break;
      case 7:
        result[at] = {
          text: b.used?.includes('diceGuard')
            ? 'Drop ordinary bread'
            : 'First picked drop shields its finder',
        };
        break;
    }
  }
  return result;
}

// Only project the free card action. The player still has a move before
// hazards or a reply, and a shield, teleport or chain can change the result.
export function thunderScout(b: Battle): Record<number, Aim> {
  const result: Record<number, Aim> = {};
  for (const at of stormTargets(b)) {
    const sites = strikeZone(b, at);
    const next = useCard(b, 'blast', at);
    const loss = fallout(b, next);
    const first = loss?.decisive;
    const risk = first
      ? (loss.terminal ? 'Defeat · ' : 'Lose ') + first.target + ' ' + square(b, first.at)
      : undefined;
    const count = next.kills - b.kills;
    const total = sites.length + ' hit · ' + count + ' taken';
    const text = risk ?? (next.phase === 'won' ? 'Wins now · ' + total : total);
    result[at] = {
      text,
      sites,
      label: 'Lightning target',
      danger: loss?.fallen.map((d) => d.at),
    };
  }
  return result;
}
