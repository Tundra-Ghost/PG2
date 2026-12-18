import { act, applyDraft, enemyTurn, moves, startBattle, tickTimeout, useCard, usePower } from './battle';
import { goals } from './lore';
import { lossSummary, square } from './scouting';
import type { Battle, Fighter, Goal } from './types';
import { flagScore } from './victory';

export type Action = [from: number, to: number] | 'pair' | 'aegis' | 'wingbeat' | 'pass';
type Step = { action: Action; prompt: string };
const step = (action: Action, prompt: string): Step => ({ action, prompt });

interface Lesson {
  key: string;
  goal?: Goal;
  title: string;
  caption: string;
  steps: Step[];
  takeaway: string;
}

const basics: Lesson[] = [
  {
    key: 'rescue',
    title: 'Rescue',
    caption: 'Read the target',
    steps: [
      step(
        [22, 7],
        'Your rook is selected. Tap the marked pawn on c4 to win, even with the knight still standing.',
      ),
    ],
    takeaway: 'The crosshair marks the captain. Taking it ends this fight immediately.',
  },
  {
    key: 'hazard',
    title: 'Hazard',
    caption: 'Dodge a street sweep',
    steps: [
      step(
        [22, 21],
        'The broom hits c1 before the rival moves. Slide the rook to b1, or pass to see what happens.',
      ),
    ],
    takeaway: 'The broom swept the empty square. Red tiles show where the next hazard will land.',
  },
  {
    key: 'shield',
    title: 'Shield',
    caption: 'Spend a supply',
    steps: [
      step('aegis', 'You need to hold c1. Play Aegis to shield the flock before the broom sweeps.'),
      step('pass', 'The blue diamonds are shields. Pass to let the broom hit the rook.'),
    ],
    takeaway:
      'The rook spent its shield to absorb one hit. Your king still has one. Supply cards are single-use.',
  },
  {
    key: 'power',
    title: 'Power',
    caption: 'Play twice in a row',
    steps: [
      step('wingbeat', 'Tap Wingbeat. Pip’s power buys another move before the rival can reply.'),
      step([22, 24], 'Move the rook across to e1 to line up the knight.'),
      step([24, 4], 'Still your turn. Capture the knight on e5 before it can escape.'),
    ],
    takeaway: 'Both moves fit into one turn. Extra moves are capped at two per turn.',
  },
  {
    key: 'chaos',
    title: 'Chaos',
    caption: 'See the blast radius',
    steps: [step([22, 7], 'At 50% chaos, pawns become explosive. Take c4 and watch your bishop on d4.')],
    takeaway:
      'The captured pawn exploded and hit its neighbours. Leave a gap around a banded pawn before striking.',
  },
  {
    key: 'build',
    title: 'Build',
    caption: 'Link two modifiers',
    steps: [
      step('pair', 'Clock Tower is already in your hand. Pair Bodyguard with Air Raid Shelter for a combo.'),
    ],
    takeaway:
      'Bodyguard added 1 HP. The pair unlocked Citadel and gave the king a shield. Look for matching links in the draft.',
  },
  {
    key: 'supplies',
    title: 'Supplies',
    caption: 'Bring in crumbs',
    steps: [step([22, 12], 'Move the rook to c3 to pick up the loaf. Watch the crumbs counter.')],
    takeaway: 'Every loaf earns two crumbs here. In Bread Heist, any bird can bring the flock’s haul home.',
  },
  {
    key: 'mutation',
    title: 'Mutation',
    caption: 'Fire from a distance',
    steps: [step([22, 7], 'Aim your Sniper rook at c4. Watch where it ends up after firing.')],
    takeaway:
      'The rook stayed on c1. Sniper unlocks at 6 XP. At 14 XP, Reload cuts the cooldown from three to two.',
  },
];

