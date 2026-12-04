import type { Color, OnlineDraft } from '@pigeon-chess/game-core';

export interface DraftView {
  myPicks: string[];
  theirPicks: string[];
  turn: 'player' | 'opponent' | 'done';
  iAmDone: boolean;
  theyAreDone: boolean;
  iAmRandom: boolean;
  theyAreRandom: boolean;
  /** A Ranked room: cards kept out of Ranked are not offered. */
  ranked: boolean;
}

/** The server's draft from one player's side of the table. */
export function draftViewFor(draft: OnlineDraft, myColor: Color): DraftView {
  const theirColor: Color = myColor === 'white' ? 'black' : 'white';
  return {
    myPicks: draft.picks[myColor],
    theirPicks: draft.picks[theirColor],
    turn: draft.turn === null ? 'done' : draft.turn === myColor ? 'player' : 'opponent',
    iAmDone: draft.done[myColor],
    theyAreDone: draft.done[theirColor],
    iAmRandom: draft.random?.[myColor] ?? false,
    theyAreRandom: draft.random?.[theirColor] ?? false,
    ranked: draft.ranked === true,
  };
}

/** The opponent's ready state on the online draft screen, in player words. */
export function opponentDraftStatus(view: { turn: DraftView['turn']; theyAreDone: boolean; opponent: { away: boolean } }): string {
  if (view.opponent.away) return 'Away';
  if (view.theyAreDone || view.turn === 'done') return 'Ready';
  if (view.turn === 'opponent') return 'Picking';
  return 'Waiting on you';
}
