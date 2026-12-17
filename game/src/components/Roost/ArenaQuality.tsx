import { useSyncExternalStore } from 'react';

export const levels = ['Auto', 'Battery', 'Balanced', 'Ultra'] as const;
export type Quality = (typeof levels)[number];
export type Detail = Exclude<Quality, 'Auto'>;
const key = 'pg2-roost-quality';
const eventName = 'pg2-roost-renderer';
let sessionChoice: Quality | undefined;

export function preference(): Quality {
  if (sessionChoice) return sessionChoice;
  try {
    const raw = localStorage.getItem(key);
    return levels.find((q) => q === raw) ?? 'Auto';
  } catch {
    return 'Auto';
  }
}
export function qualityListener(cb: () => void) {
  window.addEventListener(eventName, cb);
  return () => window.removeEventListener(eventName, cb);
}
function choose(value: Quality) {
  sessionChoice = value;
  try {
    localStorage.setItem(key, value);
  } catch {
    /* Session-only in private storage. */
  }
  window.dispatchEvent(new Event(eventName));
}
export function ArenaQuality() {
  const q = useSyncExternalStore(qualityListener, preference, () => 'Auto' as Quality);
  return (
    <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
      3D quality
      <select aria-label="3D quality" value={q} onChange={(e) => choose(e.target.value as Quality)}>
        {levels.map((option) => (
          <option key={option}>{option}</option>
        ))}
      </select>
    </label>
  );
}

// Limit both pixel count and the cost of idle frames. A sustained slow batch of
// active animation frames demotes Auto, never an explicitly chosen preset.
export const profiles = {
  Battery: { dpr: 1, width: 950, height: 880, ppu: 94, fps: 0, shadows: false, count: 0 },
  Balanced: { dpr: 1.5, width: 1420, height: 1120, ppu: 136, fps: 22, shadows: false, count: 43 },
  Ultra: { dpr: 2, width: 2200, height: 1820, ppu: 180, fps: 36, shadows: true, count: 96 },
};
export function autoDetail(software: boolean, cores: number, memory: number): Detail {
  if (software || cores <= 2 || memory <= 2) return 'Battery';
  return cores >= 8 && memory >= 8 ? 'Ultra' : 'Balanced';
}
export function hardwareDetail(context?: WebGLRenderingContext | WebGL2RenderingContext): Detail {
  const ext = context?.getExtension('WEBGL_debug_renderer_info');
  const software = !!ext && /swiftshader|llvmpipe/i.test(context?.getParameter(ext.UNMASKED_RENDERER_WEBGL));
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 4;
  return autoDetail(software, navigator.hardwareConcurrency || 4, memory);
}
export function monitor(initial: Detail) {
  let level = initial,
    delayed = 0;
  return {
    detail: () => level,
    sample(elapsed: number) {
      if (elapsed >= 500 || elapsed <= 0 || level === 'Battery') return false;
      delayed = Math.max(0, delayed + (elapsed > (level === 'Ultra' ? 36 : 65) ? 1 : -1));
      if (delayed < 8) return false;
      level = level === 'Ultra' ? 'Balanced' : 'Battery';
      delayed = 0;
      return true;
    },
  };
}
