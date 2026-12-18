import type { LocalProfile, MatchMode, MatchRecord, MatchResult } from '../../profile';
import type { Archive } from '../Roost/archive';

const count = (n: unknown): n is number => Number.isSafeInteger(n) && Number(n) >= 0;
export type City = {
  wins: number;
  best: number;
  clears: number;
  campaign?: { wins: number; status: string };
};

// A read-only projection of the Roost library. Loading the campaign engine
// here would bring the battle rules into the preloaded profile chunk.
export function cityFromArchive(raw: string | null): City | null {
  if (!raw) return null;
  try {
    const archive = JSON.parse(raw) as Partial<Archive>;
    if (archive.version !== undefined && ![1, 2].includes(archive.version)) return null;
    const meta = archive.meta;
    if (
      !meta ||
      !archive.slots ||
      typeof archive.slots !== 'object' ||
      Array.isArray(archive.slots) ||
      !Array.isArray(meta.roster) ||
      !meta.roster.includes(0)
    )
      return null;
    const { wins, best, clears } = meta;
    if (!count(wins) || !count(best) || !count(clears)) return null;
    const run = archive.slots.campaign;
    const city: City = { wins, best, clears };
    if (
      run?.mode === 'campaign' &&
      count(run.wins) &&
      run.wins <= 60 &&
      typeof run.phase === 'string' &&
      (run.phase !== 'victory' || run.wins === 60)
    ) {
      const status =
        run.phase === 'victory'
          ? 'Campaign won'
          : run.phase === 'defeated'
            ? 'Campaign ended'
            : 'Saved campaign';
      city.campaign = { wins: run.wins, status };
    }
    return city.campaign || wins || clears || best ? city : null;
  } catch {
    return null;
  }
}

export function localCity() {
  try {
    return cityFromArchive(localStorage.getItem('pigeon-chess:roost:1'));
  } catch {
    return null;
  }
}

// An account can finish loading while the player is editing. Rebase on it
// when the editable details change, but retain drafts across rating updates.
export function fieldsChanged(a: LocalProfile, b: LocalProfile) {
  return (
    a.createdAt !== b.createdAt ||
    a.displayName !== b.displayName ||
    a.motto !== b.motto ||
    a.region !== b.region ||
    a.country !== b.country ||
    a.selectedTitleId !== b.selectedTitleId
  );
}

export function staleProfile(profile: LocalProfile) {
  const data = localStorage.getItem('pg2-profile');
  if (!data) return false;
  const saved = JSON.parse(data) as Partial<LocalProfile>;
  return (
    (saved.createdAt !== undefined && saved.createdAt !== profile.createdAt) ||
    (saved.updatedAt !== undefined && saved.updatedAt !== profile.updatedAt)
  );
}

export const gameLabels: Record<MatchMode, string> = {
  quick: 'Quick play',
  story: 'Tower Story',
  online: 'Online',
};
export const resultLabels: Record<MatchResult, string> = { win: 'Win', loss: 'Loss', draw: 'Draw' };
export type HistoryFilters = { mode: MatchMode | 'all'; result: MatchResult | 'all' };
export function visibleMatches(games: readonly MatchRecord[], { mode, result }: HistoryFilters) {
  return games.filter(
    game => (mode === 'all' || mode === game.mode) && (result === 'all' || result === game.result),
  );
}
