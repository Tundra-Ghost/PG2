import { describe, expect, it } from 'vitest';

/*
 * Each park object is its own stacking context (it moves with a transform), so a sign can never
 * rise above a neighbour's art. Where a sign hangs over a neighbour's box, the sign's object sits
 * higher: Friends over the bench (a tap on Friends opened Play), Skins over the stump, Story over
 * the coop's roof and Achievements over the bench's back.
 */
interface Fs {
  readFileSync(path: string, encoding: 'utf8'): string;
}
const nodeProcess = (globalThis as unknown as { process: { cwd(): string; getBuiltinModule(id: 'node:fs'): Fs } }).process;
const css = nodeProcess.getBuiltinModule('node:fs').readFileSync(`${nodeProcess.cwd()}/src/components/ParkMenu/ParkMenu.module.css`, 'utf8');

const z = (selector: RegExp) => Number(css.match(selector)?.[1]);

describe('Park signs win the tap over a neighbour', () => {
  const front = z(/\.z_front\s*\{\s*z-index:\s*(\d+)/);

  it('lifts Friends and Skins above the front layer (the bench and the stump)', () => {
    expect(z(/\.o_coop, \.o_stall\s*\{\s*z-index:\s*(\d+)/)).toBeGreaterThan(front);
  });

  it('lifts Story and Achievements above Friends', () => {
    expect(z(/\.o_belltower, \.o_notice\s*\{\s*z-index:\s*(\d+)/)).toBeGreaterThan(z(/\.o_coop, \.o_stall\s*\{\s*z-index:\s*(\d+)/));
  });

  it('keeps the sideways-phone layout from lowering them again', () => {
    const start = css.indexOf('@media (min-aspect-ratio: 4/5) and (max-height: 500px) {');
    const block = css.slice(start, css.indexOf('\n}\n', start));
    expect(block).not.toMatch(/\.o_(notice|stall|coop)\s*\{[^}]*z-index/);
  });
});

describe('Park signs on a phone on its side with large text (#1305)', () => {
  // The park layout's block for each media query (the first that opens with that line and holds the signs).
  const block = (head: string) => {
    let start = css.indexOf(head);
    while (start >= 0) {
      const body = css.slice(start, css.indexOf('\n}\n', start));
      if (body.includes('.sign {')) return body;
      start = css.indexOf(head, start + 1);
    }
    return '';
  };

  it('caps how far large text grows the signs', () => {
    const side = block('@media (min-aspect-ratio: 4/5) and (max-height: 500px) {');
    expect(side).toMatch(/\.sign\s*\{\s*font-size:\s*min\(0\.9375rem,\s*17px\)/);
    expect(side).toMatch(/\.newHereTitle\s*\{\s*font-size:\s*min\(1rem,\s*18px\)/);
    const narrow = block('@media (min-aspect-ratio: 4/5) and (max-height: 500px) and (max-width: 720px) {');
    expect(narrow).toMatch(/\.sign\s*\{\s*font-size:\s*min\(0\.9375rem,\s*16\.5px\)/);
    expect(narrow).toMatch(/\.newHereTitle\s*\{\s*font-size:\s*min\(0\.875rem,\s*16px\)/);
  });

  it('never uses a bare rem size for a sign on a phone on its side', () => {
    for (const head of [
      '@media (min-aspect-ratio: 4/5) and (max-height: 500px) {',
      '@media (min-aspect-ratio: 4/5) and (max-height: 500px) and (max-width: 720px) {',
    ]) {
      expect(block(head)).not.toMatch(/font-size:\s*[\d.]+rem\s*;/);
    }
  });
});
