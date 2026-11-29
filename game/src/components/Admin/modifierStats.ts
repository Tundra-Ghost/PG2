/** The admin modifier stats as the server sends them (#248). */
export interface ModifierRow {
  id: string;
  games: number;
  wins: number;
  draws: number;
  losses: number;
  winRate: number | null;
  pickRate: number;
  flagged: boolean;
}

export interface ModifierStatsSummary {
  games: number;
  drafts: number;
  averagePlies: number | null;
  random: { random: number; hand: number; weeks: { week: string; random: number; hand: number }[] };
  modifiers: ModifierRow[];
  minGamesForFlag: number;
}

export type SortKey = 'name' | 'games' | 'winRate' | 'pickRate';

/** Sorts rows for the table. Names sort A to Z; numbers sort high to low. Ties fall back to the name. */
export function sortRows(rows: ModifierRow[], key: SortKey, nameOf: (id: string) => string, descending = key !== 'name'): ModifierRow[] {
  const value = (row: ModifierRow): number | string =>
    key === 'name' ? nameOf(row.id) : key === 'winRate' ? (row.winRate ?? -1) : row[key];
  return [...rows].sort((a, b) => {
    const va = value(a);
    const vb = value(b);
    const order = typeof va === 'string' ? va.localeCompare(vb as string) : va - (vb as number);
    return (descending ? -order : order) || nameOf(a.id).localeCompare(nameOf(b.id));
  });
}

export function percent(value: number | null): string {
  return value === null ? '–' : `${Math.round(value * 100)}%`;
}
