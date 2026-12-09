/**
 * Can this device draw the 3D board? Checked once, without three.js (so Settings and the
 * board can ask without loading it), and without the console errors three.js logs when
 * WebGL is off (#936).
 */
let cached: boolean | null = null;

export function webglAvailable(): boolean {
  if (cached !== null) return cached;
  try {
    const canvas = document.createElement('canvas');
    const gl = (canvas.getContext('webgl2') ?? canvas.getContext('webgl')) as WebGLRenderingContext | null;
    cached = gl !== null;
    // Free the test context now: browsers allow only a few at a time.
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
  } catch {
    cached = false;
  }
  return cached;
}

/** Tests only: forget the cached answer. */
export function resetWebglCheck(): void {
  cached = null;
}
