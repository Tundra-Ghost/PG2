import { afterEach, describe, expect, it, vi } from 'vitest';
import { resetWebglCheck, webglAvailable } from './webgl';

const fakeCanvas = (contexts: Record<string, unknown>) => ({ getContext: (kind: string) => contexts[kind] ?? null });

describe('webglAvailable (#936)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    resetWebglCheck();
  });

  it('is false when the browser gives no WebGL context, and asks only once', () => {
    const createElement = vi.fn(() => fakeCanvas({}));
    vi.stubGlobal('document', { createElement });
    expect(webglAvailable()).toBe(false);
    expect(webglAvailable()).toBe(false);
    expect(createElement).toHaveBeenCalledTimes(1);
  });

  it('is true with WebGL 2 or WebGL 1, and frees the test context', () => {
    const loseContext = vi.fn();
    vi.stubGlobal('document', { createElement: () => fakeCanvas({ webgl: { getExtension: () => ({ loseContext }) } }) });
    expect(webglAvailable()).toBe(true);
    expect(loseContext).toHaveBeenCalled();
  });

  it('is false when asking throws', () => {
    vi.stubGlobal('document', { createElement: () => { throw new Error('no canvas'); } });
    expect(webglAvailable()).toBe(false);
  });
});
