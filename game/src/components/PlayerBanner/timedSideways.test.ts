import { describe, expect, it } from 'vitest';

/*
 * Timed games on small sideways phones: the clock sat beside the name, which got 1px at 568x320
 * and 23px at 667x375 ("R..."). The name now takes the first line and the clock the next (#1308).
 */
interface Fs {
  readFileSync(path: string, encoding: 'utf8'): string;
}
const nodeProcess = (globalThis as unknown as { process: { cwd(): string; getBuiltinModule(id: 'node:fs'): Fs } }).process;
const css = nodeProcess.getBuiltinModule('node:fs').readFileSync(`${nodeProcess.cwd()}/src/components/PlayerBanner/PlayerBanner.module.css`, 'utf8');
const SMALL = '@media (orientation: landscape) and (max-height: 520px) and (max-width: 760px) {';
const small = css.slice(css.indexOf(SMALL), css.indexOf('\n}\n', css.indexOf(SMALL)));

describe('Player card with a clock on a small sideways phone', () => {
  it('gives the name its own line and puts the clock under it', () => {
    expect(small).toMatch(/\.hasClock \.content\s*\{[^}]*grid-template-columns:\s*minmax\(0, 1fr\)[^}]*'name'\s*'badge'/);
  });

  it('lets the card grow to the clock and hides the role beside it', () => {
    expect(small).toMatch(/\.hasClock \.clockSlot\s*\{\s*display:\s*flex/);
    expect(small).toMatch(/\.hasClock \.role\s*\{\s*display:\s*none/);
  });

  it('only changes cards with a clock', () => {
    expect(small.replace(/\/\*[\s\S]*?\*\//g, '')).not.toMatch(/(^|\n)\s*\.content\s*\{/);
  });
});

describe('Player card with a clock on the shortest sideways phones with large text', () => {
  it('keeps the clock beside the name, smaller, so New game is not pushed under Moves and chat', () => {
    const TINY = '@media (orientation: landscape) and (max-height: 14em) {';
    const tiny = css.slice(css.lastIndexOf(TINY), css.indexOf('\n}\n', css.lastIndexOf(TINY)));
    expect(tiny).toMatch(/\.hasClock \.content\s*\{[^}]*grid-template-areas:\s*'badge'[\s\S]*\.hasClock \.nameRow \.name\s*\{[^}]*clip-path:\s*inset\(50%\)/);
    expect(tiny).toMatch(/\.hasClock \.clockSlot > \*\s*\{[^}]*font-size:\s*0\.8rem/);
  });
});
