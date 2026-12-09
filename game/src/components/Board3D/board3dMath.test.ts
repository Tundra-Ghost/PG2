import { describe, expect, it } from 'vitest';
import { labelShows, tiltPresets, tiltBoxRatio, board3dRequested, cameraDirection, cellCenter, isCupReveal, isFreshStart, isCupTexture, risingCells, risenSquares, tableUpload, wrapDegrees, clampTilt, edgeLabels, groundToCell, groundToScene, sceneToGround, screenUp, snapAzimuth, snapTilt } from './board3dMath';

describe('3D board geometry', () => {
  it('is only asked for with board3d=1', () => {
    expect(board3dRequested('?board3d=1')).toBe(true);
    expect(board3dRequested('?board3d=0')).toBe(false);
    expect(board3dRequested('')).toBe(false);
    expect(board3dRequested('', '1')).toBe(true);
    expect(board3dRequested('?board3d=0', '1')).toBe(false);
  });

  it('finds the cell under a ground point, top-left first', () => {
    expect(groundToCell(-3.9, -3.9, 8, 8)).toBe(0);
    expect(groundToCell(3.9, 3.9, 8, 8)).toBe(63);
    expect(groundToCell(0.1, -0.1, 8, 8)).toBe(3 * 8 + 4);
    expect(groundToCell(4.01, 0, 8, 8)).toBeNull();
    expect(groundToCell(0, -4.01, 8, 8)).toBeNull();
  });

  it('round-trips every cell centre', () => {
    for (let cell = 0; cell < 64; cell++) {
      const c = cellCenter(cell, 8, 8);
      expect(groundToCell(c.x, c.z, 8, 8)).toBe(cell);
    }
  });

  it('maps the flat scene to the ground and back, clamped', () => {
    expect(sceneToGround(40, 40, 8, 8, 80)).toEqual({ x: -3.5, z: -3.5 });
    expect(groundToScene(-3.5, -3.5, 8, 8, 80)).toEqual({ x: 40, y: 40 });
    expect(groundToScene(-9, 9, 8, 8, 80)).toEqual({ x: 0, y: 640 });
  });

  it('looks straight down at tilt 0 and from the near side at the start', () => {
    const down = cameraDirection({ azimuth: 0, tilt: 0 });
    expect(down.y).toBeCloseTo(1);
    const start = cameraDirection({ azimuth: 0, tilt: 35 });
    expect(start.z).toBeGreaterThan(0);
    expect(start.x).toBeCloseTo(0);
    const up = screenUp({ azimuth: 0, tilt: 35 });
    expect(up.z).toBeCloseTo(-1);
    const turned = screenUp({ azimuth: 180, tilt: 35 });
    expect(turned.z).toBeCloseTo(1);
  });

  it('snaps to quarter turns and tilt presets', () => {
    expect(snapAzimuth(44)).toBe(0);
    expect(snapAzimuth(46)).toBe(90);
    expect(snapAzimuth(-130)).toBe(-90);
    expect(snapTilt(10)).toBe(0);
    expect(snapTilt(30)).toBe(35);
    expect(snapTilt(50)).toBe(55);
    expect(clampTilt(80)).toBe(55);
    expect(clampTilt(-5)).toBe(0);
  });

  it('labels files and ranks on both sides from the squares', () => {
    const files = 'abcdefgh';
    const squares: string[] = [];
    for (let r = 8; r >= 1; r--) for (const f of files) squares.push(`${f}${r}`);
    const labels = edgeLabels(squares, 8, 8);
    expect(labels).toHaveLength(32);
    const a = labels.filter(l => l.text === 'a');
    expect(a).toHaveLength(2);
    expect(a[0].x).toBeCloseTo(-3.5);
    const eight = labels.filter(l => l.text === '8');
    expect(eight[0].z).toBeCloseTo(-3.5);
  });

  it('hides only the far side labels, on square and wide boards, turned or not', () => {
    const files = 'abcdefgh';
    const squares: string[] = [];
    for (let r = 8; r >= 1; r--) for (const f of files) squares.push(`${f}${r}`);
    const shown = (view: { azimuth: number; tilt: number }, c: number, r: number, sq: string[]) =>
      edgeLabels(sq, c, r).filter(l => labelShows(l.x, l.z, view, c, r));
    // Start view: the top file row (far, negative z) hides; bottom files and both rank columns show.
    const start = shown({ azimuth: 0, tilt: 35 }, 8, 8, squares);
    expect(start).toHaveLength(24);
    expect(start.every(l => l.z > -4.1)).toBe(true);
    // Flat too: pieces stand up there as well.
    expect(shown({ azimuth: 0, tilt: 0 }, 8, 8, squares)).toHaveLength(24);
    // Turned a quarter: the far side is now a rank column.
    const turned = shown({ azimuth: 90, tilt: 35 }, 8, 8, squares);
    expect(turned).toHaveLength(24);
    expect(turned.filter(l => /^[a-h]$/.test(l.text))).toHaveLength(16);
    // 2v1's 12 by 8 board: the top row hides too.
    const wide: string[] = [];
    for (let r = 8; r >= 1; r--) for (const f of 'abcdefghijkl') wide.push(`${f}${r}`);
    const twoVsOne = shown({ azimuth: 0, tilt: 35 }, 12, 8, wide);
    expect(twoVsOne.filter(l => /^[a-l]$/.test(l.text))).toHaveLength(12);
    expect(twoVsOne.filter(l => /^[a-l]$/.test(l.text)).every(l => l.z > 0)).toBe(true);
  });

  it('picks the steepest preset that keeps the back rank tappable (#935)', () => {
    // Phones: 40° at 360 px, 45° at 390 to 412 px.
    expect(tiltPresets(336)).toEqual([0, 35, 40]);
    expect(tiltPresets(366)).toEqual([0, 35, 45]);
    expect(tiltPresets(388)).toEqual([0, 35, 45]);
    // A desktop board keeps 55°.
    expect(tiltPresets(560)).toEqual([0, 35, 55]);
    // A 320 px phone: no steep preset at all.
    expect(tiltPresets(296)).toEqual([0, 35]);
    // 2v1's 12 files on a laptop: 50°; a phone's 8-file half view: 40°.
    expect(tiltPresets(645, 12)).toEqual([0, 35, 50]);
    expect(tiltPresets(348, 8)).toEqual([0, 35, 40]);
    // Not measured yet: the wide presets.
    expect(tiltPresets(0)).toEqual([0, 35, 55]);
    expect(snapTilt(55, tiltPresets(336))).toBe(40);
    expect(snapTilt(30, tiltPresets(336))).toBe(35);
  });

  it('sizes the 3D box to the tilted board: square when flat, shorter as it tilts', () => {
    expect(tiltBoxRatio(0)).toBe(1);
    expect(tiltBoxRatio(35)).toBeGreaterThan(Math.cos((35 * Math.PI) / 180));
    expect(tiltBoxRatio(35)).toBeLessThan(1);
    expect(tiltBoxRatio(40)).toBeLessThan(tiltBoxRatio(35));
    expect(tiltBoxRatio(55)).toBeLessThan(tiltBoxRatio(40));
  });
});

