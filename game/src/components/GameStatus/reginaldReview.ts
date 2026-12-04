import { getWinner, type GameState, type PieceType } from '@pigeon-chess/game-core';

type Side = 'white' | 'black';

/** What Reginald knows about a finished game. All of it comes from the game state. */
export interface GameFacts {
  /** From the player's side. `decided` is a win for someone in a game with no "you" (local play). */
  outcome: 'win' | 'loss' | 'draw' | 'decided';
  /** How it ended. */
  how: 'checkmate' | 'resigned' | 'timeout' | 'draw' | 'other';
  drawReason?: string;
  /** Total half-moves played. */
  plies: number;
  /** The player's queen (or any queen, with no "you") was taken. */
  queenLost: boolean;
  /** Won after being 5 or more points down. */
  comeback: boolean;
  /** Lost or drew after being 5 or more points up. */
  threwLead: boolean;
  /** A clock ran out, or a move was forced by the clock. */
  timeTrouble: boolean;
  modifierCount: number;
  promoted: boolean;
  /** 2v1: a promotion brought a partner back. */
  revived: boolean;
  /** A story boss match. */
  boss: boolean;
}

const VALUE: Partial<Record<PieceType, number>> = { pawn: 1, knight: 3, bishop: 3, rook: 5, queen: 9 };

/** Reads the facts of a finished game from the point of view of `you` (or nobody). */
export function gameFacts(state: GameState, you?: Side, extra: { boss?: boolean } = {}): GameFacts | null {
  const winner = getWinner(state);
  if (!winner) return null;
  const outcome: GameFacts['outcome'] =
    winner === 'draw' ? 'draw' : !you ? 'decided' : winner === you ? 'win' : 'loss';
  const how: GameFacts['how'] =
    winner === 'draw'
      ? 'draw'
      // The streak payoff ends the game as a resignation in the rules, but nobody gave up.
      : state.streak?.calledBy
        ? 'other'
        : state.status === 'checkmate' || state.status === 'timeout' || state.status === 'resigned'
        ? state.status
        : 'other';

  // Material swing, from the player's side (white's with no "you").
  const me = you ?? 'white';
  let balance = 0;
  let prev = 0;
  let low = 0;
  let high = 0;
  let queenLost = false;
  let promoted = false;
  let revived = false;
  let forced = false;
  for (const rec of state.moveHistory) {
    const cap = rec.pieceCaptured;
    if (cap) {
      const v = VALUE[cap.type] ?? 0;
      balance += cap.color === me ? -v : v;
      if (cap.type === 'queen' && (!you || cap.color === you)) queenLost = true;
    }
    if (rec.move.promotion) {
      const v = (VALUE[rec.move.promotion] ?? 0) - 1;
      balance += rec.move.playerColor === me ? v : -v;
      if (!you || rec.move.playerColor === you) promoted = true;
    }
    if (rec.move.revive) revived = true;
    if (rec.move.timedOut) forced = true;
    // A lead or deficit counts only if it lasts through the reply, so a plain trade is not a swing.
    low = Math.min(low, Math.max(prev, balance));
    high = Math.max(high, Math.min(prev, balance));
    prev = balance;
  }
  // Online, secret moves (hidden or masked) hide some captures, so the swing can't be trusted.
  const swingKnown = !state.moveHistory.some(rec => rec.hidden);
  return {
    outcome,
    how,
    drawReason: winner === 'draw' ? state.drawReason ?? 'stalemate' : undefined,
    plies: state.moveHistory.length,
    queenLost,
    comeback: swingKnown && outcome === 'win' && low <= -5,
    threwLead: swingKnown && (outcome === 'loss' || outcome === 'draw') && !!you && high >= 5,
    timeTrouble: state.status === 'timeout' || forced,
    modifierCount: state.activeModifiers.length,
    promoted,
    revived,
    boss: !!extra.boss,
  };
}

/**
 * Reginald Beak's lines, by topic. Dry, never mean to the player, simple
 * sentences. "You" lines only show when there is a "you".
 */
