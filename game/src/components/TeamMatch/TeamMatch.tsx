import { useEffect, useState } from 'react';
import { MAX_CHAT_CHARS } from '@pigeon-chess/game-core';
import type { AppSettings } from '../../settings';
import { playClick } from '../../sound';
import { useTeamRoom } from '../../online/useTeamRoom';
import { canOfferRevive, friendStatuses, isMyTurn, TEAM_START_HP, turnLine } from '../../online/teamView';
import Board from '../Board/Board';
import appStyles from '../../App.module.css';
import lobby from '../OnlineMatch/OnlineMatch.module.css';
import styles from './TeamMatch.module.css';

interface TeamMatchProps {
  settings: AppSettings;
  /** A room code from a shared link: join it once connected. */
  joinRoomId?: string | null;
  onJoined?: () => void;
  onBack: () => void;
  onSettings: () => void;
}

/** The link a friend opens to join this 2v1 room. */
export function teamLink(roomId: string, href = window.location.href): string {
  const url = new URL(href);
  url.search = `?team=${encodeURIComponent(roomId)}`;
  return url.toString();
}

/** 2v1 (#256): you and a friend against the bot, online. Always casual. */
export default function TeamMatch({ settings, joinRoomId, onJoined, onBack, onSettings }: TeamMatchProps) {
  const room = useTeamRoom();
  const [code, setCode] = useState('');
  const [copied, setCopied] = useState(false);
  const [chatText, setChatText] = useState('');
  const [info, setInfo] = useState<string | null>(null);
  const [confirmResign, setConfirmResign] = useState(false);

  useEffect(() => {
    if (!joinRoomId || room.connection !== 'online' || room.roomId) return;
    room.joinRoom(joinRoomId);
    onJoined?.();
  }, [joinRoomId, room, onJoined]);

  /** Mid-game the seat is kept, so coming back to this screen rejoins it. It is dropped only once the game is over or never started. */
  const leave = () => {
    playClick();
    if (room.state?.status !== 'active') room.leave();
    onBack();
  };

  const state = room.state;
  const names = room.names ?? {};

  if (!state) {
    return (
      <div className={`${lobby.root} menu-theme`}>
        <div className={lobby.card}>
          <button className={lobby.back} onClick={leave}>&lt;- Back</button>
          <h1 className={lobby.title}>2v1: You and a Friend vs the Bot</h1>
          <p className={lobby.lede}>
            Team up against one bigger bot army on a 12x8 board. Each of you has two kings and an HP bar. Mate the bot to win. Always casual.
          </p>
          <p className={lobby.hint} role="status">
            {room.connection === 'online' ? 'Connected.' : room.connection === 'connecting' ? 'Connecting…' : 'Offline. Retrying…'}
          </p>
          {room.roomId ? (
            <div className={lobby.waiting}>
              <span className={lobby.label}>Room code</span>
              <div className={lobby.codeRow}>
                <span className={lobby.code}>{room.roomId}</span>
                <button
                  className={lobby.secondary}
                  onClick={() => {
                    void navigator.clipboard?.writeText(teamLink(room.roomId!));
                    setCopied(true);
                  }}
                >
                  {copied ? 'Link copied' : 'Copy link'}
                </button>
              </div>
              <p className={lobby.hint}>
                Send the link or code to your friend. You are Friend {room.seat}. The game starts when they join.
              </p>
            </div>
          ) : (
            <>
              <button
                className={lobby.primary}
                disabled={room.connection !== 'online'}
                onClick={() => {
                  playClick();
                  room.createRoom(false);
                }}
              >
                Create 2v1 Room
              </button>
              <div className={lobby.divider}><span>or join one</span></div>
              <form
                className={lobby.joinRow}
                onSubmit={event => {
                  event.preventDefault();
                  if (!code.trim()) return;
                  playClick();
                  room.joinRoom(code);
                }}
              >
                <input
                  className={lobby.input}
                  value={code}
                  onChange={event => setCode(event.target.value.toUpperCase())}
                  placeholder="Room code"
                  maxLength={5}
                  aria-label="2v1 room code"
                  autoCapitalize="characters"
                  spellCheck={false}
                />
                <button className={lobby.secondary} type="submit" disabled={room.connection !== 'online' || !code.trim()}>
                  Join
                </button>
              </form>
            </>
          )}
          {room.error && <p className={lobby.hint} role="alert">{room.error}</p>}
        </div>
      </div>
    );
  }

  const mine = isMyTurn(state, room.seat);
  const friends = friendStatuses(state, names);

  return (
    <div className={appStyles.app}>
      <header className={appStyles.header}>
        <button className={appStyles.menuBtn} onClick={leave}>Menu</button>
        <span className={appStyles.title}>Pigeon Chess</span>
        <span className={appStyles.phase}>2v1 · {room.roomId}</span>
        <button className={appStyles.settingsBtn} onClick={onSettings}>Settings</button>
      </header>
      <main className={`${appStyles.main} ${styles.main}`}>
        <div className={styles.friends}>
          {friends.map(friend => (
            <div key={friend.seat} className={`${styles.friend} ${friend.out ? styles.out : ''}`} data-seat={friend.seat}>
              <div className={styles.friendHead}>
                <span className={styles.friendName}>
                  {friend.name}
                  {friend.seat === room.seat ? ' (you)' : ''}
                </span>
                <span className={styles.kings} aria-label={`${friend.kings} kings`}>
                  {'♔'.repeat(friend.kings)}
                </span>
              </div>
              <div
                className={styles.hpBar}
                role="meter"
                aria-label={`${friend.name} HP`}
                aria-valuemin={0}
                aria-valuemax={TEAM_START_HP}
                aria-valuenow={friend.hp}
              >
                <div className={styles.hpFill} style={{ width: `${Math.min(100, (friend.hp / TEAM_START_HP) * 100)}%` }} />
              </div>
              <span className={styles.hpText}>{friend.out ? 'Out · frozen' : `${friend.hp} HP`}</span>
            </div>
          ))}
        </div>
        <p className={`${styles.turn} ${mine ? styles.turnMine : ''}`} role="status" data-testid="team-turn">
          {turnLine(state, room.seat, names)}
        </p>
        <div className={styles.boardWrap}>
          <Board
            state={state}
            onMove={room.sendMove}
            controlColor="white"
            orientation="white"
            readOnly={!mine}
            onInfo={setInfo}
            notice={info ?? room.error}
            showLegalMoves={settings.showLegalMoves}
            autoQueen={settings.autoQueen}
            showCoordinates={settings.showCoordinates}
            canRevive={(from, to) => mine && canOfferRevive(state, room.seat, from, to)}
          />
        </div>
        <div className={styles.controls}>
          {state.status === 'active' && room.seat && !state.seats?.out.includes(room.seat) && (
            confirmResign ? (
              <>
                <span>Resign? You go out; your friend can revive you.</span>
                <button className={lobby.secondary} onClick={() => { playClick(); setConfirmResign(false); room.resign(); }}>Resign</button>
                <button className={lobby.secondary} onClick={() => { playClick(); setConfirmResign(false); }}>Keep playing</button>
              </>
            ) : (
              <button className={lobby.secondary} onClick={() => { playClick(); setConfirmResign(true); }}>Resign</button>
            )
          )}
          {state.status !== 'active' && <button className={lobby.primary} onClick={leave}>Leave Room</button>}
        </div>
        <section className={styles.chat} aria-label="Team chat">
          {room.chat.length > 0 && (
            <ul className={styles.chatLog}>
              {room.chat.map(message => (
                <li key={message.id}>
                  <strong>{message.author}:</strong> {message.text}
                </li>
              ))}
            </ul>
          )}
          <form
            className={lobby.joinRow}
            onSubmit={event => {
              event.preventDefault();
              if (!chatText.trim()) return;
              room.sendChat(chatText);
              setChatText('');
            }}
          >
            <input className={`${lobby.input} ${styles.chatInput}`} value={chatText} onChange={event => setChatText(event.target.value)} placeholder="Message your friend" aria-label="Chat message" maxLength={MAX_CHAT_CHARS} />
            <button className={lobby.secondary} type="submit" disabled={!chatText.trim()}>Send</button>
          </form>
        </section>
      </main>
    </div>
  );
}
