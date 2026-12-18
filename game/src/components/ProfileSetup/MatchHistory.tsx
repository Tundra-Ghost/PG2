import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import type { MatchMode, MatchRecord, MatchResult } from '../../profile';
import { ALL_MODIFIERS } from '../../gameCoreLite';
import { playClick } from '../../sound';
import { Picker } from '../ParkUI/Picker';
import { ParkEmpty } from '../ParkUI/ParkUI';
import { gameLabels, resultLabels, visibleMatches, type HistoryFilters } from './profileReview';
import s from './ProfileSetup.module.css';

const page = 8;
const modes = (Object.keys(gameLabels) as MatchMode[]).map(value => ({ value, label: gameLabels[value] }));
const results = (Object.keys(resultLabels) as MatchResult[]).map(value => ({
  value,
  label: resultLabels[value],
}));
const clear: HistoryFilters = { mode: 'all', result: 'all' };
const reasons: Record<MatchRecord['outcome'], string> = {
  resigned: 'Resignation',
  abandoned: 'Abandoned',
  checkmate: 'Checkmate',
  draw: 'Draw',
  timeout: 'Time',
};
const titleFor = (id: string) => ALL_MODIFIERS.find(card => card.id === id)?.name ?? id;

export function MatchHistory({
  games,
  mine,
  hasCity,
}: {
  games: MatchRecord[];
  mine: boolean;
  hasCity: boolean;
}) {
  const [filters, choose] = useState(clear);
  const [limit, show] = useState(page);
  const list = useRef<HTMLDivElement>(null);
  const group = useRef<HTMLDivElement>(null);
  const matches = visibleMatches(games, filters);
  const remaining = Math.max(matches.length - limit, 0);
  const change = (next: HistoryFilters) => {
    choose(next);
    show(page);
  };
  function reset() {
    playClick();
    flushSync(() => change(clear));
    group.current?.querySelector('button')?.focus();
  }
  function more() {
    playClick();
    flushSync(() => show(limit + page));
    // The old More button just moved by eight cards, or disappeared entirely.
    // Put the next match where it was, including for keyboard users.
    const next = list.current?.children[limit] as HTMLElement | undefined;
    next?.focus({ preventScroll: true });
    next?.scrollIntoView?.({ block: 'nearest' });
  }
  if (!games.length)
    return (
      <ParkEmpty>
        {!mine
          ? 'No recorded matches yet.'
          : hasCity
            ? 'No classic matches yet. Your Rule the Roost progress is under Stats.'
            : 'Finished Quick play, Tower Story and online matches appear here.'}
      </ParkEmpty>
    );
  const filtered = filters.mode !== 'all' || filters.result !== 'all';
  return (
    <section className={s.historySection} aria-label="Match history">
      <div className={s.historyFilters} ref={group}>
        <Picker<HistoryFilters['mode']>
          label="Game mode"
          value={filters.mode}
          options={[
            { value: 'all', label: 'All modes' },
            ...modes.filter(opt => games.some(game => game.mode === opt.value)),
          ]}
          onChange={mode => change({ ...filters, mode })}
        />
        <Picker<HistoryFilters['result']>
          label="Result"
          value={filters.result}
          options={[{ value: 'all', label: 'All results' }, ...results]}
          onChange={result => change({ ...filters, result })}
        />
      </div>
      <div className={s.historySummary}>
        <span role="status">
          {matches.length === 0
            ? 'No matches with these filters.'
            : Math.min(limit, matches.length) +
              ' of ' +
              matches.length +
              (matches.length === 1 ? ' match' : ' matches') +
              ' · Latest first'}
        </span>
        {filtered && (
          <button type="button" onClick={reset}>
            Clear filters
          </button>
        )}
      </div>
      <div className={s.historyList} ref={list}>
        {matches.slice(0, limit).map((match, i) => {
          const date = new Date(match.playedAt);
          return (
            <article tabIndex={-1} key={match.id + i} className={s.historyCard} data-result={match.result}>
              <div className={s.historyTop}>
                <strong className={s.historyResult}>{resultLabels[match.result] ?? 'Finished'}</strong>
                <span className={s.opponent}>{match.opponentName || 'Opponent'}</span>
                <time className={s.historyMeta}>
                  {Number.isFinite(date.valueOf())
                    ? date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
                    : ''}
                </time>
              </div>
              <div className={s.historyBody}>
                <span>{gameLabels[match.mode] ?? 'Match'}</span>
                {match.outcome !== 'draw' && <span>{reasons[match.outcome]}</span>}
                <span>
                  {match.moveCount} {match.moveCount === 1 ? 'move' : 'moves'}
                </span>
              </div>
              {match.draftedModifierIds.length > 0 && (
                <div className={s.historyModifiers} aria-label="Drafted cards">
                  {match.draftedModifierIds.map((id, n) => (
                    <span className={s.chip} key={id + n}>
                      {titleFor(id)}
                    </span>
                  ))}
                </div>
              )}
            </article>
          );
        })}
      </div>
      {remaining > 0 && (
        <button type="button" className={s.secondaryBtn} onClick={more}>
          Show {Math.min(page, remaining)} more
        </button>
      )}
    </section>
  );
}
