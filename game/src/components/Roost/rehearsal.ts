import { act, enemyTurn, startBattle } from './battle';
import { material } from './material';
import type { Battle, Fighter, Kind, Unit } from './types';

export type Rehearsal = {
  board: Battle;
  from: number;
  to: number;
  frames: Battle[];
};

/**
 * Short isolated lessons. Only the opening position and the player's move
 * are authored. Real combat resolves the effects, including a rival response
 * for upgrades which trigger on death. No live board or run is passed in.
 */
export function rehearse(unit: Unit, campaign = false): Rehearsal {
  const { evo, mutation: m } = unit;
  const from = 26;
  const board = startBattle({
    ...(campaign ? { material: true as const } : {}),
    seed: 110,
    district: 0,
    difficulty: 0,
    goal: 'clear',
    elite: false,
    level: 1,
    hero: 0,
    size: 6,
    relics: [],
    units: [
      { id: 'captain', kind: 'king', xp: 0 },
      { ...unit, id: 'student' },
    ],
  });
  const student = board.units.find((p) => p.id === 'student')!;
  const captain = board.units.find((p) => p.id === board.leader)!;
  student.at = from;
  captain.at = 35;
  board.units = [captain, student];
  board.terrain = {};
  board.holes = [];
  board.danger = [];
  board.bread = [];
  board.targets = [];
  board.log = [];
  board.fx = board.fx.filter((f) => f.cue === m && m).map((f) => ({ ...f, at: from }));
  function place(at: number, enemy = true, kind: Kind = 'pawn', extras: Partial<Fighter> = {}) {
    const hp = campaign ? material[kind] : 1;
    board.units.push({ at, kind, enemy, id: 'local' + at, xp: 0, hp, maxHp: hp, ...extras });
  }
  const death = evo === 'bomb' || m === 'martyr';
  const pierce = m === 'lance' || m === 'scope' || m === 'sunfire';
  let to: number;
  if (death) {
    to = m === 'martyr' ? 21 : 20;
    place(to - 12, true, 'rook', campaign && m === 'shrapnel' ? { hp: 2 } : {});
    place(to - 1);
    place(to + 1, false);
    if (m === 'shrapnel') place(to + 2);
  } else if (evo === 'union') {
    to = m === 'march' ? 27 : 20;
    place(25, false);
    if (m !== 'march') place(27, false);
  } else if (evo === 'freight') {
    to = 14;
    place(8, true, 'rook', campaign ? {} : { hp: 2, maxHp: 2 });
    if (m === 'ram') board.terrain[2] = 'wall';
  } else if (evo === 'wrecking') {
    to = m === 'breach' ? 21 : 14;
    board.terrain[to] = 'wall';
    board.terrain[to + 1] = 'wall';
  } else if (evo === 'fortress') {
    to = 14;
    place(15, false, 'knight');
    if (m === 'bastion') place(16, false);
  } else {
    to = 21;
    if (unit.kind === 'knight' || evo === 'oracle' || m === 'talons') to = 15;
    if (unit.kind === 'rook' || evo === 'pegasus' || m === 'vision') to = 14;
    if ((unit.kind === 'bishop' && evo !== 'oracle') || m === 'flight') to = 16;
    // Mimic only copies after a capture. Give the pawn a wounded
    // rook it can finish; the target still shows its full capacity.
    if (evo === 'mimic') place(to, true, 'rook', campaign ? { hp: 3 } : {});
    else place(to, true, 'pawn', pierce ? { shield: 1 } : {});
    if (m === 'cache') board.bread = [to];
    if (evo === 'ghost') {
      if (m === 'wraith') board.terrain[21] = 'wall';
      else place(21, false);
    }
    if (evo === 'healer') {
      place(15, false, 'knight');
      if (m === 'hymn') place(14, false);
    }
    if (evo === 'stampede' || evo === 'zealot') {
      if (campaign) place(to - 1, true, 'rook', { hp: m === 'trample' ? 3 : 2 });
      else place(to - 1, true, 'rook', m === 'trample' ? { hp: 2, maxHp: 2 } : {});
      place(to + 1);
    }
  }
  if (!death) place(0, true, 'bishop');
  const moved = act(board, from, to);
  return { board, from, to, frames: death ? [moved, enemyTurn(moved)] : [moved] };
}
