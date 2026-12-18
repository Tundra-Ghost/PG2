import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { getLights, getMasks, getSky, getSpoilerChances, movesUntilLag, type Color, type GameState, type StoryLine } from '@pigeon-chess/game-core';
import { avatarForSpeaker } from '../../characters';
import { isDirection } from '../../story/replyLines';
import { endedByPayoff } from '../../streak/finale';
import GrandFinish from '../../streak/Flourish';
import ResultSplash, { splashOutcome, splashShowing, splashStarts } from '../ResultSplash/ResultSplash';
import LevelBadge from './LevelBadge';
import ResultCard from './ResultCard';
import { EloLine } from './reveal';
import { getStatusMessage, resultWinner, turnText, type ResultSides } from './resultText';
import { playClick } from '../../sound';
import CharacterAvatar from '../CharacterAvatar/CharacterAvatar';
import { gameFacts, reginaldReview } from './reginaldReview';
import styles from './GameStatus.module.css';

interface GameStatusProps {
  state: GameState;
  onNewGame: () => void;
  infoMessage?: string | null;
  /** The message is also on the Moves and chat ticker: phones in portrait don't add a row for it (#1234). */
  infoInTicker?: boolean;
  /** Label for the restart button. Online play uses it to leave the room. */
  actionLabel?: string;
  graduation?: { lesson: string; replay: () => void };
  /** Extra match controls shown next to the action button (online resign / draw). */
  controls?: ReactNode;
  /** Who the player is, so the result says "You win" or "Chick wins" instead of a colour. */
  sides?: ResultSides;
  /** Names for the turn line (online games), in place of "White" and "Black". */
  turnNames?: Partial<Record<'white' | 'black', string>>;
  /** Opens the optional post-game debrief. The result card shows a button for it when set. */
  onDebrief?: () => void;
  /** One more line on the result card, e.g. what a ranked game did to your ELO. */
  resultNote?: string | null;
  /** Opens this game's replay (#274). The result card shows a link for it when set. */
  onWatchReplay?: () => void;
  /** Shares this game to Discord and returns a note for the player. The result card shows a link for it when set. */
  onShareDiscord?: () => Promise<string>;
  /** Pinned achievements (#275): shown on the result card, and beside the game on wide screens. */
  tracker?: ReactNode;
  /** A story boss match, so Reginald's review can mention the boss. */
  bossMatch?: boolean;
  /** Extra actions at the foot of the result card, such as Report player online (#407). */
  cardFooter?: ReactNode;
  /** The level-up list (LevelUpList): cards that gained Mastery this match. */
  levelUps?: ReactNode;
  /** Names this match for the player level-up badge (levelMoment.ts): the key it was recorded with. */
  levelKey?: string;
  /** Story: the opponent's closing lines, shown on the result card one at a time. */
  closing?: readonly StoryLine[];
  /** No Reginald review: a Story stalemate that is played again is not a finished result to review. */
  hideReview?: boolean;
  /** Story: how many closing lines the player has seen so far. */
  onClosingRead?: (count: number) => void;
}

/**
 * Spoiler Alert's status chip (#1216). Only the side to move can be marking now; a side that passed
 * may still owe one. `short` is shown and fits one line on a 360 phone; it keeps the side, so it
 * never reads as an order to you on the opponent's turn. `full` is for screen readers.
 */
export function spoilerChip(
  spoiler: Record<'white' | 'black', { chance: number; due: boolean }>,
  turn: 'white' | 'black',
): { due: boolean; short: string; full: string } {
  const due = spoiler[turn].due;
  const side = turn === 'white' ? 'White' : 'Black';
  if (due) return { due, short: `Spoiler: ${side} must mark`, full: `Spoiler: ${side} must mark a piece` };
  const { white, black } = spoiler;
  return { due, short: `Spoiler W ${white.chance}% · B ${black.chance}%`, full: `Spoiler: White ${white.chance}%, Black ${black.chance}%` };
}

