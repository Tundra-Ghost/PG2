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
