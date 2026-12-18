import type { Color } from '@pigeon-chess/game-core';

export interface LedgerItem {
  key: string;
  kind: 'move' | 'chat' | 'event';
  color?: Color;
  ply?: number;
}

/**
 * Adjacent White/Black moves share a line. An event between moves stays
 * between them. An extra turn or skipped seat gets a separate line too.
 * The input is already redacted and sorted by the match's display order.
 */
export function scoresheet<T extends LedgerItem>(entries: T[]) {
  const rows: { key: string; entry: T; reply?: T; number?: number }[] = [];
  let number = 1;
  for (const entry of entries) {
    const last = rows.at(-1);
    if (entry.kind !== 'move') {
      rows.push({ key: entry.key, entry });
      continue;
    }
    if (
      entry.color === 'black' &&
      last?.entry.color === 'white' &&
      !last.reply &&
      entry.ply !== undefined &&
      last.entry.ply === entry.ply - 1
    )
      last.reply = entry;
    else rows.push({ key: entry.key, entry, number });
    if (entry.color === 'black') number++;
  }
  return rows;
}
