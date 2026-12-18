import { radius, polar } from './GlassCuts';

export interface GlassProps {
  lit: number;
  pulse?: number;
  progress?: number;
  calm: boolean;
}
function unit(t: number) {
  return Math.min(1, Math.max(0, t));
}
function ease(start: number, end: number, t: number) {
  const d = unit((t - start) / (end - start));
  return d * d * (3 - 2 * d);
}

/** Time comes from the score. A late mount or a seek must never restart the aria. */
export function score({ lit, pulse, progress, calm }: GlassProps) {
  const t = 12 * unit(progress ?? 0);
  const tilt = calm ? 0 : Math.sin((Math.PI * t) / 12) ** 2;
  const dawn = ease(9.4, 11.25, t);
  const fan = calm ? 0 : ease(4.9, 6.6, t) * (1 - ease(9, 10.45, t));
  const orbit = calm ? 0 : ease(3, 10.33, t);
  const lift = calm ? 0 : ease(2.8, 6, t) * (1 - ease(9.05, 11.3, t));
  return {
    t,
    dawn,
    tilt,
    fan,
    orbit,
    lift,
    calm,
    petals: Array.from({ length: 6 }, (_, i) => {
      const active = pulse === i;
      const restored = lit > i;
      const [x, y] = polar(i * 60, radius);
      return { i, x, y, active, restored, shine: active ? 1 : restored ? 0.48 : 0.08 };
    }),
  };
}
export type Arrangement = ReturnType<typeof score>;
