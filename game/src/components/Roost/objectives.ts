import { packed } from './getaway';
import type { Battle } from './types';
import { square, danger, defeatReason } from './scouting';
import { flagScore, kingRequired, territory, rushWon } from './victory';

export function mission(b: Battle) {
  const goal = b.spec.goal;
  const king = b.units.find((p) => p.id === b.leader);
  const mark = b.units.find((p) => p.id === b.mark);
  const remaining = Math.max(0, b.limit - b.turn + 1);
  const risk = king && kingRequired(b) ? danger(b, king.at) : '';
  const crown =
    king && kingRequired(b)
      ? 'King ' + square(b, king.at) + ' · ' + king.hp + ' HP' + (king.shield ? ' + shield' : '')
      : '';
  const flock = b.units.filter((u) => !u.enemy).length;
  const health = crown || (flock === 1 ? 'Last bird' : flock + ' birds left');
  const stakes = kingRequired(b)
    ? 'Your king must survive. You can move into danger, but losing the king costs the battle.'
    : 'Any one bird can keep you in the fight. Lose your last piece and the battle ends.';
  const clock = remaining === 1 ? 'Final reply' : remaining + ' replies left';
  const common = { health, risk, stakes, clock, remaining };
  switch (goal) {
    case 'turf': {
      const { ours, rivals } = flagScore(b);
      return {
        ...common,
        task:
          b.spec.flagRush && remaining > 1 ? 'Lead at the end or take all 3' : 'Lead after the final reply',
        status: 'Flags · ' + ours + ' to ' + rivals,
        caption:
          remaining <= 2
            ? ours > rivals
              ? 'Defend your lead'
              : ours === rivals
                ? 'A tie loses'
                : 'Take a rival flag'
            : b.spec.flagRush
              ? ours === 3
                ? 'Keep all 3 through the reply'
                : 'All 3 after a reply wins early'
              : 'Only the final score counts',
        lesson:
          (b.spec.flagRush
            ? 'Hold all 3 flags through a full rival reply to win early. Otherwise, play to the deadline. '
            : '') +
          'Occupy more flags than the rival at the end of turn ' +
          b.limit +
          '. A tie loses. Moving off a flag gives it up. Capturing on a rival flag can swing the score by two.',
        targets: territory(b),
      };
    }
    case 'hold':
      return {
        ...common,
        task: 'Hold for 3 replies in a row',
        status: b.held + ' / 3 held',
        caption: b.held ? 'Keep the perch occupied' : 'Hold 3 replies in a row',
        lesson:
          'Finish three consecutive rival replies with an ally on the marked perch. An empty or rival-held perch resets the streak. Extra actions let you change guards before the reply.',
        targets: territory(b),
      };
    case 'heist':
      if (b.collected >= 3 && packed(b)) {
        return {
          ...common,
          task: 'Open a gap on rank 1',
          status: '3 bread · Home full',
          caption: 'Move out, then back in',
          lesson:
            'Every landing spot is blocked. Move a bird off rank 1, then land any ally in the gap. Leave time for both moves. Clearing the rivals alone won’t get the bread home.',
        };
      }
      return {
        ...common,
        task: b.collected < 3 ? 'Take 3 bread, then get home' : 'Move onto rank 1',
        status: b.collected < 3 ? Math.min(3, b.collected) + ' / 3 bread' : 'Bread secured',
        caption: 'Any bird can return',
        lesson:
          'Collect three loaves across the flock. Then move an ally onto your home rank. A bird already home must move to count. Keep a landing spot free on rank 1.',
      };
    case 'escort':
      return {
        ...common,
        task: 'Bring your king to rank ' + b.h,
        status: b.progress,
        caption: 'Reach the far edge',
        lesson:
          'Only the king can finish the getaway. Clear a lane and use shields or bonus actions to move through danger.',
      };
    case 'survive':
      return {
        ...common,
        task: 'Survive the last wave',
        status: b.progress,
        caption: 'One survivor wins',
        lesson:
          'You can lose the king here. Keep any piece alive through the final enemy wave. Extra actions let you move without advancing the wave.',
      };
    case 'clear':
      return {
        ...common,
        task: 'Clear the board',
        status: b.progress,
        caption: 'Eliminate every rival',
        lesson:
          'Defeat all rivals before time runs out. Charmed rivals still count while they fight for you.',
      };
    case 'frenzy':
      return {
        ...common,
        task: b.objective,
        status: b.kills + ' taken',
        caption: 'Keep a survivor',
        lesson:
          'Meet the capture quota, then survive until the end of the last turn or clear the rivals. One surviving ally is enough.',
      };
    case 'boss':
    case 'hunt': {
      const hidden = mark?.hidden;
      const status = hidden
        ? 'Target concealed'
        : mark
          ? // The attacker can now stand on the square where the player's
            // king fell. Name the surviving target next to its hit points.
            (b.phase === 'lost' ? (goal === 'boss' ? 'Boss on ' : 'Rival on ') : '') +
            square(b, mark.at) +
            ' · ' +
            mark.hp +
            ' / ' +
            mark.maxHp +
            ' HP' +
            (mark.shield ? ' + shield' : '')
          : 'Target down';
      return {
        ...common,
        task: hidden
          ? 'Find the real boss'
          : b.spec.fugitive
            ? 'Corner the silver thief'
            : goal === 'boss'
              ? 'Defeat the district boss'
              : 'Take the marked captain',
        status,
        caption: mark?.shield ? 'Break the shield first' : 'Strike until HP runs out',
        lesson: hidden
          ? 'The Magician hides among the guards. Test a target to find the real boss.'
          : b.spec.fugitive
            ? 'Each hit makes the thief teleport. Follow the new target square after every hit.'
            : 'The marked rival is your only target. A shield blocks a hit. A strike that leaves the target standing keeps your attacker in place.',
      };
    }
  }
}

