import { describe, expect, it } from 'vitest';

/*
 * On a sideways phone with large text (568x320 at 150%), the two buttons stacked and "Keep
 * playing" wrapped onto two lines, so New game sat below the card until you scrolled (#1308).
 */
interface Fs {
  readFileSync(path: string, encoding: 'utf8'): string;
}
const nodeProcess = (globalThis as unknown as { process: { cwd(): string; getBuiltinModule(id: 'node:fs'): Fs } }).process;
const css = nodeProcess.getBuiltinModule('node:fs').readFileSync(`${nodeProcess.cwd()}/src/components/LeaveMatchDialog/LeaveMatchDialog.module.css`, 'utf8');
const SHORT = '@media (max-height: 520px) {';
const short = css.slice(css.indexOf(SHORT), css.indexOf('\n}\n', css.indexOf(SHORT)));

describe('Leave and new-game dialog on short screens', () => {
  it('is wide enough for both buttons on one row', () => {
    expect(short).toMatch(/\.card\s*\{[^}]*max-width:\s*480px/);
  });

  it('keeps each button label on one line', () => {
    expect(short).toMatch(/\.stay,\s*\.leave\s*\{\s*white-space:\s*nowrap/);
  });
});
