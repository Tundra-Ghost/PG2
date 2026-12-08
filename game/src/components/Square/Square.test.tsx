import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { SquareView } from '../Board/boardView';
import Square from './Square';

// A lava square: it has a tooltip to read.
const lava = {
  square: 'e4',
  isLight: true,
  piece: undefined,
  isSelected: false,
  isLegalTarget: false,
  isInCheck: false,
  isLastMove: false,
  tileEffects: ['lava'],
  isFrozenZone: false,
} as unknown as SquareView;

const render = (tooltipOpen?: boolean) => renderToStaticMarkup(createElement(Square, { ...lava, onClick: () => {}, tooltipOpen }));

describe('Square tooltip on the 3D board', () => {
  it('opens when the 3D view says the square is held or hovered', () => {
    expect(render(true)).toContain('role="tooltip"');
  });

  it('stays shut when the 3D view says it is let go, and by default', () => {
    expect(render(false)).not.toContain('role="tooltip"');
    expect(render()).not.toContain('role="tooltip"');
  });
});
