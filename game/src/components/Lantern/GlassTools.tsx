import type { CSSProperties, ReactNode } from 'react';

// The lantern itself supplies the light ground. Nearly black leading, a cool
// shadow, two vitreous reds and a limited range of opaque metal leaf on top.
export const ink = '#1c1124',
  shade = '#3b2543',
  brass = '#d18a45',
  gold = '#ffce6b',
  white = '#fff1bb',
  red = '#da2039',
  wine = '#870d31',
  sea = '#168283',
  tide = '#135066',
  mint = '#85e8ba',
  blue = '#353067';

export type Beat = 0 | 1 | 2;
export type Frame = { beat: Beat };
export const count = (n: number) => Array.from({ length: n }, (_, i) => i);

// Interpolate between held poses, including when the film is advanced by
// hand. Keep the same function list across poses for pivoted rotations.
export function Move({
  children,
  x = 0,
  y = 0,
  angle = 0,
  size = 1,
  opacity = 1,
  delay = 0,
  sx = size,
  sy = size,
  timing,
  joint,
}: {
  children: ReactNode;
  x?: number;
  y?: number;
  angle?: number;
  size?: number;
  opacity?: number;
  delay?: number;
  sx?: number;
  sy?: number;
  timing?: string;
  joint?: 'toe' | 'heel' | 'body' | 'head' | 'wing' | 'tail';
}) {
  const style: CSSProperties = {
    transform: `translate(${x}px, ${y}px) rotate(${angle}deg) scale(${sx}, ${sy})`,
    opacity,
    transitionDelay: delay ? delay + 'ms' : undefined,
    transitionTimingFunction: timing,
  };
  return (
    <g className="vit-action" data-vit-joint={joint} style={style}>
      {children}
    </g>
  );
}

export function Star({
  x,
  y,
  size = 10,
  color = white,
  delay = 0,
}: {
  x: number;
  y: number;
  size?: number;
  color?: string;
  delay?: number;
}) {
  return (
    <g transform={`translate(${x} ${y}) scale(${size / 10})`}>
      <path
        className="vit-star"
        style={{ animationDelay: -delay + 'ms' }}
        fill={color}
        d="M0-12Q1-1 9 0Q1 1 0 12Q-1 1-9 0Q-1-1 0-12"
      />
    </g>
  );
}

export function Rays({
  n = 18,
  from = 38,
  to = 68,
  color = white,
}: {
  n?: number;
  from?: number;
  to?: number;
  color?: string;
}) {
  return (
    <g fill={color}>
      {count(n).map((i) => (
        <path
          key={i}
          transform={`rotate(${(i * 360) / n})`}
          d={`M-3 -${from}L0 -${i % 2 ? (to + from) / 2 : to}L3 -${from}L0 -${from - 7}Z`}
        />
      ))}
    </g>
  );
}

export function Crown() {
  return (
    <g stroke={ink} strokeWidth={4} strokeLinejoin="round" fill={ink}>
      <path d="M-37 2L-52-52L-27-32L-24-66L-12-46L0-84L14-46L25-68L29-33L53-56L36 2Q-1-12-37 2Z" />
      <path
        d="M-39-16L-50-48L-26-27L-24-61L-17-30L0-73L17-30L25-60L28-28L50-52L38-16Q-1-30-39-16Z"
        fill={gold}
        strokeWidth={2}
      />
      <path d="M-35-19L-43-34L-28-21L-19-26L0-63L19-26L26-21L44-38L36-18Q0-30-35-19Z" />
      <path d="M-37-8Q0-22 37-8" fill="none" stroke={gold} strokeWidth={4} />
      <path d="M0-52L10-34L0-20L-10-34Z" fill={red} stroke={gold} strokeWidth={3} />
      <path d="M0-45L-6-35L0-30Z" fill={white} stroke="none" />
      {[-30, 30].map((x) => (
        <circle key={x} cx={x} cy="-12" r="5" fill={red} strokeWidth={2} />
      ))}
      <circle cy="-84" r="5" fill={gold} strokeWidth={3} />
    </g>
  );
}

export function Helmet() {
  return (
    <g stroke={ink} strokeWidth={5} fill={shade}>
      <path d="M7-54Q-12-99-60-76Q-86-65-93-18Q-79-36-66-37L-77-22Q-31-67 0-47Z" fill={wine} />
      <path d="M-78-49Q-55-87-15-66Q-52-74-78-49" fill={red} stroke="none" />
      <path d="M-62 21Q-55-3-51-21C-39-75 44-69 52-8L66-3L67 7Q20-7 0 2L-24 27Z" />
      <path d="M-49-12Q-32-73 24-44Q-20-47-28-15Z" fill={brass} stroke="none" />
      <path d="M1-57Q22-30 19-5L33-4Q30-40 1-57Z" fill={gold} stroke="none" />
      <path d="M-57 1Q-1-21 62-4L65 5Q1-8-61 13Z" fill={brass} strokeWidth={3} />
      <path d="M-43-25L-26-15L-21 22L-35 38L-51 18Z" fill={ink} />
      <path d="M-41-11L-32-6L-30 17L-35 25L-43 14Z" fill={gold} stroke="none" />
      <circle cx="-7" cy="-5" r="4" fill={white} strokeWidth={2} />
    </g>
  );
}

// The little chair recurs like a maker's mark until the last slide.
export function Chair({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} stroke={ink} strokeWidth="9" fill="none">
      <path d="M-28 0L-36-80M20 0L29-80M-28-30Q0-35 26-30M-36-75Q-4-98 29-75M-33-56L24-56" />
      <path d="M-37-35H30L45-20H-17Z" fill={brass} strokeWidth="6" />
      <path d="M-15-18L-12 10M40-18L43 10" />
      <path d="M25-76Q42-72 32-59Q28-49 55-43L46-37L59-28Q32-31 25-66Z" fill={red} strokeWidth={3} />
    </g>
  );
}
