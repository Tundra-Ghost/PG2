import { describe, expect, it } from 'vitest';
import { act, guardedLoaf, moves, partner, powerHint, powerTargets, usePower, useCard } from './battle';
import { fresh, launch } from './campaign';
import { powerScout, thunderScout } from './PowerScout';
import type { Battle, Fighter, Kind } from './types';

const unit = (at: number, kind: Kind, enemy = false): Fighter => ({
  id: '@' + at,
  kind,
  at,
  enemy,
  hp: 1,
  maxHp: 1,
  xp: 0,
});
function table(hero: number) {
  const b = launch(fresh('campaign', hero, 0, 13)).battle!;
  b.w = 5;
  b.h = 5;
  b.terrain = {};
  b.holes = [];
  b.danger = [];
  b.bread = [];
  b.units = [unit(17, 'king'), unit(2, 'rook', true), unit(0, 'pawn', true)];
  b.leader = b.units[0].id;
  b.spec.goal = 'clear';
  b.spec.relics = [];
  b.rules = [];
  b.power = 3;
  b.phase = 'player';
  b.targets = [];
  b.mark = undefined;
  return b;
}
function inspect(b: Battle) {
  return powerScout(b, powerTargets(b));
}

describe('Rat King', () => {
  it('leaves the last square open and never promotes on arrival', () => {
    const b = table(3);
    b.holes = Array.from({ length: 25 }, (_, i) => i).filter((i) => ![0, 1, 2, 5, 17].includes(i));
    expect(powerTargets(b)).toEqual([]);
    expect(usePower(b, 5)).toBe(b);
    b.holes = b.holes.filter((i) => i !== 3);
    expect(powerTargets(b)).toEqual([]);
    b.holes = b.holes.filter((i) => i !== 8);
    expect(powerTargets(b)).toEqual([5, 8]);
    expect(partner(b, 5)).toBe(8);
    const after = usePower(b, 5);
    expect(after.units.filter((u) => u.temp).map((u) => [u.kind, u.at])).toEqual([
      ['pawn', 5],
      ['pawn', 8],
    ]);
    expect(after.power).toBe(2);
  });
  it('reserves the partner through a recruitment triggered by the first placement', () => {
    const b = table(3);
    b.spec.relics = ['recruit'];
    b.collected = 2;
    b.bread = [6, 5];
    expect(inspect(b)[6].sites).toEqual([6, 5]);
    const after = usePower(b, 6);
    expect(
      after.units
        .filter((u) => u.temp)
        .slice(0, 2)
        .map((u) => u.at),
    ).toEqual([6, 5]);
    expect(after.collected).toBe(4);
    expect(new Set(after.units.map((u) => u.at)).size).toBe(after.units.length);
  });
});

