import { describe, expect, it } from 'vitest';

/*
 * The match on a phone on its side (App.module.css): your banner, the game status and Moves and
 * chat share the left column. At 667x375 the turn line stood 176px tall (the phone rule's 11rem
 * flex basis became a height in this column), so New game scrolled away and the chat box sat
 * below the screen.
 */
interface Fs {
  readFileSync(path: string, encoding: 'utf8'): string;
}
const nodeProcess = (globalThis as unknown as { process: { cwd(): string; getBuiltinModule(id: 'node:fs'): Fs } }).process;
const read = (path: string) => nodeProcess.getBuiltinModule('node:fs').readFileSync(`${nodeProcess.cwd()}/src/${path}`, 'utf8');
const LANDSCAPE = '@media (orientation: landscape) and (max-height: 520px) {';
const block = (css: string) => {
  const start = css.indexOf(LANDSCAPE);
  return start < 0 ? '' : css.slice(start, css.indexOf('\n}\n', start));
};

describe('Match left column on a phone on its side', () => {
  it('keeps the turn line its own height', () => {
    expect(block(read('components/GameStatus/GameStatus.module.css'))).toMatch(/\.turnIndicator\s*\{\s*flex:\s*0 0 auto/);
  });

  it('gives Moves and chat a row tall enough for its header and chat box', () => {
    expect(block(read('App.module.css'))).toMatch(/grid-template-rows:\s*auto minmax\(0, max-content\) minmax\(6\.25rem, 1fr\)/);
  });

  it('slims the Moves and chat header on every phone on its side, not only with large text', () => {
    const css = read('components/MoveHistory/MoveHistory.module.css');
    expect(block(css)).toMatch(/\.composerAvatar\s*\{\s*display:\s*none/);
    expect(css).not.toContain('max-height: 18em');
  });

  it('keeps the side panels under the game-over card', () => {
    expect(block(read('App.module.css'))).toMatch(/\.logDock,\s*\.modifierDock\s*\{[^}]*z-index:\s*auto/);
  });

  it('lets the turn line wrap in the narrow column (#1308)', () => {
    const side = block(read('components/GameStatus/GameStatus.module.css'));
    expect(side).toMatch(/\.turnText\s*\{[^}]*white-space:\s*normal[^}]*flex:\s*1 1 0/);
    // The dot stays beside the text, so both lines show in the short status window.
    expect(side).toMatch(/\.turnIndicator\s*\{[^}]*align-items:\s*flex-start/);
  });

  it('drops the header move count and turns Send into an arrow in a narrow column (#1308)', () => {
    const side = block(read('components/MoveHistory/MoveHistory.module.css'));
    expect(side).toMatch(/\.moveCount\s*\{\s*display:\s*none/);
    expect(side).toMatch(/\.panel\s*\{\s*container-type:\s*inline-size/);
    expect(side).toMatch(/@container\s*\(max-width:\s*11rem\)[\s\S]*\.sendText\s*\{\s*display:\s*none[\s\S]*\.sendIcon\s*\{\s*display:\s*inline/);
  });
});
