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
    // The large-text block below only slims it further; the avatar rule is not limited to it.
    expect(css.slice(css.indexOf('max-height: 18em'))).not.toMatch(/composerAvatar/);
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

  // Sideways phones with large text (568x320 to 932x430 at 150%): New game was clipped (#1308).
  it('fits New game on sideways phones with large text', () => {
    const TINY = '@media (orientation: landscape) and (max-height: 18em) {';
    const tiny = (path: string) => {
      const css = read(path);
      // The last such block: PlayerBanner has an earlier 18em block for its clock.
      const start = css.lastIndexOf(TINY);
      return start < 0 ? '' : css.slice(start, css.indexOf('\n}\n', start) + 2);
    };
    // Moves and chat gives up room only as far as its slimmer header and chat box need.
    expect(tiny('App.module.css')).toMatch(/grid-template-rows:\s*auto minmax\(0, max-content\) minmax\(3\.9rem, 1fr\)/);
    const status = tiny('components/GameStatus/GameStatus.module.css');
    expect(status).toMatch(/\.wrapper \.newGameBtnSmall\s*\{[^}]*min-height:\s*44px[^}]*white-space:\s*nowrap/);
    const chat = tiny('components/MoveHistory/MoveHistory.module.css');
    // The chat box and Send stay 44px tap targets.
    expect(chat).toMatch(/\.composerInput\s*\{[^}]*min-height:\s*44px/);
    expect(chat).toMatch(/\.composerBtn\s*\{[^}]*min-height:\s*44px/);
    const card = tiny('components/PlayerBanner/PlayerBanner.module.css');
    expect(card).toMatch(/\.role\s*\{\s*display:\s*none/);
    // The portrait's column fits its 32px, so the name has about 20px more (#1308).
    expect(card).toMatch(/\.cardRight\s*\{[^}]*grid-template-columns:\s*32px minmax\(0, 1fr\)/);
    expect(card).toMatch(/\.nameRow \.name\s*\{\s*font-size:\s*0\.9rem/);
    // In a timed game the portrait steps aside, so the clock fits the card (it read "3:0").
    expect(card).toMatch(/\.hasClock \.portraitFrame\s*\{\s*display:\s*none/);
  });
});