const missions: Record<Goal, Pick<Lesson, 'caption' | 'steps' | 'takeaway'>> = {
  heist: {
    caption: 'Open a landing spot',
    steps: [
      step(
        [22, 12],
        'Three loaves secured, but every home square is full. Send the rook to c3 to open a gap.',
      ),
      step([12, 22], 'Now land the rook on c1. Any bird can bring the bread home.'),
    ],
    takeaway:
      'You must move onto rank 1 after collecting three loaves. Leave a landing spot free for the return.',
  },
  hunt: {
    caption: 'Break a shield',
    steps: [
      step(
        'wingbeat',
        'The marked captain has a shield. Use Wingbeat to line up two hits before it escapes.',
      ),
      step([18, 7], 'Strike c4 with your knight. Its first hit will break the shield.'),
      step([18, 7], 'The knight stayed on d2. Hit c4 again to finish the captain.'),
    ],
    takeaway:
      'When a rival survives your strike, your attacker holds its position. Watch the shield and HP on your target.',
  },
  hold: {
    caption: 'Keep the streak',
    steps: [
      step([22, 12], 'Hold the perch for three rival replies in a row. Move your shielded rook onto c3.'),
      step('pass', 'One reply held. The shield can absorb the red tile’s hit. Pass to stay on the perch.'),
      step('pass', 'Two replies held. Pass again. A vacant perch after a reply resets your streak.'),
    ],
    takeaway: 'The perch stayed occupied for three replies. You can also switch guards with a bonus move.',
  },
  survive: {
    caption: 'Outlast the wave',
    steps: [
      step(
        [22, 21],
        'Your king is gone. Keep the last rook alive through the final wave by moving off red to b1.',
      ),
    ],
    takeaway: 'In Stampede, even one surviving bird wins. The turn counter counts waves, so fewer is better.',
  },
  escort: {
    caption: 'Get the king across',
    steps: [
      step([7, 2], 'Your king is boxed in. Use the first of three actions to push your pawn from c4 to c5.'),
      step([12, 7], 'The pawn made a lane. Move your king from c3 into the gap on c4.'),
      step([7, 1], 'Only the king can finish. Step diagonally onto b5 or d5 to escape.'),
    ],
    takeaway: 'Your king must reach the opposite edge alive. Use another bird to clear its path.',
  },
  frenzy: {
    caption: 'Beat the quota',
    steps: [
      step('wingbeat', 'Two captures needed, one turn left. Use Wingbeat for an extra move.'),
      step([22, 7], 'Take the pawn on c4 with the rook to set up the second capture.'),
      step([7, 9], 'One down. Take e4 to reach the quota and clear the board.'),
    ],
    takeaway:
      'After meeting the quota, survive until time runs out or remove all rivals. Keep at least one bird alive.',
  },
  turf: {
    caption: 'Swing the score',
    steps: [
      step(
        [7, 22],
        'One flag each. A tie loses. Take the rival flag at c1 with the rook before the last reply.',
      ),
    ],
    takeaway:
      'A capture on a flag swings the score by two. In a new campaign fight, hold all three through a reply to win early.',
  },
  clear: {
    caption: 'Finish every rival',
    steps: [
      step([22, 7], 'Clear both pawns. Start with the front one on c4.'),
      step([7, 2], 'The pawn on c5 cannot advance into the rook. Take it before the red tile strikes.'),
    ],
    takeaway:
      'Capturing the last rival ends the fight before the next hazard. Charmed rivals still count until defeated.',
  },
  boss: {
    caption: 'Cover the sidestep',
    steps: [
      step('wingbeat', 'This boss can dodge when it enters phase II. Use Wingbeat to set up a follow-up.'),
      step([22, 7], 'Hit the boss on c4 with your rook. Watch where it sidesteps.'),
      step([19, 1], 'The boss stepped out of the rook’s line. Use the bishop on e2 to strike b5.'),
    ],
    takeaway:
      'The boss kept the damage and you kept your bonus move. Cover likely escape squares with a second bird.',
  },
};

export const lessons: Lesson[] = [
  ...basics,
  ...Object.entries(missions).map(([key, lesson]) => {
    const goal = key as Goal;
    return { ...lesson, key, goal, title: goals[goal][0] };
  }),
];

