/** Drag to move: the geometry, kept apart from React so it can be tested. */

export interface BoardRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** How far a press must travel before it is a drag and not a tap. A finger wobbles more than a mouse. */
export function dragThreshold(pointerType: string): number {
  return pointerType === 'mouse' ? 5 : 10;
}

export function passedThreshold(dx: number, dy: number, pointerType: string): boolean {
  const limit = dragThreshold(pointerType);
  return dx * dx + dy * dy >= limit * limit;
}

/**
 * The board cell (0 to columns * rows - 1, in screen order, top-left first)
 * under a point, or null off the board. A standard board is 8 by 8.
 */
export function cellAt(rect: BoardRect, clientX: number, clientY: number, columns = 8, rows = 8): number | null {
  if (rect.width <= 0 || rect.height <= 0) return null;
  const col = Math.floor(((clientX - rect.left) / rect.width) * columns);
  const row = Math.floor(((clientY - rect.top) / rect.height) * rows);
  if (col < 0 || col >= columns || row < 0 || row >= rows) return null;
  return row * columns + col;
}

/** A point on screen in the scene's own units (`width` by `height`, square when no height), clamped to the board. */
export function toScene(rect: BoardRect, clientX: number, clientY: number, width: number, height = width): { x: number; y: number } {
  const clamp = (v: number, max: number) => Math.max(0, Math.min(max, v));
  return {
    x: clamp(((clientX - rect.left) / rect.width) * width, width),
    y: clamp(((clientY - rect.top) / rect.height) * height, height),
  };
}