export const LINES: Record<string, string[]> = {
  win: [
    'A win. I have noted it. I note everything.',
    'Competent. I do not say that often. I said it just now.',
    'You won. The board seemed to expect it.',
    'A tidy result. I have seen worse. I have mostly seen worse.',
    'Victory. Please do not let it go to your crest.',
    'Well played. My face will not show it. Trust me.',
    'The other side lost. You were the reason.',
    'A clean finish. I approve, quietly.',
  ],
  loss: [
    'A loss. They happen. This one happened to you.',
    'Not your day. It was someone else’s day.',
    'You lost with dignity. Mostly with dignity.',
    'The result was not kind. The effort was fine.',
    'Defeat builds character. You now have more character.',
    'I have seen grandmasters lose like this. Once.',
    'Chin up. Beak up. Next game.',
    'It did not go well. It went, though.',
  ],
  draw: [
    'A draw. Nobody wins. Nobody has to gloat.',
    'Equal. Perfectly, slightly disappointingly equal.',
    'Half a point each. Share it nicely.',
    'A draw. The board refuses to take sides.',
    'Neither side blinked. I did not blink either.',
  ],
  decided: [
    'A decisive game. One side was pleased about it.',
    'Somebody won. I watched the whole thing.',
    'A result. The flock will talk about it briefly.',
    'One side won. The other side will think about it.',
  ],
  quickWin: [
    'Over before my tea cooled. Efficient.',
    'Short and decisive. Like a good review.',
    'A miniature. I will frame it. A small frame.',
    'That was fast. The opponent barely sat down.',
  ],
  quickLoss: [
    'Brief. Some games are a short story.',
    'Over quickly. At least it did not drag on.',
    'That ended early. You can start the next one sooner.',
  ],
  longGame: [
    'A long game. I have aged. So has the board.',
    'Many moves were made. Some of them were good.',
    'An epic. I will need a second notebook.',
    'Endurance chess. Both sides earned a nap.',
  ],
  queenLost: [
    'The queen went missing. Nobody filed a report.',
    'A queen was lost. Queens are hard to keep.',
    'The queen left early. She had somewhere to be.',
    'Queen lost. A brave decision, if it was a decision.',
    'The queen is gone. The pawns will want answers.',
  ],
  comeback: [
    'Behind, then not behind. A proper comeback.',
    'You were losing. Then you simply stopped losing.',
    'From the gutter to the gold. I am almost moved.',
    'A comeback. I wrote "doomed" earlier. I have crossed it out.',
  ],
  threwLead: [
    'You were well ahead. Then you were not.',
    'A winning position, briefly. Hold on longer next time.',
    'The lead was large. The lead was temporary.',
  ],
  timeWin: [
    'Won on the clock. Time is also a piece.',
    'The clock decided. You were on the right side of it.',
  ],
  timeLoss: [
    'The clock won this one. The clock always plays well.',
    'Out of time. The position was still thinking.',
    'Out of time. The clock is a strict referee.',
  ],
  timeTrouble: [
    'The clock got involved. Clocks love drama.',
    'Some moves were made in a hurry. It showed.',
  ],
  manyMods: [
    'So many modifiers. Chess was in there somewhere.',
    'The rules changed often. The pigeons kept up.',
    'A busy board. I needed a map.',
    'Chaos, carefully drafted. I respect the paperwork.',
  ],
  noMods: [
    'Plain chess. How retro.',
    'No modifiers. Just pigeons and squares. Classic.',
    'Standard rules. I found it very restful.',
  ],
  promoted: [
    'A pawn became something more. They grow up so fast.',
    'Promotion achieved. The pawn will be insufferable now.',
    'A pawn reached the end. It will not stop talking about it.',
  ],
  revived: [
    'A partner came back from the bench. Touching.',
    'Revived by promotion. Teamwork, technically.',
    'Someone was out. Then they were in. Lovely.',
  ],
  bossWin: [
    'The boss is beaten. Tell the tower.',
    'A boss falls. I will update the rankings.',
    'You beat the boss. The boss will want a rematch.',
  ],
  bossLoss: [
    'The boss held. Bosses do that.',
    'The boss won this round. Rounds are not forever.',
    'The tower stands. For now.',
  ],
  stalemate: [
    'Stalemate. Nobody could move. Very relatable.',
    'Stalemate. The king had nowhere to go, and went nowhere.',
  ],
  repetition: [
    'The same position, three times. I checked.',
    'Repetition. A game that liked itself too much.',
  ],
  resigned: [
    'A resignation. A dignified exit. Coats are by the door.',
    'Resigned. Sometimes knowing is the skill.',
  ],
};

function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** The topics that fit these facts, most specific first. */
export function reviewTopics(f: GameFacts): string[] {
  const topics: string[] = [];
  const won = f.outcome === 'win';
  const lost = f.outcome === 'loss';
  if (f.boss && won) topics.push('bossWin');
  if (f.boss && lost) topics.push('bossLoss');
  if (f.revived) topics.push('revived');
  if (f.comeback) topics.push('comeback');
  if (f.threwLead) topics.push('threwLead');
  if (f.how === 'timeout' && won) topics.push('timeWin');
  else if (f.how === 'timeout' && lost) topics.push('timeLoss');
  else if (f.timeTrouble) topics.push('timeTrouble');
  if (f.queenLost) topics.push('queenLost');
  if (f.plies > 0 && f.plies <= 24 && won) topics.push('quickWin');
  if (f.plies > 0 && f.plies <= 24 && lost) topics.push('quickLoss');
  if (f.plies >= 120) topics.push('longGame');
  if (f.drawReason === 'stalemate') topics.push('stalemate');
  if (f.drawReason === 'threefold') topics.push('repetition');
  if (f.how === 'resigned') topics.push('resigned');
  if (f.promoted) topics.push('promoted');
  if (f.modifierCount >= 4) topics.push('manyMods');
  if (f.modifierCount === 0) topics.push('noMods');
  topics.push(f.outcome);
  return topics;
}

/**
 * Reginald's one-line review. The same game (same seed and facts) always gets
 * the same line, so a replay shows the same review.
 */
export function reginaldReview(f: GameFacts, seed: string): string {
  const topics = reviewTopics(f);
  // The first two topics are the most telling; the outcome is always in the running.
  const shortlist = Array.from(new Set([...topics.slice(0, 2), f.outcome]));
  const h = hash(seed);
  const topic = shortlist[h % shortlist.length];
  const pool = LINES[topic];
  return pool[Math.floor(h / shortlist.length) % pool.length];
}