export function objectiveHint(b: Battle, at: number) {
  if (!b.targets.includes(at)) return '';
  switch (b.spec.goal) {
    case 'turf':
      return (
        'Flag ' +
        square(b, at) +
        (b.spec.flagRush ? ' · all 3 after a reply wins early' : ' · score after the final reply')
      );
    case 'hold':
      return 'Perch · hold for 3 replies in a row';
    case 'heist':
      if (b.collected < 3) return 'Home rank · collect 3 bread first';
      if (b.holes.includes(at) || b.terrain[at] === 'wall') return 'Home rank · blocked';
      if (b.units.some((p) => p.at === at && !p.enemy))
        return packed(b) ? 'Home full · move out, then back in' : 'Home rank · move onto another home square';
      return 'Home rank · land here to escape';
    case 'escort':
      return 'Bring your king here to escape';
    default:
      return '';
  }
}

// The table remains visible for the last hit and sometimes a rewind offer.
// No instruction to keep playing or hazard forecast should outlive the fight.
export function finishLine(b: Battle) {
  if (b.phase === 'lost') {
    if (b.spec.goal === 'turf' && b.turn > b.limit && b.units.some((u) => u.id === b.leader)) {
      const { ours, rivals } = flagScore(b);
      return ours === rivals ? 'Tied flags · the rival holds the turf' : 'Rival held more flags';
    }
    return defeatReason(b).split('.')[0];
  }
  if (b.phase !== 'won') return;
  switch (b.spec.goal) {
    case 'turf':
      return rushWon(b) ? 'Flag rush · won on reply ' + (b.turn - 1) : 'Led after the final reply';
    case 'hold':
      return 'Perch held through 3 replies';
    case 'heist':
      return 'Bread brought home';
    case 'escort':
      return 'King reached rank ' + b.h;
    case 'survive':
      return 'Last wave survived';
    case 'clear':
      return 'Every rival cleared';
    case 'frenzy':
      return 'Quota reached · ' + b.kills + ' taken';
    case 'hunt':
      return b.spec.fugitive ? 'Silver thief caught' : 'Marked rival taken';
    case 'boss':
      return 'District boss defeated';
  }
}
