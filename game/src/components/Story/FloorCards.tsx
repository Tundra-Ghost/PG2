/** One opponent's card names, shown under a floor whose nodes are too narrow for them. */
export interface FloorCardsEntry {
  id: string;
  who: string;
  cards: string;
}

/** Floors with this many nodes show card names on lines under the floor, not in the nodes. */
export const NARROW_FLOOR = 3;

/**
 * The card names of a three-node floor, one line per opponent, under its nodes: at 360 px those
 * nodes are too narrow for long names ("Recalculating…") at a readable size. Each node's
 * aria-label already reads its cards, so these lines are for the eye only.
 */
export default function FloorCards({ entries, className, whoClassName }: { entries: FloorCardsEntry[]; className: string; whoClassName: string }) {
  if (entries.length === 0) return null;
  return (
    <ul className={className} aria-hidden="true" data-floor-cards="">
      {entries.map(entry => (
        <li key={entry.id}>
          <span className={whoClassName}>{entry.who}:</span> {entry.cards}
        </li>
      ))}
    </ul>
  );
}
