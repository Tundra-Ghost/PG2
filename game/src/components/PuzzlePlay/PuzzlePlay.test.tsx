import { describe, expect, it, vi } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { Puzzle } from '@pigeon-chess/game-core';
import { loadSettings } from '../../settings';
import { STARTER_PUZZLES } from '../../puzzles/starterPuzzles';

// The board and modifier panel are not what this test is about, and the board pulls in Phaser.
vi.mock('../Board/Board', () => ({ default: () => null }));
vi.mock('../ModifierPanel/ModifierPanel', () => ({ default: () => null }));

const { default: PuzzlePlay } = await import('./PuzzlePlay');

function render(puzzle: Puzzle): string {
  return renderToStaticMarkup(createElement(PuzzlePlay, { puzzle, settings: loadSettings(), onBack: () => {} }));
}

const meter = /aria-label="\d+ of \d+ used"/;

describe('Puzzle move pips (#1128)', () => {
  it('shows no pip meter on a one-move puzzle', () => {
    const puzzle = STARTER_PUZZLES.find(p => p.goal.type !== 'survive' && p.goal.moves === 1)!;
    expect(puzzle).toBeDefined();
    const html = render(puzzle);
    expect(html).toContain('Goal');
    expect(html).not.toMatch(meter);
  });

  it('shows one pip per move when a puzzle allows more than one move', () => {
    const puzzle = STARTER_PUZZLES.find(p => p.goal.type !== 'survive' && p.goal.moves === 2)!;
    expect(puzzle).toBeDefined();
    const html = render(puzzle);
    expect(html).toContain('aria-label="0 of 2 used"');
    const meterHtml = html.slice(html.search(meter), html.indexOf('</div>', html.search(meter)));
    expect(meterHtml.match(/<span /g)).toHaveLength(2);
  });
});