describe('Magpie', () => {
  it('keeps the escort king identifiable after borrowing the last rank sprint', () => {
    const b = table(5);
    b.spec.goal = 'escort';
    b.targets = [0, 1, 2, 3, 4];
    const copy = usePower(b, 2);
    const win = act(copy, 17, 2);
    expect(win.phase).toBe('won');
    expect(win.log).toContain('Copied rook + king steps · +3 crumbs');
    expect(win.log).toContain('king as rook c2 × c5');
    expect(win.units.find((unit) => unit.id === b.leader)?.kind).toBe('king');
  });
  it('reports an ordinary king step without attributing it to the borrowed rook', () => {
    const king = usePower(table(5), 2);
    expect(act(king, 17, 11).log).toContain('king c2 → b3');
  });
  it('keeps ordinary steps, replaces borrowed lines, and gains protection just once', () => {
    const b = table(5);
    const original = moves(b, 17);
    const copy = usePower(b, 2);
    expect(moves(copy, 17)).toEqual(expect.arrayContaining([...original, 7, 2]));
    expect(inspect(copy)[0].text).toContain('Gain shield');
    const pawn = usePower(copy, 0);
    expect(moves(pawn, 17).sort()).toEqual([...original].sort());
    expect(pawn.units[0].shield).toBe(1);
    pawn.units[0].shield = 0;
    expect(usePower(pawn, 0).units[0].shield).toBe(0);
    expect(act(pawn, 17, 18).log.join(' ')).toContain('king c2');
  });
  it('transfers a shield only once, without granting king steps to other leaders', () => {
    const b = table(5);
    b.units[0].kind = 'knight';
    b.units[1].shield = 1;
    const after = usePower(b, 2);
    expect(moves(after, 17)).not.toContain(11);
    expect(after.units[0].shield).toBe(1);
    expect(after.units[1].shield).toBe(0);
    expect(b.units[1].shield).toBe(1);
    after.units[1].shield = 1;
    expect(usePower(after, 2).units[1].shield).toBe(1);
  });
});
it('first picked captain loaf grants cover, loose bread leaves it available', () => {
  const b = table(7);
  b.bread = [11];
  const drop = usePower(usePower(b, 18), 16);
  expect(guardedLoaf(drop, 11)).toBe(false);
  expect(guardedLoaf(drop, 16)).toBe(true);
  const saved = JSON.parse(JSON.stringify(drop));
  const loose = act(saved, 17, 11);
  expect(loose.units[0].shield).toBeFalsy();
  expect(guardedLoaf(loose, 16)).toBe(true);
  const after = act(saved, 17, 16);
  expect(after.units[0].shield).toBe(1);
  expect(guardedLoaf(after, 18)).toBe(false);
});
it('shows actual cover and exposed lines with no hint from masked rivals', () => {
  const b = table(6);
  expect(inspect(b)[12].cover).toBe(true);
  expect(inspect(b)[12].text).toContain('leader');
  b.units[1].hidden = true;
  expect(inspect(b)[12].cover).toBeFalsy();
  b.terrain[12] = 'wall';
  b.units[1].hidden = false;
  expect(inspect(b)[12].text).toContain('Opens');
});
it('the Duchess cannot identify the boss before committing', () => {
  const b = table(1);
  b.units[1].boss = true;
  b.units[1].hidden = b.units[2].hidden = true;
  expect(inspect(b)[2]).toEqual(inspect(b)[0]);
  expect(powerHint(b)).toContain('masked');
  const after = usePower(b, 2);
  expect(after.units[0].shield).toBe(1);
  expect(after.units[1]).toMatchObject({ enemy: true, hidden: false });
  expect(powerTargets(after)).not.toContain(2);
});
it('offers a read-only explanation for every highlighted target', () => {
  for (let i = 0; i < 8; i++) {
    const b = table(i);
    b.fallen = [unit(7, 'pawn')];
    const bytes = JSON.stringify(b);
    const descriptions = inspect(b);
    for (const at of powerTargets(b)) expect(descriptions[at].text).toBeTruthy();
    expect(JSON.stringify(b)).toEqual(bytes);
  }
});

describe('Thunderclap', () => {
  it('commits only a legal target, previews shields and hits both axes with one free action', () => {
    const b = table(0);
    b.units.push(unit(7, 'knight', true), unit(6, 'rook', true));
    b.units[1].shield = 1;
    b.meter = 49;
    b.bonus = 1;
    const raw = JSON.stringify(b);
    expect(b.spec.crossfire).toBe(true);
    expect(useCard(b, 'blast')).toBe(b);
    expect(useCard(b, 'blast', 1)).toBe(b);
    expect(useCard(b, 'blast', 17)).toBe(b);
    const shot = thunderScout(b);
    expect(shot[2].sites).toEqual([2, 0, 7]);
    expect(shot[2].text).toContain('3 hit · 2 taken');
    expect(shot[17]).toBeUndefined();
    expect(JSON.stringify(b)).toBe(raw);
    const next = useCard(b, 'blast', 2);
    expect(next).toMatchObject({ phase: 'player', kills: 2, bonus: 1, turn: b.turn, usedCards: ['blast'] });
    expect(next.units.map(u => u.at)).toEqual([17, 2, 6]);
    expect(next.fx.filter(f => f.cue === 'blast').map(f => [f.at, f.from])).toEqual([
      [2, undefined], [0, 2], [7, 2],
    ]);
    expect(useCard(next, 'blast', 6)).toBe(next);
    expect(useCard(JSON.parse(raw), 'blast', 2)).toEqual(next);
  });
  it('jumps from a cross to the entire board at 50%, with friendly pawn blast warnings before use', () => {
    const b = table(0);
    b.units.push(unit(16, 'pawn', true));
    b.meter = 49;
    expect(thunderScout(b)[2].sites).toEqual([2, 0]);
    b.meter = 50;
    b.charged = true;
    const shot = thunderScout(b)[2];
    expect(shot.sites).toEqual([2, 0, 16]);
    expect(shot.danger).toContain(17);
    expect(shot.text).toContain('Defeat');
    expect(useCard(b, 'blast', 2).phase).toBe('lost');
  });
  it('leaves existing tables and boss fights on their original one-tap strike', () => {
    const b = table(0);
    b.units.push(unit(6, 'rook', true));
    delete b.spec.crossfire;
    expect(useCard(b, 'blast').phase).toBe('won');
    b.spec.goal = 'boss';
    b.spec.crossfire = true;
    b.units[1].boss = true;
    b.mark = b.units[1].id;
    const after = useCard(b, 'blast');
    expect(after.units.map(u => u.at)).toEqual([17, 2]);
    expect(after.phase).toBe('player');
  });
});
