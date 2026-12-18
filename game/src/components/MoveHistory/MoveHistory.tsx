import { ArrowDown, MessageSquareText, Send, X } from 'lucide-react';
import { scoresheet } from './scoresheet';
import { PAYOFF_NAME } from '../../streak/streakText';
import { RollMark } from '../../streak/RollMark';
import PortraitArt from '../CharacterAvatar/PortraitArt';
import { useEffect, useMemo, useRef, useState } from 'react';
import { motionScale, prefersCalm } from '../../settings';
import { moveFeedSide } from './feedSide';
import {
  MODIFIER_IDS,
  blackoutMovesLeft,
  getWinner,
  getShownNotation,
  getVisibleSquares,
  isHistoryBlackout,
  isMoveHidden,
  type Color,
  type GameEvent,
  type GameState,
} from '@pigeon-chess/game-core';
import { playClick } from '../../sound';
import { formatActorMove, formatEventMessage, hiddenMoveText, type MatchChatEntry } from '../../matchFeed';
import type { FeedNote } from '../../online/drawDeclines';
import styles from './MoveHistory.module.css';

const NO_NOTES: FeedNote[] = [];
const RESULT_TEXT = { white: '1 - 0', black: '0 - 1', draw: '1/2 - 1/2' } as const;

interface MoveHistoryProps {
  state: GameState;
  whiteLabel?: string;
  blackLabel?: string;
  chatEntries?: MatchChatEntry[];
  /** Lines that are not moves, events or chat, such as a declined draw offer (#1206). */
  notes?: FeedNote[];
  onSendChat?: (text: string) => void;
  playerAvatarLabel?: string;
  /** The viewer's own picture for the chat composer. Falls back to the label. */
  composerAvatarSrc?: string | null;
  playerAvatarSrc?: string | null;
  opponentAvatarIcon?: string | null;
  opponentAvatarSrc?: string | null;
  /** The side reading the feed. Fog and blackout default to the side to move (hotseat); the feed side defaults to White. */
  viewerColor?: Color;
}

interface FeedEntry {
  payoff?: boolean;
  notation?: string;
  ply?: number;
  color?: Color;
  key: string;
  kind: 'move' | 'event' | 'chat';
  actor: string;
  text: string;
  detail?: string;
  emphasis: 'player' | 'opponent';
  order: number;
  avatarLabel?: string;
  avatarIcon?: string | null;
  portraitSrc?: string | null;
  portraitSlotLabel?: string;
  dialogueTheme?: 'player' | 'chick' | 'measured' | 'grandmaster' | 'npc';
  dialogueExpression?: 'neutral' | 'shocked' | 'smug' | 'frustrated';
  animated?: boolean;
}

/** Exported for its test. */
export function TypewriterBubble({ text, className }: { text: string; className: string }) {
  const [visibleCount, setVisibleCount] = useState(0);
  const [revealed, setRevealed] = useState(false);

  useEffect(() => {
    setVisibleCount(0);
    setRevealed(false);
  }, [text]);

  // Reduce Motion: the whole line at once.
  const calm = prefersCalm();
  useEffect(() => {
    // Kept as finished, so turning Reduce Motion off later never retypes a line already shown.
    if (calm) {
      if (visibleCount < text.length) setVisibleCount(text.length);
      return;
    }
    if (revealed || visibleCount >= text.length) return;
    const timer = setTimeout(() => setVisibleCount((count) => count + 1), 16 * motionScale());
    return () => clearTimeout(timer);
  }, [calm, revealed, text.length, visibleCount]);

  const done = calm || revealed || visibleCount >= text.length;
  const displayText = done ? text : text.slice(0, visibleCount);

  return (
    <button
      type="button"
      className={`${className} ${styles.typewriterButton}`}
      onClick={() => {
        if (done) return;
        playClick();
        setRevealed(true);
      }}
    >
      {displayText}
      {!done && <span className={styles.cursor}>|</span>}
    </button>
  );
}

