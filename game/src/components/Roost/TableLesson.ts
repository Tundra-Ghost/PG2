import { beforeRivals, disaster, legal, moves } from './battle';
import { clockNotice, label, square } from './scouting';
import type { Battle, Fighter } from './types';

export type Topic = 'phase' | 'powder' | 'both';
type Moment = {
  focus: number;
  detail: string;
  tip: string;
  site?: 'grate' | 'grave';
  blast?: boolean;
  example?: boolean;
  step?: number;
  follow?: number;
  ending?: boolean;
  neutral?: boolean;
};

export interface Lesson extends Moment {
  title: string;
  rule: string;
  turn: string;
}

// A change of phase does not redraw the committed forecast. Describe the
// rule for future forecasts separately from what the marks mean right now.
const changes = [
  [
    'A sweep every round',
    'The broom now marks a whole rank each round unless Mayhem takes over. Red deals 1 damage.',
  ],
  ['Knights from below', 'Before the rival moves, one open grate can release a knight instead of a pawn.'],
  [
    'Watch for forks',
    'The Grandmaster gains knight jumps. Each new toll takes 2 crumbs per ally on red and pays 2 per rival.',
  ],
  [
    'A faster shuffle',
    'With a decoy left, the Magician swaps places and masks all rivals before every reply.',
  ],
  [
    'The bell tolls faster',
    'Before each reply, one fallen guard can return through an empty grave with 1 HP.',
  ],
  [
    'The Crown takes flight',
    'The Crown now moves like a queen. Hits it survives still drain power and can shatter two empty tiles.',
  ],
  ['Roots spread faster', 'Roots can add up to four tiles instead of two. Each red tile deals 1 damage.'],
  ['The tide doubles', 'Each new flood covers two ranks instead of one. Water deals 1 damage on both.'],
  [
    'Knights in the nests',
    'New warnings can wake up to two knights. Finish your turn on a red nest to seal it and earn 2 crumbs.',
  ],
  [
    'Two hands mark time',
    'The clock can now mark two positions at once. Red deals 1 damage first. Blue waits its turn.',
  ],
] as const;

const near = (b: Battle, a: number, c: number) =>
  Math.max(Math.abs((a % b.w) - (c % b.w)), Math.abs(Math.floor(a / b.w) - Math.floor(c / b.w)));

function turn(b: Battle, moment: Moment) {
  if (moment.ending) return 'Before the reply';
  if (b.phase === 'enemy')
    return b.warning.startsWith('Double reply') ? 'Double reply next' : 'Rival replies next';
  const count = 1 + Math.min(b.bonus, 2 - b.volley);
  return count > 1
    ? 'Your turn · ' + count + ' moves'
    : moment.step !== undefined
      ? 'Your turn · 1 move'
      : 'Your move';
}

function powder(b: Battle): Moment {
  const allies = b.units.filter((p) => !p.enemy);
  const visible = b.units.filter((p) => !p.hidden && p.kind === 'pawn');
  const ordinary = visible.filter((p) => p.mutation !== 'fireproof');
  const candidates = ordinary.flatMap((pawn) =>
    allies.filter((u) => near(b, u.at, pawn.at) === 1).map((u) => ({ pawn, u })),
  );
  const cluster = candidates.find(({ u }) => u.id === b.leader) ?? candidates[0];
  const pawn = cluster?.pawn ?? ordinary[0] ?? visible[0];
  const u = cluster?.u;
  if (!pawn)
    return {
      example: true,
      focus: 4,
      blast: true,
      detail: 'Pawn b2 can hit king a3',
      tip: 'Keep a square of space between pawns and allies. A shield stops one hit.',
    };
  const at = square(b, pawn.at);
  if (pawn.mutation === 'fireproof')
    return {
      focus: pawn.at,
      blast: true,
      detail: 'Cold fire · ' + at + ' spares allies',
      tip: 'Only rivals take damage here. Give ordinary pawns a square of space.',
    };
  let tip = 'Attack from two or more squares away. The blast goes off before your piece advances.';
  if (pawn.mutation === 'shrapnel')
    tip = 'Black powder reaches rivals two squares away. Keep allies out of the inner ring.';
  else if (u?.shield) tip = 'A shield absorbs one hit. Separate pawns to stop a chain reaction.';
  else if (b.spec.relics.includes('pin') && !b.used?.includes('pin'))
    tip = 'Your Safety pin can block one blast hit. Separate pawns to avoid a chain.';
  else if (b.rules?.includes('apron') && (b.used ?? []).filter((id) => id === 'apron').length < 2)
    tip = 'Your Blast apron can still block a hit. Spread out to save it.';
  else if (u)
    tip =
      b.phase === 'player'
        ? 'Preview a move to separate them. A shield absorbs one hit.'
        : 'Separate them on your turn to stop a chain reaction. A shield absorbs one hit.';
  return {
    focus: pawn.at,
    blast: true,
    detail: u ? label(b, u) + ' beside pawn ' + at : 'Blast radius · pawn ' + at,
    tip,
  };
}

