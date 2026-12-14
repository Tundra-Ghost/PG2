import { describe, expect, it } from 'vitest';

/*
 * Phones keep the hover state after a tap, so a hover look sticks on whatever was tapped (#1107,
 * park-screen audit 8 to 10). On the menu screens every :hover rule sits inside
 * @media (hover: hover). The match screens are left out: they have their own touch handling.
 */
const MATCH_ONLY = new Set([
  'Board', 'Board3D', 'PhaserBoard', 'BoardDecor', 'GameStatus', 'MatchTopBar', 'MoveHistory', 'ModifierPanel',
  'PromotionModal', 'ResultSplash', 'VsIntro', 'Square', 'Piece', 'ChessClock', 'LeaveMatchDialog', 'MatchDrawer',
  'PlayerBanner', 'OpponentCards', 'SpeedrunTimer', 'ReplayViewer', 'TeamMatch', 'Admin',
]);

// The game has no Node types, and Vitest turns CSS imports into empty objects, so the sheets are
// read from disk through Node's own module loader (the tests run in Node 22).
interface Fs {
  readdirSync(path: string, options: { recursive: true }): string[];
  readFileSync(path: string, encoding: 'utf8'): string;
}
const nodeProcess = (globalThis as unknown as { process: { cwd(): string; getBuiltinModule(id: 'node:fs'): Fs } }).process;
const fs = nodeProcess.getBuiltinModule('node:fs');
const src = `${nodeProcess.cwd()}/src`;

/** Every stylesheet under components/ and styles/ on the menu screens, as [path, text]. */
const menuSheets: [string, string][] = ['components', 'styles'].flatMap(dir =>
  fs.readdirSync(`${src}/${dir}`, { recursive: true })
    .filter(path => path.endsWith('.css') && !MATCH_ONLY.has(path.split('/')[0]))
    .map(path => [`${dir}/${path}`, fs.readFileSync(`${src}/${dir}/${path}`, 'utf8')] as [string, string]),
);

/** Each :hover selector that is not inside a (hover: hover) media query, as "file:line selector". */
function bareHovers(path: string, text: string): string[] {
  const css = text.replace(/\/\*[\s\S]*?\*\//g, m => m.replace(/[^\n]/g, ' '));
  const found: string[] = [];
  const stack: string[] = [];
  let start = 0;
  for (let i = 0; i < css.length; i++) {
    const ch = css[i];
    if (ch === '{') {
      const prelude = css.slice(start, i).split(/[;}]/).pop()!.trim();
      if (prelude.includes(':hover') && !stack.some(p => /hover:\s*hover/.test(p))) {
        // A rule that only cancels a look (transform: none) is fine anywhere.
        const body = css.slice(i + 1, css.indexOf('}', i));
        if (!/^\s*transform:\s*none;?\s*$/.test(body)) {
          found.push(`${path}:${css.slice(0, i).split('\n').length} ${prelude.replace(/\s+/g, ' ')}`);
        }
      }
      stack.push(prelude);
      start = i + 1;
    } else if (ch === '}') {
      stack.pop();
      start = i + 1;
    }
  }
  return found;
}

describe('hover looks on the menu screens', () => {
  it('apply only where a pointer can hover', () => {
    expect(menuSheets.length).toBeGreaterThan(20);
    expect(menuSheets.flatMap(([path, text]) => bareHovers(path, text))).toEqual([]);
  });
});
