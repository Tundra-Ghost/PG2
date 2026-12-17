import { it, expect } from 'vitest';
import { nameOf, square, legal, routes, opens, beats, part, playedAll } from './movement';
import { back, board, finishFilm, fresh, guide, keep, move, restore, ring, studies } from './score';

it('the entire music box works after every possible recording, including its thirteen finales', () => {
  function count(i: number, channel: number, echoes: number[][]): number {
    const study = studies[i];
    const voice = study.parts[channel];
    const lift = opens(voice, echoes[channel - 1] ?? []);
    const winning = routes(study.walls, voice, lift);
    expect(winning.length).toBeGreaterThan(0);
    let total = 0;
    for (const path of winning) {
      // An earlier piece may cross a path but must never cover the player at the same beat.
      for (const previous of echoes) expect(path.some((n, i) => previous[i] === n)).toBe(false);
      expect(playedAll(voice, path)).toBe(true);
      if (channel + 1 === study.parts.length) total++;
      else total += count(i, channel + 1, [...echoes, path]);
    }
    return total;
  }
  expect(studies.map((_, i) => count(i, 0, []))).toEqual([2, 4, 13]);
});

it('locks a passage until the beat the echo strikes its key, including diagonal sightlines', () => {
  const p = part('bishop', 'c5', 'd4 b6', 'c1', 'a4');
  const lift = opens(p, ['f4', 'a4', 'e4', 'e1'].map(square));
  expect(lift).toBe(2);
  expect(legal([], p, lift, []).map(nameOf)).not.toContain('e3');
  expect(legal([], p, lift, []).map(nameOf)).not.toContain('d4');
  expect(legal([], p, lift, [square('b6')]).map(nameOf)).toContain('d4');
  expect(legal([], p, lift, [square('b6')]).map(nameOf)).toContain('f2');
});
it('every false start has a shortest rewind and the correct next beat', () => {
  let s = fresh();
  for (let n = 0; n < 6; n++) {
    s = finishFilm(s);
    const { study, voice, lift } = board(s);
    const wins = routes(study.walls, voice, lift);
    for (const pos of board(s).moves) {
      const next = move(s, pos);
      const tip = guide(next)!;
      const steps = wins.some((w) => w[0] === pos) ? 0 : 1;
      expect(tip.undo).toBe(steps);
      expect(wins.some((w) => w[1 - steps] === tip.to && (steps || w[0] === pos))).toBe(true);
      expect(back(next)).toEqual(s);
    }
    for (const at of wins[0]) s = move(s, at);
    s = keep(s);
  }
});
it('supports exact recovery at each move, film, coda and final bell', () => {
  let s = fresh();
  const resume = () => expect(restore(JSON.stringify(s))).toEqual(s);
  resume();
  for (let n = 0; n < 6; n++) {
    s = finishFilm(s);
    resume();
    for (let j = 0; j < beats; j++) {
      expect(keep(s)).toBe(s);
      expect(move(s, -1)).toBe(s);
      s = move(s, guide(s)!.to);
      resume();
    }
    s = keep(s);
    resume();
  }
  expect(s.page).toBe('answer');
  s = ring(s);
  resume();
  expect(s.page).toBe('film');
  s = finishFilm(s);
  resume();
  expect(s.page).toBe('end');
  for (const change of [
    { reels: s.reels.slice(1) },
    { reels: [...s.reels, []] },
    { path: [0] },
    { shot: 2 },
    { page: 'board' },
    { reels: s.reels.map((t) => t.map(() => 1)) },
  ])
    expect(restore(JSON.stringify({ ...s, ...change }))).toBeUndefined();
  expect(restore('{')).toBeUndefined();
});
it('does not ring early, resign or accept a silent fourth beat as success', () => {
  let s = finishFilm(fresh());
  for (const name of ['a4', 'd4', 'd6']) {
    expect(board(s).moves).not.toContain(square('f6'));
    s = move(s, square(name));
  }
  const off = move(s, square('d5'));
  expect(board(off).full).toBe(true);
  expect(keep(off)).toBe(off);
  expect(guide(off)).toEqual({ undo: 1, to: square('f6') });
  expect(restore(JSON.stringify(off))).toEqual(off);
  expect(board(move(s, square('f6'))).valid).toBe(true);
});
