import type { AchievementCategory } from '../../gameCoreLite';

/**
 * One line icon per section (#275), drawn on a 24x24 grid so the 2px stroke
 * stays crisp at the 18 to 22px sizes the list, tracker and popup use. Same
 * language as the modifier icons: currentColor strokes, round caps and joins,
 * a filled dot or shape for the focal point, and a thin stroke for detail.
 */
type Part = { d: string; kind?: 'dot' | 'fill' | 'thin' };

const ICONS: Record<AchievementCategory, Part[]> = {
  // A perched pigeon: first steps.
  starter: [
    { d: 'M15 4.5a3 3 0 1 0 0 6 3 3 0 0 0 0-6z' },
    { d: 'M17.9 6.8l2.6.9-2.4 1' },
    { d: 'M12.4 9.8C8 10.6 4.6 13.4 3.5 17h7.5c4 0 6.8-2.5 6.6-6.4' },
    { d: 'M8.5 14.2c2 0 3.8-.8 5-2.4', kind: 'thin' },
    { d: 'M9 17v3M12.5 17v3' },
    { d: 'M14.8 7.3h.01', kind: 'dot' },
  ],
  // A knight: chess skill.
  skill: [
    { d: 'M6 21h12' },
    { d: 'M8 21v-1.5c0-2.5 2-4 3-6.5l-3.2 1.2-1.3-2.2 4-5L10 4.5 13 5c4 .8 6 4.2 5.5 9L18 21' },
    { d: 'M13.2 8.8h.01', kind: 'dot' },
  ],
  // A modifier card with a star.
  modifier: [
    { d: 'M7 3h10a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z' },
    { d: 'M12 7.5l1.3 2.7 2.9.4-2.1 2 .5 2.9L12 14.1l-2.6 1.4.5-2.9-2.1-2 2.9-.4z', kind: 'fill' },
  ],
  // A robot head: games against the bot.
  bot: [
    { d: 'M6 9h12a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1z' },
    { d: 'M12 5.5V9' },
    { d: 'M12 4.2h.01', kind: 'dot' },
    { d: 'M9.3 13.5h.01', kind: 'dot' },
    { d: 'M14.7 13.5h.01', kind: 'dot' },
    { d: 'M9.5 17h5' },
    { d: 'M2.5 13v3M21.5 13v3' },
  ],
  // A globe: online play.
  online: [
    { d: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z' },
    { d: 'M3.5 9h17M3.5 15h17' },
    { d: 'M12 3c-2.6 2.5-3.8 5.5-3.8 9s1.2 6.5 3.8 9c2.6-2.5 3.8-5.5 3.8-9S14.6 5.5 12 3z' },
  ],
  // A stopwatch: timed games.
  clock: [
    { d: 'M12 21.5a7.5 7.5 0 1 0 0-15 7.5 7.5 0 0 0 0 15z' },
    { d: 'M10 2.5h4M12 2.5v4' },
    { d: 'M18.2 6.8l1.3-1.3' },
    { d: 'M12 14l3-3' },
    { d: 'M12 14h.01', kind: 'dot' },
  ],
  // Two players: friends and sharing.
  social: [
    { d: 'M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6z' },
    { d: 'M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6' },
    { d: 'M16 5.2a3 3 0 0 1 0 5.6' },
    { d: 'M18 14.4c1.8 1 3 3 3 5.6' },
  ],
  // A card with a star: Mastery.
  mastery: [
    { d: 'M6 3h12v18H6z' },
    { d: 'M12 8.5l1.2 2.4 2.6.4-1.9 1.8.5 2.6-2.4-1.3-2.4 1.3.5-2.6-1.9-1.8 2.6-.4z', kind: 'fill' },
    { d: 'M8.5 5.5h2', kind: 'thin' },
  ],
  // An open scrapbook: Collection.
  collection: [
    { d: 'M3 5c3-1 6-1 9 1v14c-3-2-6-2-9-1z' },
    { d: 'M21 5c-3-1-6-1-9 1v14c3-2 6-2 9-1z' },
    { d: 'M15 9.5h3M15 12.5h3', kind: 'thin' },
    { d: 'M7 10h.01', kind: 'dot' },
  ],
  // An hourglass with sand settled: coming soon.
  coming: [
    { d: 'M6 3h12M6 21h12' },
    { d: 'M7.5 3c0 4.5 4.5 5.5 4.5 9s-4.5 4.5-4.5 9M16.5 3c0 4.5-4.5 5.5-4.5 9s4.5 4.5 4.5 9' },
    { d: 'M9 20.3c.8-1.8 2-2.5 3-2.5s2.2.7 3 2.5z', kind: 'fill' },
    { d: 'M10.2 7.5h3.6', kind: 'thin' },
  ],
};

function partProps(kind: Part['kind']) {
  if (kind === 'dot') return { strokeWidth: 3 };
  if (kind === 'fill') return { fill: 'currentColor', strokeWidth: 1 };
  if (kind === 'thin') return { strokeWidth: 1.4 };
  return {};
}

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
      {ICONS[category].map(({ d, kind }) => (
        <path key={d} d={d} {...partProps(kind)} />
      ))}
    </svg>
  );
}