// Small isolated positions retain the game's clocks, move rules and
// deterministic rival responses. A practice session never sees the archive.
export function practice(id: number): Battle {
  const { key, goal } = lessons[id];
  const fighter = (id: string, kind: Fighter['kind'], at: number, enemy = false): Fighter => ({
    id,
    kind,
    at,
    enemy,
    hp: kind === 'king' ? 3 : 1,
    maxHp: kind === 'king' ? 3 : 1,
    xp: 0,
  });
  const king = fighter('captain', 'king', 20);
  const rook = fighter('rook', 'rook', 22);
  const pawn = fighter('target', 'pawn', 7, true);
  const guard = fighter('guard', 'knight', 4, true);
  const sweep = key === 'hazard' || key === 'shield' || goal === 'survive';
  const kind = goal ?? (key === 'rescue' || key === 'mutation' ? 'hunt' : 'clear');
  const base = startBattle({
    goal: kind,
    seed: 123,
    level: 1,
    district: 0,
    difficulty: 0,
    elite: false,
    hero: 0,
    units: [king, rook],
    relics: [],
    bossVersion: 2,
  });
  const b: Battle = {
    ...base,
    w: 5,
    h: 5,
    units: [king, rook, pawn, guard],
    leader: king.id,
    terrain: {},
    holes: [],
    bread: [],
    targets: [],
    mark: undefined,
    log: [],
    fx: [],
    danger: sweep ? [22] : [],
    warning: sweep ? 'Broom sweep · 1 damage on red' : '',
    hazard: sweep ? 'sweep' : undefined,
  };
  if (kind === 'hunt' || kind === 'boss') {
    b.mark = pawn.id;
    b.targets = [pawn.at];
  }
  // Start after the previous reply to keep the next park raid out of
  // the frame while we explain a different effect.
  if (['hazard', 'shield', 'power', 'supplies', 'heist'].includes(key)) b.turn = 2;
  switch (key) {
    case 'hazard':
    case 'shield':
      b.units = [king, rook, guard];
      break;
    case 'chaos':
      b.meter = 50;
      b.charged = true;
      b.units = [king, rook, pawn, fighter('friend', 'bishop', 8)];
      break;
    case 'supplies':
      b.bread = [12];
      break;
    case 'mutation':
      Object.assign(rook, { evo: 'sniper', mutation: 'reload', xp: 14 });
      break;
    case 'heist':
      b.limit = 3;
      b.targets = [20, 21, 22, 23, 24];
      b.units = [king, rook, ...[21, 23, 24].map((at) => fighter('porter' + at, 'pawn', at))];
      b.collected = 3;
      break;
    case 'hunt':
      b.limit = 1;
      pawn.shield = 1;
      b.units = [king, fighter('hunter', 'knight', 18), pawn, guard];
      break;
    case 'hold':
      b.limit = 3;
      b.units = [king, rook];
      rook.shield = 1;
      b.targets = [12];
      break;
    case 'survive':
      b.limit = 1;
      b.units = [rook];
      break;
    case 'escort':
      b.limit = 1;
      b.bonus = 2;
      king.at = 12;
      b.holes = [6, 8, 11, 13, 16, 17, 18];
      b.targets = [0, 1, 2, 3, 4];
      b.units = [king, fighter('scout', 'pawn', 7), fighter('sentry', 'pawn', 14, true)];
      break;
    case 'frenzy':
      b.limit = 1;
      b.units = [rook, pawn, fighter('last', 'pawn', 9, true)];
      break;
    case 'turf':
      b.limit = 1;
      rook.at = 7;
      pawn.at = 22;
      b.targets = [20, 22, 13];
      b.units = [king, rook, pawn];
      break;
    case 'clear':
      b.limit = 2;
      b.units = [king, rook, pawn, fighter('last', 'pawn', 2, true)];
      break;
    case 'boss':
      b.limit = 1;
      b.units = [
        king,
        rook,
        fighter('cover', 'bishop', 19),
        { ...pawn, kind: 'king', boss: true, hp: 2, maxHp: 3 },
      ];
      break;
  }
  return b;
}

export function perform(b: Battle, action: Action): Battle {
  switch (action) {
    case 'aegis':
      return useCard(b, 'heal');
    case 'pass':
      return tickTimeout(b);
    case 'pair':
      // The normal draft precedes the first rendered position. Here the
      // arena is already mounted, so let it play the opening seals once.
      return { ...applyDraft(b, ['escort', 'bunker', 'overtime']), seq: b.seq + 1 };
    case 'wingbeat':
      return usePower(b, b.units.find((u) => !u.enemy)!.at);
    default:
      return act(b, ...action);
  }
}

export function feedback(id: number, b: Battle) {
  const { key } = lessons[id];
  const leader = b.units.find((u) => u.id === b.leader);
  switch (key) {
    case 'escort':
      return b.phase === 'won' ? 'King escaped' : b.bonus ? 1 + b.bonus + ' actions' : 'Last action';
    case 'heist':
      return b.collected + ' / 3 loaves';
    case 'hold':
      return b.held + ' / 3 held';
    case 'turf': {
      const { ours, rivals } = flagScore(b);
      return 'Flags · ' + ours + ' to ' + rivals;
    }
    case 'frenzy':
      return b.kills + ' / 2 taken';
    case 'survive':
      return b.units.filter((u) => !u.enemy).length + ' surviving';
    case 'clear':
      return 'Rivals left · ' + b.units.filter((u) => u.enemy).length;
    case 'hazard':
      return b.units.some((u) => u.id === 'rook') ? 'Rook · 1 HP' : 'Rook down';
    case 'chaos':
      return b.meter + '% chaos';
    case 'supplies':
      return b.earned + ' crumbs';
    case 'shield':
      return 'Shields · ' + b.units.filter((u) => u.shield).length;
    case 'power':
      return b.bonus ? 'Bonus ready' : b.volley ? 'Bonus move' : 'Wingbeat ×' + b.power;
    case 'mutation': {
      const wait = b.units.find((u) => u.id === 'rook')?.cooldown;
      return wait ? 'Reload · ' + wait + ' turns' : 'Sniper ready';
    }
    case 'boss':
    case 'hunt':
    case 'rescue': {
      const target = b.units.find((u) => u.id === b.mark);
      return target ? 'Target · ' + target.hp + ' HP' + (target.shield ? ' + shield' : '') : 'Target down';
    }
    default:
      return 'King · ' + (leader?.hp ?? 0) + ' HP' + (leader?.shield ? ' + shield' : '');
  }
}

