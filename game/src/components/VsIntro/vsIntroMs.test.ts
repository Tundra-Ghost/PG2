import { afterEach, describe, expect, it, vi } from 'vitest';

let calm = false;
let scale = 1;
vi.mock('../../settings', async importOriginal => ({ ...(await importOriginal<object>()), prefersCalm: () => calm, motionScale: () => scale }));
const { VS_INTRO_MS, vsIntroMs } = await import('./VsIntro');

describe('how long the vs-screen stays up', () => {
  afterEach(() => { calm = false; scale = 1; });

  it('follows Animation Speed', () => {
    expect(vsIntroMs()).toBe(VS_INTRO_MS);
    scale = 0.6;
    expect(vsIntroMs()).toBeCloseTo(720);
    scale = 1.4;
    expect(vsIntroMs()).toBeCloseTo(1680);
  });

  it('is nothing under Reduce Motion, where it never opens', () => {
    calm = true;
    expect(vsIntroMs()).toBe(0);
  });
});
