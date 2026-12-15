/**
 * Phones fold the board legend behind a "Key" button once it needs more than two lines
 * (first-time player audit, 8). `height` is the full legend's height, `line` one row's.
 * The row gap and a pixel of rounding are allowed for, so a true two-line legend stays open.
 */
export function legendFolds(height: number, line: number, gap: number, phone: boolean): boolean {
  if (!phone || line <= 0) return false;
  return height > line * 2 + gap + 1;
}

/** Phone portrait, where the legend wraps (short landscape phones keep it to one scrolling line). */
export const LEGEND_FOLD_QUERY = '(max-width: 720px) and (min-height: 521px)';