function visibleBoss(b: Battle) {
  return b.units.find((u) => !u.hidden && u.enemy && u.boss);
}

function followUp(b: Battle): Moment | undefined {
  const boss = visibleBoss(b);
  if (!boss) return;
  const dodge = b.fx.find((f) => f.cue === 'sidestepBoss' && f.at === boss.at);
  if (dodge?.from === undefined) return;
  const next = b.units.find((u) => !u.enemy && moves(b, u.at).includes(boss.at));
  const king = b.units.find((u) => u.id === b.leader);
  const warned = king && damageMark(b) && b.danger.includes(king.at);
  return {
    focus: boss.at,
    step: dodge.from,
    follow: next?.at,
    detail: 'Sidestep · ' + square(b, dodge.from) + ' → ' + square(b, boss.at),
    tip:
      'The hit landed. ' +
      (next
        ? 'Preview ' + label(b, next) + ' → ' + square(b, boss.at) + '.'
        : 'Cover the new square with another piece.') +
      (warned ? ' King ' + square(b, king.at) + ' is on red.' : ''),
  };
}

function damageMark(b: Battle) {
  return (
    !!b.hazard && ['roots', 'sweep', 'train', 'flood', 'rewind', 'squirrel', 'arc', 'hex'].includes(b.hazard)
  );
}
function warning(b: Battle): Moment | undefined {
  if (b.storm) {
    const index = disaster.indexOf(b.storm);
    const special = [
      'Watch for new pawns on both sides.',
      b.spec.material ? 'Red track deals 1 damage. Move your pawns first.' : 'Keep off the train’s marked rank.',
      'Pieces rise a rank if there’s room.',
      'Pawns gain queen moves for two turns.',
      'Avoid the cracks. Empty tiles can break away.',
      'The mark threatens a piece, but spares the leader and boss.',
      'Separate pawns from their neighbours.',
    ];
    return {
      focus: b.danger[0] ?? b.units.find((p) => p.id === b.leader)?.at ?? 0,
      detail: 'Mayhem · ' + b.storm.split(' · ')[0],
      tip:
        b.phase === 'enemy'
          ? 'Mayhem resolves before the reply. Check the new marks on your turn.'
          : (special[index] ?? 'Check the Mayhem warning before moving.'),
    };
  }
  const d = b.spec.district;
  if (b.hazard === 'abandoned' && b.danger.length) {
    const site = b.danger.find((at) => !b.units.some((u) => u.at === at));
    const focus = site ?? b.danger[0];
    const kind = b.awakening ?? 'pawn';
    return {
      focus,
      detail: site === undefined ? 'No open nests' : 'Open nest · ' + square(b, site) + ' · ' + kind,
      tip:
        site === undefined
          ? 'Keep the nests covered until the reply.'
          : b.phase === 'player'
            ? 'Land on the nest before the reply. New guards wait one round to move.'
            : 'The empty nest wakes first. The new ' + kind + ' waits a round before moving.',
    };
  }
  if (d === 9 && b.hazard !== 'rewind' && b.delayed?.length) {
    const focus = b.delayed[0];
    return {
      focus,
      detail: 'Blue · ' + b.delayed.map((i) => square(b, i)).join(', '),
      tip: 'Nothing red is due yet. When blue turns red, move off the marked tile.',
    };
  }
  // Never treat a stale danger array, a tax, a future clock mark or wind
  // as a locked hit. An ordinary turn can still carry the previous pattern.
  if (!damageMark(b) || !b.danger.length) return;
  const marked = b.units.filter((p) => !p.enemy && b.danger.includes(p.at));
  const unit = marked.find((u) => u.id === b.leader) ?? marked[0];
  if (!unit)
    return {
      focus: b.danger[0],
      detail: 'No allies on red',
      tip:
        b.phase === 'player'
          ? 'Keep the flock off red through your last move.'
          : 'Watch for the next red marks before you move.',
    };
  const focus = unit.at;
  const others = marked.filter((u) => u !== unit);
  const more = others.length
    ? ' · Red on ' +
      others
        .slice(0, 2)
        .map((u) => square(b, u.at))
        .join(', ') +
      (others.length > 2 ? ' +' + (others.length - 2) : '')
    : '';
  const overlap = b.hazard === 'rewind' && b.delayed?.includes(focus);
  let ending = false;
  let detail = label(b, unit) + ' · on red';
  let tip = 'Select this piece and use Preview to check a route off red.';
  if (b.phase === 'enemy') {
    tip = 'Red hits first. On your turn, check which pieces need to move off the new marks.';
    // Inspect only the committed environment via the same pure boundary
    // used by move previews. No rival turn, concealed unit or future draw.
    if (!b.units.some((u) => u.hidden)) {
      const after = beforeRivals(b);
      const survivor = after.units.find((u) => u.id === unit.id && !u.enemy);
      const fell = after.deaths?.some((r) => !r.enemy && r.seq === after.seq && r.at === focus);
      const status =
        fell || !survivor
          ? 'falls on red'
          : survivor.hp < unit.hp
            ? unit.hp + ' → ' + survivor.hp + ' HP'
            : (survivor.shield ?? 0) < (unit.shield ?? 0)
              ? 'shield spent'
              : 'hit blocked';
      detail = label(b, unit) + ' · ' + status;
      ending = after.phase === 'lost' || after.phase === 'won';
      const monarch = visibleBoss(b);
      if (monarch?.hp === 1 && !monarch.shield)
        tip = 'Red hits first. Next turn, look for a finishing strike or get off red.';
      if (b.hazard === 'roots' && monarch?.hp === 1 && !monarch.shield)
        tip = 'Roots hit first. The Widow has 1 HP. Next turn, look for a final hit or move off red.';
      if (b.hazard === 'flood')
        tip = 'The marked water hits first. On your turn, check both ranks before moving.';
      if (b.turn >= b.limit) tip = 'This is the last round. Red hits before the rival moves.';
      if (after.phase === 'lost') tip = 'The marked effect ends this fight before the rival can move.';
      if (after.phase === 'won') tip = 'The marked effect wins this fight before the rival can move.';
    }
  } else if (unit.shield) {
    detail = label(b, unit) + ' · shielded';
    tip = 'One shield can stop a hit. Preview your move before spending it on red.';
  } else if (!moves(b, focus).length) {
    tip = 'This piece cannot move. Check your cards or hero power for cover.';
  }
  if (overlap && !ending)
    tip =
      clockNotice(b, focus) +
      '. ' +
      (b.phase === 'player' ? 'Avoid ending either turn here.' : 'Check this tile again on your turn.');
  return { focus, detail: detail + more, tip, ending };
}

