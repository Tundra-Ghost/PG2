/**
 * Can this browser draw the 3D board? Checked once, with a throwaway canvas, before any
 * three.js code loads: a renderer made without WebGL logs errors (#936), and the
 * Settings switch needs to know too. Kept out of Board3D so the menu never loads three.js.
 */
let known: boolean | null = null;

export function webglAvailable(): boolean {
  if (known !== null) return known;
  known = probe();
  return known;
}

function probe(): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    const gl = (canvas.getContext('webgl2') ?? canvas.getContext('webgl')) as WebGLRenderingContext | null;
    if (!gl) return false;
    // Give the context back at once: browsers allow only a few at a time.
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return true;
  } catch {
    return false;
  }
}

/** Tests: forget the answer, or set one. */
export function setWebglForTests(value: boolean | null): void {
  known = value;
}