export default function GameStatus({
  state,
  onNewGame,
  infoMessage,
  infoInTicker = false,
  actionLabel = 'New game',
  graduation,
  controls,
  sides,
  turnNames,
  onDebrief,
  resultNote,
  onWatchReplay,
  onShareDiscord,
  tracker,
  bossMatch,
  cardFooter,
  levelUps,
  levelKey,
  closing,
  hideReview = false,
  onClosingRead,
}: GameStatusProps) {
  const msg = getStatusMessage(state, sides);
  const isOver = msg !== null;
  // Reginald Beak's one-line review. Seeded by the game, so a replay reads the same.
  const facts = isOver ? gameFacts(state, sides?.you, { boss: bossMatch }) : null;
  const review = facts && !hideReview ? reginaldReview(facts, `${state.id}:${state.prngSeed}`) : null;
  // Night Shift (MOD-D010): the sky shows the time of day.
  const sky = getSky(state);
  // Jump Scare (MOD-D016): the lights.
  const lights = getLights(state);
  // Masquerade (MOD-D020): rounds left behind the masks.
  const masks = getMasks(state);
  // Spoiler Alert (MOD-D019, rules version 2): each side's Spoiler chance, and who owes a mark now.
  const spoiler = getSpoilerChances(state);
  // Rubber Banding (MOD-B018): each owner's ping counter.
  const pings = (['white', 'black'] as Color[])
    .map(color => ({ color, left: movesUntilLag(state, color) }))
    .filter((ping): ping is { color: Color; left: number } => ping.left !== null);
  // "See board" tucks the result card away so the final position is visible.
  const [seeBoard, setSeeBoard] = useState(false);
  const [shareNote, setShareNote] = useState('');
  const [sharing, setSharing] = useState(false);
  // A new game starts without the last game's share note.
  const gameId = useRef(state.id);
  gameId.current = state.id;
  useEffect(() => setShareNote(''), [state.id]);
  useEffect(() => setSeeBoard(false), [state.id]);
  // See board leaves focus on Show result, so the keyboard is never dropped to the page (keyboard audit).
  const showResultRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (seeBoard && document.activeElement === document.body) showResultRef.current?.focus({ preventScroll: true });
  }, [seeBoard]);
  // The win, lose or draw splash plays once when a game ends while this screen is open.
  // A game that was already over when the screen opened goes straight to the result card.
  const wasOver = useRef(isOver);
  const [splashState, setSplash] = useState(false);
  // The render that ends the game already counts as splashing, so the result card never mounts ahead of it.
  const splash = splashShowing(splashState, wasOver.current, isOver);
  useLayoutEffect(() => {
    if (splashStarts(wasOver.current, isOver)) setSplash(true);
    if (!isOver) setSplash(false);
    wasOver.current = isOver;
  }, [isOver, state.id]);
  const outcome = isOver ? splashOutcome(resultWinner(state), sides?.you) : null;

  return (
    <>
    <div className={styles.wrapper}>
      <div className={styles.turnIndicator}>
        {!isOver && (
          <>
            <span
              className={`${styles.dot} ${state.turn === 'white' ? styles.dotWhite : styles.dotBlack}`}
            />
            <span className={styles.turnText}>
              {turnText(state.turn, turnNames)}
            </span>
            {(state.status === 'active') && state.moveHistory.length > 0 && (
              <span className={styles.moveNum}>
                Move {state.flags.fullMoveNumber}
              </span>
            )}
            {sky && state.status === 'active' && (
              <span className={`${styles.sky} ${sky.night ? styles.skyNight : styles.skyDay}`} aria-label={sky.text}>
                <span aria-hidden="true">{sky.night ? '☾' : '☀'}</span> {sky.text}
              </span>
            )}
            {lights && state.status === 'active' && (
              <span className={`${styles.sky} ${lights.dark ? styles.skyNight : styles.skyDay}`} aria-label={lights.text}>
                <span aria-hidden="true">{lights.dark ? '●' : '○'}</span> {lights.text}
              </span>
            )}
            {masks && (
              <span className={`${styles.sky} ${styles.skyNight}`} aria-label={masks}>
                {masks}
              </span>
            )}
            {state.status === 'active' && spoiler && (() => {
              const chip = spoilerChip(spoiler, state.turn);
              return (
                // Short on screen so it fits one line on a 360 phone (#1216); screen readers get the full sentence.
                <span className={`${styles.sky} ${chip.due ? styles.pingDue : styles.ping}`}>
                  <span aria-hidden="true">{chip.short}</span>
                  <span className={styles.srOnly}>{chip.full}</span>
                </span>
              );
            })()}
            {state.status === 'active' && pings.map(({ color, left }) => {
              const who = color === 'white' ? 'White' : 'Black';
              const text = left === 0
                ? `${who} ping: lag ${state.turn === color ? 'this' : 'next'} move`
                : `${who} ping: lag in ${left + 1} moves`;
              return (
                <span key={color} className={`${styles.sky} ${left === 0 ? styles.pingDue : styles.ping}`}>
                  {text}
                </span>
              );
            })}
          </>
        )}
        {isOver && seeBoard && (
          <span className={styles.resultLine}>
            <strong>{msg!.headline}</strong> {msg!.sub}{resultNote ? ` ${resultNote}` : ''}
          </span>
        )}
      </div>

      {/* Read out when it changes (a declined draw, a disconnect): the pill itself is not a live region,
          so the idle "Board live" text is not read every time a message clears (#1206). A message that
          is also on the Moves and chat ticker is read out there on phones, so it is heard once. */}
      <span className={infoMessage && infoInTicker ? `${styles.srOnly} ${styles.inTicker}` : styles.srOnly} role="status">{!isOver ? infoMessage ?? '' : ''}</span>
      {!isOver && (
        <div className={infoMessage && infoInTicker ? `${styles.centerStatus} ${styles.inTicker}` : styles.centerStatus}>
          {infoMessage ? (
            <span className={styles.infoPill}>{infoMessage}</span>
          ) : (
            <span className={styles.idlePill}>
              {state.activeModifiers.length > 0 ? 'Board live. Modifiers armed.' : 'Board live. Standard rules.'}
            </span>
          )}
        </div>
      )}

      {splash && endedByPayoff(state) ? (
        <GrandFinish key={state.id} id={state.id} mine={outcome !== 'lose'} onDone={() => setSplash(false)} />
      ) : splash && outcome && msg && (
        <ResultSplash outcome={outcome} line={`${msg.headline}, ${msg.sub}`} mate={state.status === 'checkmate'} onDone={() => setSplash(false)} />
      )}

      {isOver && !seeBoard && !splash && (
        <ResultCard
          revealKey={state.id}
          emoji={msg!.emoji}
          headline={msg!.headline}
          sub={msg!.sub}
          actionLabel={actionLabel}
          onAction={() => {
            playClick();
            onNewGame();
          }}
          onSeeBoard={() => setSeeBoard(true)}
          links={
            <>
              {graduation && (
                <button type="button" className={styles.overlayLink} onClick={graduation.replay}>
                  Play Chick again
                </button>
              )}
              {onWatchReplay && (
                <button
                  type="button"
                  className={styles.overlayLink}
                  onClick={() => {
                    playClick();
                    onWatchReplay();
                  }}
                >
                  Watch replay
                </button>
              )}
              {onShareDiscord && (
                <button
                  type="button"
                  className={styles.overlayLink}
                  disabled={sharing}
                  onClick={() => {
                    playClick();
                    const forGame = state.id;
                    setSharing(true);
                    void onShareDiscord()
                      .then(note => {
                        // A share that ends after New game says nothing on the new game.
                        if (gameId.current === forGame) setShareNote(note);
                      })
                      .finally(() => setSharing(false));
                  }}
                >
                  {sharing ? 'Sharing...' : 'Share to Discord'}
                </button>
              )}
              {onDebrief && (
                <button
                  type="button"
                  className={styles.overlayLink}
                  onClick={() => {
                    playClick();
                    onDebrief();
                  }}
                >
                  Quick debrief
                </button>
              )}
            </>
          }
          footer={
            <>
            {/* Always on the card, so screen readers hear the note when its text arrives. */}
            <div className={`${styles.overlaySub} ${styles.shareNote}`} role="status">{shareNote}</div>
            {cardFooter && <div className={styles.overlayFooter}>{cardFooter}</div>}
            </>
          }
        >
            {graduation && (
              <div className={styles.graduation}>
                <strong>{graduation.lesson} · Lesson 10 complete</strong>
                Join Pip in the park. Draft three cards from five and play for a different goal at each table.
              </div>
            )}
            {resultNote && <EloLine text={resultNote} />}
            {closing && closing.length > 0 && <ClosingLines key={state.id} lines={closing} onRead={onClosingRead} />}
            {review && (
              <figure className={styles.review} data-review="">
                <CharacterAvatar id="reginald" size={44} />
                <div className={styles.reviewBody}>
                  <blockquote className={styles.reviewLine}>{review}</blockquote>
                  <figcaption className={styles.reviewBy}>Reginald Beak, Chief Critic</figcaption>
                </div>
              </figure>
            )}
            {levelUps}
            <LevelBadge matchKey={levelKey} />
            {tracker}
        </ResultCard>
      )}

      {isOver && seeBoard && (
        <div className={styles.resultActions}>
          <button
            type="button"
            ref={showResultRef}
            className={styles.newGameBtnSmall}
            onClick={() => {
              playClick();
              setSeeBoard(false);
            }}
          >
            Show result
          </button>
          <button
            type="button"
            className={styles.newGameBtnSmall}
            onClick={() => {
              playClick();
              onNewGame();
            }}
          >
            {actionLabel}
          </button>
        </div>
      )}

      {!isOver && controls}
      {!isOver && (
        <button
          className={styles.newGameBtnSmall}
          onClick={() => {
            playClick();
            onNewGame();
          }}
        >
          {actionLabel}
        </button>
      )}
    </div>
    {/* Below the bar, not in its row, so it never crowds the turn line or the buttons. */}
    {!isOver && tracker && <div className={styles.liveTracker}>{tracker}</div>}
    </>
  );
}

