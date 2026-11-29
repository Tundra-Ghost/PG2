import type { AchievementCategory } from '../../gameCoreLite';

/**
 * One line icon per section (#275), 24x24, in the same style as the modifier
 * icons (stroke currentColor, round caps). The graphic artist may refine them.
 */
const PATHS: Record<AchievementCategory, string[]> = {
  // A pigeon in flight.
  starter: ['M3 14c3-1 5-4 6-7 1 3 3 5 6 5l6-2-3 4c-2 3-6 5-10 5-2 0-4-1-5-5z', 'M15 12l2 4'],
  // A knight's head.
  skill: ['M7 20h10', 'M8 20c0-4 2-6 1-9l-3 1 1-4 4-3c4 0 6 3 6 8v7', 'M12 8h.01'],
  // A card with a star.
  modifier: ['M6 3h12v18H6z', 'M12 8l1.2 2.6 2.8.3-2.1 1.9.6 2.8-2.5-1.5-2.5 1.5.6-2.8-2.1-1.9 2.8-.3z'],
  // A robot head.
  bot: ['M5 9h14v10H5z', 'M12 5v4', 'M12 4h.01', 'M9 13h.01', 'M15 13h.01', 'M9 16h6'],
  // A globe.
  online: ['M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z', 'M3 12h18', 'M12 3c3 3 3 15 0 18', 'M12 3c-3 3-3 15 0 18'],
  // A stopwatch.
  clock: ['M12 22a8 8 0 1 0 0-16 8 8 0 0 0 0 16z', 'M12 14V10', 'M10 2h4', 'M12 2v4'],
  // Two birds side by side.
  social: ['M3 15c2-1 3-3 4-5 1 2 2 3 4 3', 'M13 15c2-1 3-3 4-5 1 2 2 3 4 3', 'M4 19h16'],
  // An hourglass.
  coming: ['M7 3h10', 'M7 21h10', 'M8 3c0 5 8 5 8 9s-8 4-8 9', 'M16 3c0 5-8 5-8 9s8 4 8 9'],
};

export default function AchievementIcon({ category, size = 24 }: { category: AchievementCategory; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {PATHS[category].map(d => (
        <path key={d} d={d} />
      ))}
    </svg>
  );
}