describe('risingCells', () => {
  const rises = new Set(['wall', 'hedge']);
  it('raises nothing on the first position', () => {
    expect(risingCells(null, [{ cell: 3, square: 'd8', kind: 'wall' }], rises)).toEqual([]);
  });
  it('raises only new squares of a kind that rises', () => {
    const things = [
      { cell: 3, square: 'd8', kind: 'wall' },
      { cell: 9, square: 'b7', kind: 'wall' },
      { cell: 12, square: 'e7', kind: 'counter' },
      { cell: 20, square: 'e6', kind: 'hedge' },
    ];
    expect(risingCells(new Set(['d8']), things, rises)).toEqual([9, 20]);
  });
  it('does not raise a thing that only changed on its square', () => {
    expect(risingCells(new Set(['e6']), [{ cell: 20, square: 'e6', kind: 'hedge' }], rises)).toEqual([]);
  });
  it('raises a hedge that grows on a seedling (the counter does not count) (#950)', () => {
    const before = risenSquares([{ square: 'b4', kind: 'counter' }, { square: 'f4', kind: 'hedge' }], rises);
    expect([...before]).toEqual(['f4']);
    const after = [{ cell: 33, square: 'b4', kind: 'hedge' }, { cell: 37, square: 'f4', kind: 'hedge' }];
    expect(risingCells(before, after, rises)).toEqual([33]);
  });
  it('raises nothing when the board flips (same squares, other cells)', () => {
    const before = new Set(['e2', 'c5']);
    const flipped = [{ cell: 11, square: 'e2', kind: 'wall' }, { cell: 37, square: 'c5', kind: 'hedge' }];
    expect(risingCells(before, flipped, rises)).toEqual([]);
  });
});

