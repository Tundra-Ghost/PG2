import { describe, expect, it } from 'vitest';

/*
 * Large text that raises the root font size (a site setting or text scaling) does not change an em
 * media query, so "Accessibility" and "Feedback" touched at 360 (#1300). The tab row also folds to
 * two columns from a container query in rem, against the Settings box.
 */
interface Fs {
  readFileSync(path: string, encoding: 'utf8'): string;
}
const nodeProcess = (globalThis as unknown as { process: { cwd(): string; getBuiltinModule(id: 'node:fs'): Fs } }).process;
const css = nodeProcess.getBuiltinModule('node:fs').readFileSync(`${nodeProcess.cwd()}/src/components/Settings/Settings.module.css`, 'utf8');

describe('Settings tab row with large text (#1300)', () => {
  it('makes the box a size container', () => {
    expect(css).toMatch(/\.box\s*\{[^}]*container-type:\s*inline-size/);
  });

  it('folds the tabs to two columns when the box is under 18.5rem (a 480px box at 150% text keeps three)', () => {
    expect(css).toMatch(/@container\s*\(max-width:\s*18\.5rem\)\s*\{\s*\.tabBar\s*\{\s*grid-template-columns:\s*repeat\(2,/);
  });
});