export default function MoveHistory({
  state,
  whiteLabel = 'White',
  blackLabel = 'Black',
  chatEntries = [],
  notes = NO_NOTES,
  onSendChat,
  playerAvatarLabel = 'P',
  composerAvatarSrc = null,
  viewerColor,
}: MoveHistoryProps) {
  const { moveHistory, eventHistory, status, turn, flags } = state;
  // MOD-B005: the cursed side forgets the moves and events for a while.
  const blackout = status === 'active' && isHistoryBlackout(state, viewerColor ?? turn);
  const blackoutLeft = blackout ? blackoutMovesLeft(state) : 0;
  const [composing, compose] = useState(false);
  const chatButton = useRef<HTMLButtonElement>(null);
  const [draftChat, setDraftChat] = useState('');
  const listRef = useRef<HTMLDivElement>(null);

  function closeChat() {
    compose(false);
    chatButton.current?.focus({ preventScroll: true });
  }

  const content = useRef<HTMLDivElement>(null);
  const following = useRef(true);
  const [reviewing, review] = useState(false);
  function latest() {
    const list = listRef.current;
    following.current = true;
    review(false);
    if (list) list.scrollTop = list.scrollHeight;
  }
  // The drawer may be closed on a phone. Its width can also change between
  // replies, and a typed line can grow after its first frame. Follow the end
  // only until the reader scrolls back. Never scroll the surrounding page.
  useEffect(() => {
    latest();
    const list = listRef.current;
    const body = content.current;
    if (!list || !body) return;
    const observer = new ResizeObserver(() => {
      if (following.current && list.clientHeight) list.scrollTop = list.scrollHeight;
    });
    observer.observe(list);
    observer.observe(body);
    return () => observer.disconnect();
  }, [state.id, blackout]);
  useEffect(() => {
    if (following.current && listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight;
  }, [moveHistory.length, eventHistory.length, chatEntries.length, notes.length, composing]);

  const entries = useMemo(() => {
    const eventsByPly = new Map<number, GameEvent[]>();
    for (const event of eventHistory) {
      const existing = eventsByPly.get(event.ply) ?? [];
      existing.push(event);
      eventsByPly.set(event.ply, existing);
    }

    const feedEntries: FeedEntry[] = [];
    // Fog cards: the opponent's moves into the dark are not readable.
    const viewer = viewerColor ?? turn;
    const visible = getVisibleSquares(state, viewer);

    moveHistory.forEach((move, index) => {
      const ply = index + 1;
      const isWhite = move.pieceMoved.color === 'white';
      const mine = moveFeedSide(move.pieceMoved.color, viewerColor) === 'player';
      const actor = isWhite ? whiteLabel : blackLabel;
      const emphasis = mine ? 'player' : 'opponent';
      const visibleEvents = (eventsByPly.get(ply) ?? []).filter(
        (event) => !blackout || event.modifierId === MODIFIER_IDS.fiftyFirstMoves,
      );

      const hidden = isMoveHidden(state, move, viewer, visible);
      if (!blackout) {
        const notation = hidden
          ? undefined
          : move.move.nuke
            ? PAYOFF_NAME
            : getShownNotation(state, move, viewer);
        feedEntries.push({
          key: `move-${ply}`,
          kind: 'move',
          color: move.pieceMoved.color,
          notation,
          ply,
          actor,
          payoff: !hidden && move.move.nuke,
          text:
            notation === undefined
              ? hiddenMoveText(state, index, actor, viewer)
              : formatActorMove(actor, notation),
          detail: `Ply ${ply}`,
          emphasis,
          order: ply * 100,
        });
      }

      for (const [eventIndex, event] of visibleEvents.entries()) {
        feedEntries.push({
          key: event.id,
          kind: 'event',
          actor: event.title,
          text: formatEventMessage(event.message, whiteLabel, blackLabel),
          detail: actor,
          emphasis,
          order: ply * 100 + eventIndex + 1,
          avatarLabel: event.title.slice(0, 1).toUpperCase(),
        });
      }
    });

    // A turn-start event before its ply's move exists (a Spoiler that fires on the first
    // move, #1217) shows at once, just before where that move will go.
    for (const [ply, events] of eventsByPly) {
      if (ply <= moveHistory.length) continue;
      const shown = events.filter((event) => !blackout || event.modifierId === MODIFIER_IDS.fiftyFirstMoves);
      for (const [eventIndex, event] of shown.entries()) {
        feedEntries.push({
          key: event.id,
          kind: 'event',
          actor: event.title,
          text: formatEventMessage(event.message, whiteLabel, blackLabel),
          // The side whose move this ply will be, so the line keeps its side once the move lands.
          emphasis: moveFeedSide(turn, viewerColor),
          order: ply * 100 - 50 + eventIndex,
          avatarLabel: event.title.slice(0, 1).toUpperCase(),
        });
      }
    }

    if (blackout) {
      feedEntries.push({
        key: 'blackout',
        kind: 'event',
        actor: '50 First Moves',
        text: `You cannot remember any moves. Your memory returns in ${blackoutLeft} move${blackoutLeft === 1 ? '' : 's'}.`,
        emphasis: 'opponent',
        order: moveHistory.length * 100 + 99,
        avatarLabel: '?',
      });
    }

    // Placed by the note itself: after that ply's move and events, among its chat by time.
    for (const note of notes) {
      feedEntries.push({
        key: note.id,
        kind: 'event',
        actor: note.actor,
        text: note.text,
        emphasis: note.mine ? 'player' : 'opponent',
        order: note.order,
        avatarLabel: '½',
      });
    }

    for (const chat of chatEntries) {
      feedEntries.push({
        key: chat.id,
        kind: 'chat',
        actor: chat.author,
        text: chat.text,
        detail: chat.source === 'player' ? 'You' : (chat.sourceLabel ?? 'Bot'),
        emphasis: chat.source === 'player' ? 'player' : 'opponent',
        order: chat.order,
        avatarLabel: chat.avatarLabel,
        avatarIcon: chat.avatarIcon,
        portraitSrc: chat.portraitSrc,
        portraitSlotLabel: chat.portraitSlotLabel,
        dialogueTheme: chat.dialogueTheme,
        dialogueExpression: chat.dialogueExpression,
        animated: !chat.shownInDialogue,
      });
    }

    return feedEntries.sort((a, b) => a.order - b.order);
  }, [
    blackout,
    blackoutLeft,
    blackLabel,
    chatEntries,
    eventHistory,
    moveHistory,
    notes,
    state,
    turn,
    viewerColor,
    whiteLabel,
  ]);

  const rows = useMemo(() => scoresheet(entries), [entries]);
  const gameOver =
    status === 'checkmate' || status === 'draw' || status === 'resigned' || status === 'timeout';

  function handleSend() {
    const trimmed = draftChat.trim();
    if (!trimmed || !onSendChat) return;
    playClick();
    following.current = true;
    onSendChat(trimmed);
    setDraftChat('');
    closeChat();
  }

  return (
    <aside className={`on-dark ${styles.panel}`} aria-label="Moves and chat">
      <header className={styles.header}>
        {reviewing ? (
          <button className={styles.latest} type="button" aria-label="Jump to latest" onClick={latest}>
            <ArrowDown size={15} aria-hidden /> Latest
          </button>
        ) : (
          <span className={styles.headerTitle}>Moves</span>
        )}
        <span className={styles.moveCount}>
          {gameOver
            ? 'Final'
            : flags.fullMoveNumber > 1 || moveHistory.length
              ? '№ ' + flags.fullMoveNumber
              : 'Live'}
        </span>
        {onSendChat && (
          <button
            className={styles.write}
            type="button"
            ref={chatButton}
            aria-label={composing ? 'Close chat input' : 'Write a message'}
            aria-expanded={composing}
            onClick={() => {
              playClick();
              compose(!composing);
            }}
          >
            {composing ? <X size={17} /> : <MessageSquareText size={17} />}
            <span>{composing ? 'Close' : 'Chat'}</span>
          </button>
        )}
      </header>

      {onSendChat && composing && (
        <div className={styles.composer}>
          {composerAvatarSrc ? (
            <PortraitArt src={composerAvatarSrc} className={styles.composerAvatar} />
          ) : (
            <div className={styles.composerAvatar}>{playerAvatarLabel}</div>
          )}
          <input
            autoFocus
            aria-label="Match chat"
            className={styles.composerInput}
            type="text"
            value={draftChat}
            maxLength={120}
            placeholder="Chat"
            enterKeyHint="send"
            onChange={(e) => setDraftChat(e.target.value)}
            onKeyDown={(e) => {
              if (e.nativeEvent.isComposing) return;
              if (e.key === 'Enter' || e.key === 'Escape') {
                e.preventDefault();
                e.stopPropagation();
                if (e.key === 'Enter') handleSend();
                else closeChat();
              }
            }}
          />
          <button
            className={styles.composerBtn}
            type="button"
            aria-label="Send"
            disabled={!draftChat.trim()}
            onClick={handleSend}
          >
            <Send size={17} aria-hidden />
          </button>
        </div>
      )}

      <div className={styles.well}>
        <div
          ref={listRef}
          className={styles.list}
          tabIndex={0}
          aria-label="Match history"
          role="region"
          onScroll={(e) => {
            const list = e.currentTarget;
            if (!list.clientHeight) return;
            following.current = list.scrollHeight - list.scrollTop - list.clientHeight <= 6;
            review(!following.current);
          }}
        >
          <div ref={content}>
            {entries.length === 0 && <p className={styles.empty}>No moves yet.</p>}

            {rows.map(({ key, entry, reply, number }) =>
              entry.kind === 'move' ? (
                <div
                  key={key}
                  className={styles.row}
                  data-current={(reply ?? entry).ply === moveHistory.length}
                >
                  <span className={styles.index}>{number}.</span>
                  {[entry, reply].map(
                    (move) =>
                      move && (
                        <span
                          key={move.key}
                          className={styles.move}
                          data-side={move.emphasis}
                          data-color={move.color}
                          data-long={move.payoff || (move.notation?.length ?? 0) > 6}
                          title={move.text}
                        >
                          <span className={styles.voice}>
                            {move.detail} · {move.color} · {move.text}
                          </span>
                          <span aria-hidden>
                            {move.payoff && <RollMark size={17} />}
                            {move.notation ?? 'In fog'}
                          </span>
                        </span>
                      ),
                  )}
                </div>
              ) : entry.kind === 'event' ? (
                <details
                  className={styles.event}
                  key={key}
                  open={entry.key === 'blackout' || entry === entries.at(-1) || entry.text.length < 90}
                >
                  <summary>{entry.actor}</summary>
                  <p>{entry.text}</p>
                </details>
              ) : (
                <div
                  key={entry.key}
                  className={`${styles.entry} ${
                    entry.emphasis === 'player' ? styles.entryPlayer : styles.entryOpponent
                  }`}
                >
                  <div
                    className={`${styles.dialogueCard} ${
                      entry.emphasis === 'player' ? styles.dialogueCardPlayer : styles.dialogueCardOpponent
                    } ${styles[`theme${(entry.dialogueTheme ?? 'npc').charAt(0).toUpperCase()}${(entry.dialogueTheme ?? 'npc').slice(1)}`]} ${
                      styles[
                        `expression${(entry.dialogueExpression ?? 'neutral').charAt(0).toUpperCase()}${(entry.dialogueExpression ?? 'neutral').slice(1)}`
                      ]
                    }`}
                  >
                    <div className={styles.dialogueHeader}>
                      {entry.avatarIcon && !entry.portraitSrc ? (
                        <span className={styles.dialogueInlineAvatar} aria-hidden="true">
                          {entry.avatarIcon}
                        </span>
                      ) : entry.portraitSrc ? (
                        <PortraitArt src={entry.portraitSrc} className={styles.dialogueInlineAvatarImg} />
                      ) : null}
                      <span className={styles.dialogueNameplate}>{entry.actor}</span>
                      {entry.detail ? <span className={styles.entryDetail}>{entry.detail}</span> : null}
                    </div>
                    <div className={styles.dialogueBody}>
                      {entry.animated ? (
                        <TypewriterBubble
                          text={entry.text}
                          className={`${styles.bubble} ${styles.bubbleChat} ${styles.bubbleDialogue}`}
                        />
                      ) : (
                        <div className={`${styles.bubble} ${styles.bubbleChat} ${styles.bubbleDialogue}`}>
                          {entry.text}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ),
            )}

            {gameOver && (
              <div className={styles.resultRow}>
                <span className={styles.result}>{RESULT_TEXT[getWinner(state) ?? 'draw']}</span>
              </div>
            )}
          </div>
        </div>
        <div className={styles.stage} data-chat-dock="" hidden={reviewing || composing} />
      </div>
    </aside>
  );
}
