import { describe, expect, it } from 'vitest';
import { act, moves } from './battle';
import { fresh, launch } from './campaign';
import { escortMove, escortPace, escortReview } from './escort';
import type { Fighter, Kind } from './types';

const unit = (at: number, kind: Kind, enemy = false): Fighter => ({
  id: '@' + at,
  kind,
  at,
  enemy,
  hp: 1,
  maxHp: 1,
  xp: 0,
});

// A crowded 6×8 opening. The only launch square is under our own pawn.
function table() {
  const b = launch(fresh('campaign', 4, 0, 13)).battle!;
  b.w = 6;
  b.h = 8;
  b.terrain = {};
  b.holes = [39, 40, 44, 46];
  b.danger = [];
  b.bread = [];
  b.units = [unit(45, 'king'), unit(38, 'pawn'), unit(5, 'pawn', true)];
  b.leader = b.units[0].id;
  b.spec.goal = 'escort';
  b.spec.relics = [];
  b.rules = ['gust'];
  b.phase = 'player';
  b.bonus = 1;
  b.targets = [0, 1, 2, 3, 4, 5];
  b.mark = undefined;
  return b;
}

describe('escort mission guide', () => {
  it('opens a lane for a long diagonal, without moving for the player', () => {
    const b = table();
    const snapshot = structuredClone(b);
    expect(escortPace(b)?.boxed).toBe(true);
    expect(escortMove(b)).toMatchObject({ from: 38, to: 32, reason: expect.stringContaining('b3') });
    expect(b).toEqual(snapshot);
    const opened = act(b, 38, 32);
    expect(escortPace(opened)?.boxed).toBe(false);
    expect(escortMove(opened)).toMatchObject({ from: 45, to: 31 });
  });
  it('does not use masked information or advertise a move into danger', () => {
    const b = table();
    b.units[2].hidden = true;
    expect(escortMove(b)).toBeUndefined();
    b.units[2].hidden = false;
    b.danger = [32];
    b.hazard = 'train';
    expect(escortMove(b)).toBeUndefined();
    b.danger = [];
    b.units.push(unit(2, 'rook', true));
    expect(moves(b, 38)).toContain(32);
    expect(escortMove(b)).toBeUndefined();
  });
  it('counts a summoned bird in the path of the current warning', () => {
    const b = table();
    b.units.push({ ...unit(47, 'pawn'), temp: true });
    b.bonus = 0;
    b.danger = [47];
    b.hazard = 'sweep';
    expect(escortMove(b)).toBeUndefined();
    b.danger = [];
    expect(escortMove(b)).toMatchObject({ from: 38, to: 32 });
  });
  it('does not recommend a marked step even if the king can spend a shield', () => {
    const b = table();
    b.holes = [38, 40, 44, 46];
    b.units = [{ ...unit(45, 'king'), shield: 1 }, unit(5, 'pawn', true)];
    b.bonus = 0;
    b.danger = [39];
    b.hazard = 'roots';
    expect(moves(b, 45)).toEqual([39]);
    expect(escortMove(b)).toBeUndefined();
  });
  it('does not recommend clearance with no action left to advance', () => {
    const b = table();
    b.bonus = 0;
    b.turn = b.limit;
    expect(escortPace(b)?.note).toContain('7 ranks left in 1 turn.');
    expect(escortMove(b)).toBeUndefined();
  });
  it('shows a winning step on the final turn and retires on win', () => {
    const b = table();
    b.units[0].at = 7;
    b.turn = b.limit;
    b.bonus = 0;
    expect(escortPace(b)?.score).toBe('1 rank / 1 turn');
    const route = escortMove(b)!;
    expect(route.reason).toMatch(/far edge/);
    const finish = act(b, route.from, route.to);
    expect(finish.phase).toBe('won');
    expect(escortPace(finish)).toBeUndefined();
    expect(escortMove(finish)).toBeUndefined();
  });
  it('uses only final-position evidence after the clock expires', () => {
    const b = table();
    b.phase = 'lost';
    expect(escortReview(b)).toBeUndefined();
    b.turn = b.limit + 1;
    expect(escortReview(b)).toContain('held c2');
    b.holes = [];
    expect(escortReview(b)).toBeUndefined();
  });
  it('stays out of other missions and rival turns', () => {
    const b = table();
    b.phase = 'enemy';
    expect(escortMove(b)).toBeUndefined();
    b.phase = 'player';
    b.spec.goal = 'heist';
    expect(escortMove(b)).toBeUndefined();
    expect(escortPace(b)).toBeUndefined();
  });
});