// The heist accepts any opening that still leaves a legal return. Prefer
// the bird that just stepped out, then consider sliding a neighbour across.
function returnHome(b: Battle) {
  const mobile = b.units.filter((u) => !u.enemy).sort((a, c) => a.at - c.at);
  for (const u of mobile) {
    for (const to of moves(b, u.at)) {
      if (!b.targets.includes(to) || act(b, u.at, to).phase !== 'won') continue;
      return step(
        [u.at, to],
        'Now land the ' + u.kind + ' on ' + square(b, to) + '. Any bird can bring the bread home.',
      );
    }
  }
}

export function guide(id: number, index: number, b: Battle) {
  const planned = lessons[id].steps[index];
  return lessons[id].goal === 'heist' && index === 1 ? (returnHome(b) ?? planned) : planned;
}

export function attempt(id: number, index: number, b: Battle, action: Action) {
  const lesson = lessons[id];
  const { action: planned } = guide(id, index, b);
  const played = perform(b, action);
  if (played === b) return;
  const after = played.phase === 'enemy' ? enemyTurn(played) : played;
  const followed =
    typeof planned === 'string'
      ? action === planned
      : typeof action !== 'string' && planned[0] === action[0] && planned[1] === action[1];
  // Leaving a shielded rook in place or holding a perch by moving
  // another bird demonstrates the same skill as passing the turn.
  const defended =
    lesson.key === 'shield' &&
    index === 1 &&
    after.units.some((u) => u.id === 'rook' && u.at === 22 && !u.shield);
  const success = lesson.goal
    ? after.phase === 'won'
    : lesson.key === 'hazard'
      ? after.units.some((u) => u.id === 'rook' && u.at !== 22)
      : defended || (followed && index + 1 === lesson.steps.length);
  const advances =
    followed ||
    (lesson.goal === 'heist' && index === 0 && returnHome(after)) ||
    (lesson.goal === 'hold' && after.held === b.held + 1);
  const missed = !success && (!advances || after.phase === 'lost' || index + 1 === lesson.steps.length);
  return { played, after, success, missed };
}

export function explainMiss(id: number, b: Battle) {
  const { key } = lessons[id];
  const cause = lossSummary(b);
  if (cause) return cause + '. Try again from before the hit.';
  if (b.phase === 'lost') {
    if (key === 'turf') {
      const { ours, rivals } = flagScore(b);
      if (ours === rivals) return 'The final reply left the score tied. You need a lead to win.';
    }
    if (key === 'hold') return 'An empty perch breaks the streak. Keep a bird there through three replies.';
    if (key === 'heist') return 'The bread is safe but time ran out. Finish by moving onto rank 1.';
    if (key === 'escort') return 'Time ran out. Only your king can finish on the far edge.';
    if (key === 'frenzy') return 'The last turn ended below quota. Spend Wingbeat before moving.';
    if (key === 'boss' || key === 'hunt')
      return 'The marked rival survived. Try using Wingbeat before the first strike.';
  }
  if (b.phase === 'won')
    return 'That wins the fight. Try the suggested line to see this technique in action.';
  switch (key) {
    case 'rescue':
      return 'The marked pawn got a reply. Take it right away with the rook.';
    case 'shield':
      return 'That avoids the sweep. Leave the shielded rook on c1 to see Aegis absorb the hit.';
    case 'power':
      return 'Line the rook up with the knight, then spend the bonus move on the capture.';
    case 'chaos':
      return 'The banded pawn needs to fall for the blast to go off. Strike it directly.';
    case 'supplies':
      return 'The bird needs to land on the loaf. Flying over it leaves the bread behind.';
    case 'mutation':
      return 'An empty square makes the Sniper walk. Fire by aiming straight at a rival.';
    case 'escort':
      return 'The pawn leads the way, but only the king can escape. Save two actions for the king.';
    case 'heist':
      return 'No bird can land in that gap in one move. Try a square you can get back to.';
    case 'hold':
      return 'The perch was empty after the reply. Keep a bird on c3 to build a streak.';
  }
  return 'That move is legal. Step back to follow the example.';
}
