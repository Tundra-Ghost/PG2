import { describe, expect, it } from 'vitest';
import { clearsTopRow, parkScreenShowing, screenLoading, topRowClearance } from './onParkScreen';

describe('parkScreenShowing', () => {
  it('is true on a park menu screen or the Park', () => {
    expect(parkScreenShowing({ querySelector: (s: string) => (s.includes('.park-screen') ? ({} as Element) : null) })).toBe(true);
  });
  it('is false when no park screen is mounted (a match, a lesson)', () => {
    expect(parkScreenShowing({ querySelector: () => null })).toBe(false);
  });
});

describe('topRowClearance', () => {
  const doc = (rects: { top: number; bottom: number; left?: number; h?: number }[]) => ({
    querySelectorAll: () => rects.map(r => ({
      closest: (sel: string) => (r.h === -1 && sel.includes('data-park-object') ? ({}) : null),
      getBoundingClientRect: () => ({ ...r, left: r.left ?? 10, right: (r.left ?? 10) + 44, width: 44, height: r.bottom - r.top }),
    })),
  }) as unknown as Document;

  it('starts below the lowest top-row button on a phone', () => {
    expect(topRowClearance(doc([{ top: 30, bottom: 74 }, { top: 32, bottom: 76 }]), 390)).toBe(84);
  });
  it('with heading, a phone popup also clears the screen title near the top', () => {
    const calls: string[] = [];
    const el = (tagName: string, top: number, bottom: number) => ({ tagName, closest: () => null, getBoundingClientRect: () => ({ top, bottom, left: 16, right: 344, width: 328, height: bottom - top }) });
    const d = { querySelectorAll: (sel: string) => { calls.push(sel); return [el('BUTTON', 16, 60), el('H1', 86, 134)]; } } as unknown as Document;
    expect(topRowClearance(d, 360, true)).toBe(142);
    expect(calls[0]).toContain('.park-screen h1');
    topRowClearance(d, 360);
    expect(calls[1]).not.toContain('h1');
    topRowClearance(d, 1440, true);
    expect(calls[2]).not.toContain('h1');
  });
  it('a title with no top row above it (a centred panel) does not count', () => {
    const d = { querySelectorAll: () => [{ tagName: 'H1', closest: () => null, getBoundingClientRect: () => ({ top: 120, bottom: 160, left: 16, right: 344, width: 328, height: 40 }) }] } as unknown as Document;
    expect(topRowClearance(d, 360, true)).toBeNull();
  });
  it('ignores buttons further down the page', () => {
    expect(topRowClearance(doc([{ top: 400, bottom: 444 }]), 390)).toBeNull();
  });
  it('on desktop counts only what is in the top-right corner, where the popup sits (#1051)', () => {
    // The title sign and the centre buttons do not push it down; the Discord button does.
    expect(topRowClearance(doc([{ top: 10, bottom: 120, left: 600 }]), 1440)).toBeNull();
    expect(topRowClearance(doc([{ top: 12, bottom: 56, left: 1380 }]), 1440)).toBe(64);
  });
  it('on desktop ignores the Park\'s scenery reaching into the top (the clock tower on a short wide screen)', () => {
    expect(topRowClearance(doc([{ top: 97, bottom: 300, left: 700 }]), 844)).toBeNull();
    expect(topRowClearance(doc([{ top: 60, bottom: 160, left: 700, h: -1 }]), 844)).toBeNull();
  });
});

describe('screenLoading', () => {
  const page = (has: string[]) => ({ querySelector: (s: string) => (has.some(h => s.includes(h)) ? ({}) as Element : null) });
  it('is true while a loading screen or the Park placeholder shows', () => {
    expect(screenLoading(page(['main', 'aria-busy']))).toBe(true);
    expect(screenLoading(page(['main', 'data-loading-screen']))).toBe(true);
  });
  it('is true before any screen is up, false once one is', () => {
    expect(screenLoading(page([]))).toBe(true);
    expect(screenLoading(page(['main']))).toBe(false);
    // Most park menu screens are a div.park-screen, with no <main>.
    expect(screenLoading(page(['.park-screen']))).toBe(false);
    expect(screenLoading(page(['.park-screen', '#app-loading']))).toBe(true);
  });
});

describe('clearsTopRow', () => {
  it('always on park screens', () => {
    expect(clearsTopRow(true, false, 390)).toBe(true);
    expect(clearsTopRow(true, false, 1440)).toBe(true);
  });
  it('puzzle popups move under the top row on phones only, off the board (#1129)', () => {
    expect(clearsTopRow(false, true, 360)).toBe(true);
    expect(clearsTopRow(false, true, 759)).toBe(true);
    expect(clearsTopRow(false, true, 760)).toBe(false);
  });
  it('other screens keep their own place', () => {
    expect(clearsTopRow(false, false, 360)).toBe(false);
  });
});