describe('isCupTexture', () => {
  it('knows a cup picture in any set, sheet or facing', () => {
    expect(isCupTexture('piece-classic-black-cup')).toBe(true);
    expect(isCupTexture('piece-pigeon-white-cup:sheet')).toBe(true);
    expect(isCupTexture('piece-pigeon-white-cup:sheet:east')).toBe(true);
  });
  it('is false for real pieces and other pictures', () => {
    expect(isCupTexture('piece-classic-black-queen')).toBe(false);
    expect(isCupTexture('piece-classic-black-pawn:sheet')).toBe(false);
    expect(isCupTexture('cup')).toBe(false);
  });
});

describe('isFreshStart', () => {
  it('is false on the first update and for a move forward', () => {
    expect(isFreshStart(null, { gameId: 'a', ply: 1 })).toBe(false);
    expect(isFreshStart({ gameId: 'a', ply: 4 }, { gameId: 'a', ply: 5 })).toBe(false);
  });
  it('is true for a new game, a puzzle or a step back', () => {
    expect(isFreshStart({ gameId: 'a', ply: 9 }, { gameId: 'b', ply: 9 })).toBe(true);
    expect(isFreshStart({ gameId: 'a', ply: 9 }, { gameId: 'a', ply: 7 })).toBe(true);
  });
});

describe('isCupReveal', () => {
  const piece = { type: 'queen' };
  it('is a reveal when the square now shows the real piece', () => {
    expect(isCupReveal({ piece })).toBe(true);
  });
  it('is not a reveal for the own cups of the side to move (pass and play) or a mask', () => {
    expect(isCupReveal({ piece, cup: 'own' })).toBe(false);
    expect(isCupReveal({ piece, masked: true })).toBe(false);
    expect(isCupReveal({ piece, cup: 'enemy' })).toBe(true);
    expect(isCupReveal(undefined)).toBe(false);
  });
});

describe('wrapDegrees', () => {
  it('brings a turn into -180..180', () => {
    expect(wrapDegrees(180)).toBe(180);
    expect(wrapDegrees(270)).toBe(-90);
    expect(wrapDegrees(360)).toBe(0);
    expect(wrapDegrees(-450)).toBe(-90);
  });
  it('makes a double flip mid-glide take the short way', () => {
    // Halfway back from a flip (90 from rest), flipped again: 90 + 180 is 90 the other way.
    expect(Math.abs(wrapDegrees(90 + 180))).toBe(90);
  });
});

describe('tableUpload', () => {
  const run = (frames: [fresh: boolean, flashing: boolean][]) => {
    let state = { flashTick: false, tableStale: false };
    return frames.map(([fresh, flashing]) => {
      const r = tableUpload(state, fresh, flashing);
      state = r.next;
      return r.upload;
    });
  };
  it('uploads a fresh position at once', () => {
    expect(run([[true, false]])).toEqual([true]);
  });
  it('uploads every other frame during a flash', () => {
    expect(run([[false, true], [false, true], [false, true], [false, true]])).toEqual([true, false, true, false]);
  });
  it('always uploads the frame after a flash ends', () => {
    expect(run([[false, true], [false, false], [false, false]])).toEqual([true, true, false]);
    expect(run([[false, true], [false, true], [false, false], [false, false]])).toEqual([true, false, true, false]);
  });
  it('does nothing on a still board', () => {
    expect(run([[false, false], [false, false]])).toEqual([false, false]);
  });
});
