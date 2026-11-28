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

/** The board cell (0 to 63, in screen order, top-left first) under a point, or null off the board. */
export function cellAt(rect: BoardRect, clientX: number, clientY: number): number | null {
  if (rect.width <= 0 || rect.height <= 0) return null;
  const col = Math.floor(((clientX - rect.left) / rect.width) * 8);
  const row = Math.floor(((clientY - rect.top) / rect.height) * 8);
  if (col < 0 || col > 7 || row < 0 || row > 7) return null;
  return row * 8 + col;
}

/** A point on screen in the scene's own units (`size` wide), clamped to the board. */
export function toScene(rect: BoardRect, clientX: number, clientY: number, size: number): { x: number; y: number } {
  const clamp = (v: number) => Math.max(0, Math.min(size, v));
  return {
    x: clamp(((clientX - rect.left) / rect.width) * size),
    y: clamp(((clientY - rect.top) / rect.height) * size),
  };
}
