import type { Kind } from './types';

// Carved pieces stay distinct even on devices without chess glyphs.
export const pieces: Record<Kind, string> = {
  king: 'M10 1h4v3h3v2h-3v3Q20 6 21 11L17 19H7L3 11Q4 6 10 9V6H7V4h3ZM6 20h12v3H6Z',
  queen: 'M4 17 1 6l6 4 1-7 4 6 4-6 1 7 6-4-3 11ZM5 19h14v4H5Z',
  pawn: 'M9 11a5 5 0 1 1 6 0L17 13 15 15Q15 18 19 20V22H5V20Q9 18 9 15L7 13Z',
  rook: 'M4 3H8V6H10V3H14V6H16V3H20V10L17 12V18L20 20V22H4V20L7 18V12L4 10Z',
  knight: 'M4 20Q14 15 12 12L6 15 2 12 8 5 7 1 13 4Q21 3 21 22H4ZM9 8v1h1V8Z',
  bishop: 'M12 1Q1 10 9 14L6 16H18L15 14Q21 11 16 6L12 11 11 10 15 5ZM7 18H17L21 22H3Z',
};