function phase(b: Battle): Moment {
  const step = followUp(b);
  if (step) return step;
  const d = b.spec.district;
  const active = warning(b);
  if (active) return active;
  const boss = visibleBoss(b);
  const fallback = boss?.at ?? b.units.find((p) => p.id === b.leader)?.at ?? 0;
  if (d === 1 || d === 4) {
    const site = d === 1 ? 'grate' : 'grave';
    const sites = Object.keys(b.terrain)
      .map(Number)
      .filter((i) => b.terrain[i] === site && !b.holes.includes(i));
    const free = sites.filter((i) => !b.units.some((u) => u.at === i));
    const ready = free.length && b.units.filter((u) => u.enemy).length < 12 && (d === 1 || b.crypt?.length);
    return {
      focus: free[0] ?? sites[0] ?? fallback,
      site,
      detail: free.length ? 'Open ' + site + ' · ' + square(b, free[0]) : 'No open ' + site,
      tip: ready
        ? b.phase === 'player'
          ? 'Occupy an opening or cover its exits. A new guard can move immediately.'
          : 'A new guard can move immediately. Cover openings when you regain control.'
        : 'Watch for openings as pieces move. An occupied ' + site + ' blocks that route.',
    };
  }
  if (d === 2) {
    const tax = b.hazard === 'tax' && b.danger.length;
    const ally = tax ? b.units.find((u) => !u.enemy && b.danger.includes(u.at)) : undefined;
    const ban = b.ban;
    const source = ban && b.phase === 'player' && b.units.find((p) => p.at === ban[0] && !p.enemy);
    const live = source && ban && legal({ ...b, ban: undefined }, source).includes(ban[1]);
    return {
      focus: ally?.at ?? fallback,
      detail: ally ? 'Toll · ' + label(b, ally) : tax ? 'No allies paying the toll' : 'No toll marked',
      tip: live
        ? 'Banned · ' + ban.map((i) => square(b, i)).join(' → ') + '. Check for knight forks.'
        : 'Keep your king and heavy pieces out of a single knight fork.',
    };
  }
  if (d === 3) {
    const rivals = b.units.filter((u) => u.enemy).sort((a, c) => a.at - c.at);
    return {
      // Never choose a cup by the engine's unit order. The boss can be first.
      focus: boss?.at ?? rivals[Math.floor(rivals.length / 2)]?.at ?? fallback,
      neutral: !boss,
      detail: boss ? 'Magician visible · ' + square(b, boss.at) : 'The cups hide their identities',
      tip:
        rivals.length === 1
          ? 'No decoys remain. Press the attack.'
          : b.phase === 'enemy'
            ? 'The cups can switch now. On your turn, chain two hits to reveal and strike.'
            : 'A hit can lift a mask. Look for a bonus move to strike again before the shuffle.',
    };
  }
  if (d === 5 && boss) {
    const ray = legal(b, boss);
    const threatened =
      b.units.find((u) => u.id === b.leader && ray.includes(u.at)) ??
      b.units.find((u) => !u.enemy && ray.includes(u.at));
    return {
      focus: threatened?.at ?? boss.at,
      detail: threatened ? label(b, threatened) + ' in queen’s reach' : 'Crown · ' + square(b, boss.at),
      tip:
        b.phase === 'player'
          ? 'Preview a move off its line or block the ray.'
          : 'The queen can move now. Check its new attack lines on your turn.',
    };
  }
  return {
    focus: fallback,
    detail: boss ? 'Boss · ' + square(b, boss.at) : 'No active marks',
    tip:
      d === 8
        ? 'Occupy the next marked nest before the rival moves.'
        : 'Check the next forecast before committing your move.',
  };
}

export function lessonFor(b: Battle, topic: Topic): Lesson {
  const moment = topic === 'powder' ? powder(b) : phase(b);
  if (topic === 'powder')
    return {
      ...moment,
      title: 'Explosive pawns',
      rule: b.spec.material
        ? 'A fallen pawn hits all eight neighbours for 2. Chained blasts hit rivals for 3. Kings and marked targets take 1.'
        : 'When a pawn falls, its band can hit all eight neighbours, including allies and diagonal pieces.',
      turn: turn(b, moment),
    };
  const [title, rule] = changes[b.spec.district];
  return { ...moment, title, rule, turn: turn(b, moment) };
}
