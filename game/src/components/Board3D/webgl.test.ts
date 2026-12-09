import { afterEach, describe, expect, it, vi } from 'vitest';
import { setWebglForTests, webglAvailable } from './webgl';

afterEach(() => {
  setWebglForTests(null);
  vi.unstubAllGlobals();
});

function stubCanvas(context: object | null, calls: string[] = []) {
  vi.stubGlobal('document', {
    createElement: () => ({
      getContext: (kind: string) => {
        calls.push(kind);
        return context;
      },
    }),
  });
  return calls;
}

describe('webglAvailable (#936)', () => {
  it('is false without WebGL, with no error thrown', () => {
    stubCanvas(null);
    expect(webglAvailable()).toBe(false);
  });

  it('is true with WebGL, and gives the test context back', () => {
    let lost = false;
    stubCanvas({ getExtension: () => ({ loseContext: () => { lost = true; } }) });
    expect(webglAvailable()).toBe(true);
    expect(lost).toBe(true);
  });

  it('asks once per page', () => {
    const calls = stubCanvas(null);
    webglAvailable();
    webglAvailable();
    expect(calls).toEqual(['webgl2', 'webgl']);
  });

  it('a browser that throws counts as no WebGL', () => {
    vi.stubGlobal('document', { createElement: () => { throw new Error('blocked'); } });
    expect(webglAvailable()).toBe(false);
  });

  it('is false with no document (server, tests)', () => {
    expect(webglAvailable()).toBe(false);
  });
});
