import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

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

const root = join(__dirname, '..');

function cssFiles(dir: string): string[] {
  return readdirSync(dir).flatMap(name => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return MATCH_ONLY.has(name) ? [] : cssFiles(path);
    return name.endsWith('.css') ? [path] : [];
  });
}

/** Each :hover selector that is not inside a (hover: hover) media query, as "file:line selector". */
function bareHovers(path: string): string[] {
  const css = readFileSync(path, 'utf8').replace(/\/\*[\s\S]*?\*\//g, m => m.replace(/[^\n]/g, ' '));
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
          found.push(`${relative(root, path)}:${css.slice(0, i).split('\n').length} ${prelude.replace(/\s+/g, ' ')}`);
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
    const files = [...cssFiles(join(root, 'components')), ...cssFiles(join(root, 'styles'))];
    expect(files.length).toBeGreaterThan(20);
    expect(files.flatMap(bareHovers)).toEqual([]);
  });
});
