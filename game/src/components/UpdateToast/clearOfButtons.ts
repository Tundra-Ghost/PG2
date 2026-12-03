export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

const GAP = 8;

function overlaps(a: Box, b: Box): boolean {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

/**
 * How far (px) to lift the "Update ready" pill so it covers no button. The pill climbs above
 * each button it would cover until it is clear, at most `maxLift` px: enough to step over a
 * bottom bar like New Game, never into the middle of the page.
 * Returns 0 when it is already clear, or null when it cannot get clear within `maxLift`.
 */
export function liftClearOf(pill: Box, buttons: Box[], maxLift: number): number | null {
  let lift = 0;
  for (let i = 0; i < 12; i++) {
    const at = { ...pill, y: pill.y - lift };
    const hit = buttons.filter(button => button.width > 0 && button.height > 0 && overlaps(at, button));
    if (!hit.length) return lift;
    const top = Math.min(...hit.map(button => button.y));
    lift = pill.y - (top - GAP - pill.height);
    if (lift > maxLift) return null;
  }
  return null;
}
