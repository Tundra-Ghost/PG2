import { describe, expect, it } from 'vitest';
import { cutSide, halfViewSize, homeView, teamBoardView, waitingHint } from './TeamMatch';

describe('homeView (#314)', () => {
  it('opens each friend on their own half of the zoomed phone board', () => {
    expect(homeView('A')).toBe('left');
    expect(homeView('B')).toBe('right');
    expect(homeView(null)).toBe('left');
  });

  it('opens on the whole board on a short landscape phone (#837)', () => {
    expect(homeView('A', true)).toBe('whole');
    expect(homeView('B', true)).toBe('whole');
  });
});

describe('halfViewSize (#814)', () => {
  it('fits 8 whole files and the frame edge in the view', () => {
    const size = halfViewSize(352, 17, 17, 6);
    const square = (size.width - 34) / 12;
    expect(square * 8 + 17).toBeCloseTo(352);
    // Files e to l: the board moves left by the frame edge and 4 files.
    expect(size.pan).toBeCloseTo(17 + square * 4);
    expect(size.border).toBe(6);
  });

  it('uses the wider edge so neither half is cut', () => {
    const size = halfViewSize(400, 20, 12);
    const square = (size.width - 32) / 12;
    expect(square * 8 + 20).toBeCloseTo(400);
    expect(size.width - size.pan).toBeCloseTo(400);
  });
});

describe('waitingHint (#813)', () => {
  it('points below only when there is a friend to invite', () => {
    expect(waitingHint(2)).toContain('invite one below');
    expect(waitingHint(0)).not.toContain('below');
    expect(waitingHint(0)).toContain('Friends screen');
  });

  it('does not send guests to the Friends screen', () => {
    expect(waitingHint(0, false)).toBe('Send the link or code to your friend.');
  });
});

describe('teamBoardView: flat zoom or 3D focus', () => {
  it('zooms the flat board to a half on a phone, as before', () => {
    expect(teamBoardView(true, 'left', false, false)).toEqual({ zoomed: true, viewButtons: true });
    expect(teamBoardView(true, 'whole', false, false)).toEqual({ zoomed: false, viewButtons: true });
    expect(teamBoardView(false, 'left', false, false)).toEqual({ zoomed: false, viewButtons: false });
  });

  it('aims the 3D camera at the half instead of zooming', () => {
    expect(teamBoardView(true, 'left', true, false)).toEqual({ zoomed: false, focus3d: { from: 0, to: 8 }, viewButtons: true });
    expect(teamBoardView(true, 'right', true, false)).toEqual({ zoomed: false, focus3d: { from: 4, to: 12 }, viewButtons: true });
    expect(teamBoardView(true, 'whole', true, false)).toEqual({ zoomed: false, viewButtons: true });
    expect(teamBoardView(false, 'left', true, false)).toEqual({ zoomed: false, viewButtons: false });
  });

  it('keeps the whole 3D board on a short landscape phone, with no half buttons', () => {
    expect(teamBoardView(true, 'left', true, true)).toEqual({ zoomed: false, viewButtons: false });
  });
});

describe('cutSide: where the zoomed board fades', () => {
  it('fades the side that is cut off', () => {
    expect(cutSide('left')).toBe('right');
    expect(cutSide('right')).toBe('left');
  });
});