/**
 * Story: what the opponent says after the match, in a speech bubble on the
 * result card. Tap the bubble for the next line. It reports how many lines were
 * read, so the Story screen shows only the rest. No motion beyond the card's own
 * fade, which Reduce Motion turns off.
 */
function ClosingLines({ lines, onRead }: { lines: readonly StoryLine[]; onRead?: (count: number) => void }) {
  const [at, setAt] = useState(0);
  useEffect(() => onRead?.(at + 1), [at, onRead]);
  const line = lines[Math.min(at, lines.length - 1)];
  const more = at < lines.length - 1;
  const speech = line.speaker !== null && !isDirection(line.text);
  const avatar = line.speaker ? avatarForSpeaker(line.speaker) : null;
  return (
    <figure className={styles.closing} data-closing="">
      {/* The slot stays when a line has no portrait, so the bubble never jumps. */}
      <span className={styles.closingAvatar}>{avatar ? <CharacterAvatar src={avatar} size={44} /> : null}</span>
      <button
        type="button"
        className={styles.closingBubble}
        aria-disabled={!more}
        onClick={() => {
          if (!more) return;
          playClick();
          setAt(at + 1);
        }}
      >
        {line.speaker ? <span className={styles.closingBy}>{line.speaker}</span> : null}
        <span className={speech ? styles.closingLine : styles.closingDirection} aria-live="polite">
          {speech ? `\u201c${line.text}\u201d` : line.text}
        </span>
        <span className={styles.closingNext} aria-hidden={!more}>{more ? `Next › ${at + 1} of ${lines.length}` : '\u00a0'}</span>
      </button>
    </figure>
  );
}
