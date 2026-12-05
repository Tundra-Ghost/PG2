import { STREAK_NAME, STREAK_RULE } from '../../streak/streakText';
import type { Friend, SocialAck } from '@pigeon-chess/game-core';
import TeamInvite from './TeamInvite';
import { useTimedNotice } from '../../timedNotice';
import { OwnSettingsButton } from '../SettingsGear/SettingsGear';
import { useEffect, useMemo, useState } from 'react';
import { ALL_MODIFIERS, MAX_CHAT_CHARS, STANDARD_LIMITS, TWO_VS_ONE_BALANCE_HOLDS, TWO_VS_ONE_BOT_LIMITS, getSelectedCards, teamDraftOptions, teamDraftSeat, type TeamDraft, type TeamSeat } from '@pigeon-chess/game-core';
import { DraftSide } from '../DraftScreen/DraftSide';
import type { AppSettings } from '../../settings';
import { playClick } from '../../sound';
import { menuTrackFor, setMusic } from '../../music';
import { useTeamRoom } from '../../online/useTeamRoom';
import { SkyChips } from '../GameStatus/SkyChips';
import { canOfferRevive, friendStatuses, isMyTurn, TEAM_START_HP, turnLine } from '../../online/teamView';
import Board from '../Board/Board';
import { useSkinChoice } from '../../skins/choice';
import { teamSkins } from '../../skins/packs';
import appStyles from '../../App.module.css';
import lobby from '../OnlineMatch/OnlineMatch.module.css';
import { copyText } from '../../clipboard';
import styles from './TeamMatch.module.css';

interface TeamMatchProps {
  settings: AppSettings;
  /** A room code from a shared link: join it once connected. */
  joinRoomId?: string | null;
  onJoined?: () => void;
  onBack: () => void;
  onSettings: () => void;
  /** Signed in: friends to invite to a waiting room, and how to send the invite. */
  invite?: { friends: readonly Friend[]; send: (username: string, roomId: string) => Promise<SocialAck> } | null;
}

/** The link a friend opens to join this 2v1 room. */
export function teamLink(roomId: string, href = window.location.href): string {
  const url = new URL(href);
  url.search = `?team=${encodeURIComponent(roomId)}`;
  return url.toString();
}

/** Phones (#314): the 12-file board is zoomed so about 8 files fill the screen, and pans between halves. */
const PHONE_QUERY = '(max-width: 600px)';

export type TeamView = 'left' | 'whole' | 'right';

/** Friend A starts on files a to f, Friend B on g to l: each opens on their own half. */
export function homeView(seat: TeamSeat | null): TeamView {
  return seat === 'B' ? 'right' : 'left';
}

function usePhone(): boolean {
  const [phone, setPhone] = useState(() => typeof window !== 'undefined' && window.matchMedia?.(PHONE_QUERY).matches === true);
  useEffect(() => {
    const query = window.matchMedia?.(PHONE_QUERY);
    if (!query) return;
    const update = () => setPhone(query.matches);
    update();
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);
  return phone;
}

type DraftSeat = keyof TeamDraft['picks'];

const cardNames = (ids: readonly string[]) => ids.map(id => ALL_MODIFIERS.find(card => card.id === id)?.name ?? id).join('; ');
/** The 2v1 balance holds, named for the draft (the draft hides cards it does not offer). */
const HELD_ALL = cardNames(TWO_VS_ONE_BALANCE_HOLDS.all);
const HELD_BOT = cardNames(TWO_VS_ONE_BALANCE_HOLDS.bot);
const SEAT_ORDER: DraftSeat[] = ['A', 'B', 'bot'];

/** The three-seat draft (A, Bot, B, Bot): each friend picks from the 2v1-ready cards on their turn.
 *  All three players show side by side (stacked on phones): name, points used and left, picks. */
function TeamDraftPanel({ draft, seat, names, onPick, onFinish }: { draft: TeamDraft; seat: TeamSeat | null; names: Partial<Record<TeamSeat, string | null>>; onPick: (id: string) => void; onFinish: () => void }) {
  const picking = teamDraftSeat(draft);
  const options = seat && picking === seat ? teamDraftOptions(draft, seat) : [];
  const [reading, setReading] = useState<string | null>(null);
  const readCard = reading ? ALL_MODIFIERS.find(card => card.id === reading) ?? null : null;
  const label = (s: DraftSeat) => (s === 'bot' ? 'The bot' : names[s] ?? `Friend ${s}`);
  const used = seat ? draft.picks[seat].reduce((sum, id) => sum + (ALL_MODIFIERS.find(card => card.id === id)?.cost ?? 0), 0) : 0;
  return (
    <div className={styles.draft}>
      <span className={lobby.label}>Modifier draft</span>
      <div className={styles.draftSides}>
        {SEAT_ORDER.map(s => {
          const limits = s === 'bot' ? TWO_VS_ONE_BOT_LIMITS : STANDARD_LIMITS;
          return (
            <DraftSide
              key={s}
              who={s === seat ? 'you' : 'them'}
              name={label(s)}
              badge={s === seat ? 'You' : undefined}
              avatar={null}
              cards={getSelectedCards(draft.picks[s])}
              budget={limits.budget}
              max={limits.count}
              status={draft.done[s] ? 'Done' : picking === s ? 'Picking' : 'Waiting'}
              active={picking === s}
              empty="None yet."
              onOpen={card => { playClick(); setReading(reading === card.id ? null : card.id); }}
            />
          );
        })}
      </div>
      {readCard && (
        <p className={lobby.hint} role="status">
          <strong>{readCard.name}</strong> ({readCard.cost} pts): {readCard.description}
        </p>
      )}
      {seat && picking === seat ? (
        <>
          <p className={lobby.hint}>
            Your pick. Points left: {8 - used} of 8 · {5 - draft.picks[seat].length} of 5 cards.
          </p>
          <div className={styles.draftOptions}>
            {options.map(card => (
              <button key={card.id} className={lobby.secondary} onClick={() => { playClick(); onPick(card.id); }}>
                {card.name} · {card.cost} pts
              </button>
            ))}
          </div>
          <button className={lobby.primary} onClick={() => { playClick(); onFinish(); }}>
            Done picking
          </button>
          {(HELD_ALL || HELD_BOT) && (
            <details className={lobby.hint}>
              <summary>Some cards are held back in 2v1</summary>
              {HELD_ALL && <p className={lobby.hint}>Off for now while they are rebalanced: {HELD_ALL}.</p>}
              {HELD_BOT && <p className={lobby.hint}>The bot may not pick these. You still may: {HELD_BOT}.</p>}
            </details>
          )}
        </>
      ) : (
        <p className={lobby.hint}>{picking === 'bot' ? 'The bot is picking…' : picking ? `Waiting for ${label(picking)} to pick.` : 'The draft is done.'}</p>
      )}
    </div>
  );
}

/** 2v1 (#256): you and a friend against the bot, online. Always casual. */
export default function TeamMatch({ settings, joinRoomId, onJoined, onBack, onSettings, invite }: TeamMatchProps) {
  const room = useTeamRoom();
  // Skin packs (#245): your board and pieces, and your partner's pieces and move effect.
  const ownSkins = useSkinChoice();
  const friendsKey = JSON.stringify(room.skins);
  const boardSkins = useMemo(
    () => teamSkins(ownSkins, room.seat, room.skins, settings.showOpponentSkins),
    // friendsKey stands in for room.skins, which is a new object with every snapshot.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ownSkins, room.seat, friendsKey, settings.showOpponentSkins],
  );
  const [code, setCode] = useState('');
  const [copied, setCopied] = useState<'idle' | 'ok' | 'failed'>('idle');
  const [chatText, setChatText] = useState('');
  // A board notice (a blocked move, a server refusal) clears itself, so it never sticks.
  const [info, setInfo] = useTimedNotice();
  useEffect(() => {
    if (room.error) setInfo(room.error);
    // errorCount: the same refusal twice shows twice.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room.errorCount, setInfo]);
  const [confirmResign, setConfirmResign] = useState(false);
  const [withDraft, setWithDraft] = useState(true);
  const phone = usePhone();
  const [view, setView] = useState<TeamView | null>(null);
  const shownView: TeamView = view ?? homeView(room.seat);
  const zoomed = phone && shownView !== 'whole';

  // The first pan (opening on your half) jumps; later taps glide unless motion is reduced.
  const [glide, setGlide] = useState(false);
  useEffect(() => {
    if (!zoomed || glide) return;
    const id = window.requestAnimationFrame(() => setGlide(true));
    return () => window.cancelAnimationFrame(id);
  }, [zoomed, glide]);

  // A room to join from outside (a link, the Online box, a friend's invite). Waits until any
  // seat this tab holds is taken back, and never swaps it for another room's seat.
  const [joinNote, setJoinNote] = useState<string | null>(null);
  useEffect(() => {
    if (!joinRoomId || room.connection !== 'online' || room.resuming) return;
    const code = joinRoomId.trim().toUpperCase();
    if (!room.roomId) room.joinRoom(code);
    else if (room.roomId !== code) setJoinNote(`You are still in 2v1 room ${room.roomId}. Leave it to join ${code}.`);
    onJoined?.();
  }, [joinRoomId, room, onJoined]);

  // Music: 2v1 battle music while a game is on, the menu track in the lobby.
  const teamPlaying = room.state?.status === 'active';
  useEffect(() => {
    setMusic(teamPlaying ? 'battle-2v1' : menuTrackFor(new Date().getHours()));
  }, [teamPlaying]);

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
                    void copyText(teamLink(room.roomId!)).then(ok => setCopied(ok ? 'ok' : 'failed'));
                  }}
                >
                  {copied === 'ok' ? 'Link copied' : 'Copy link'}
                </button>
              </div>
              {copied === 'failed' && (
                <p className={lobby.hint} role="status">Copy failed. Share the room code instead.</p>
              )}
              {room.seats?.A === 'empty' || room.seats?.B === 'empty' || !room.seats ? (
                <>
                  <p className={lobby.hint}>
                    Send the link or code to your friend, or invite one below. You are Friend {room.seat}. The game starts when they join.
                  </p>
                  {invite && <TeamInvite roomId={room.roomId} friends={invite.friends} send={invite.send} />}
                </>
              ) : room.draft ? (
                <TeamDraftPanel draft={room.draft} seat={room.seat} names={room.names ?? {}} onPick={room.draftPick} onFinish={room.draftFinish} />
              ) : null}
            </div>
          ) : (
            <>
              <div className={`${lobby.modeRow} ${styles.modeRow}`} role="radiogroup" aria-label="Game type">
                {[
                  { draft: true, label: 'Modifier draft' },
                  { draft: false, label: 'Standard rules' },
                ].map(option => (
                  <button
                    key={option.label}
                    role="radio"
                    aria-checked={withDraft === option.draft}
                    className={`${lobby.modeBtn} ${withDraft === option.draft ? lobby.modeOn : ''}`}
                    onClick={() => {
                      playClick();
                      setWithDraft(option.draft);
                    }}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
              <button
                className={lobby.primary}
                disabled={room.connection !== 'online'}
                onClick={() => {
                  playClick();
                  room.createRoom(withDraft);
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
          {joinNote && <p className={lobby.hint} role="status">{joinNote}</p>}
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
        <OwnSettingsButton className={appStyles.settingsBtn} onClick={onSettings}>Settings</OwnSettingsButton>
      </header>
      <main className={`${appStyles.main} ${styles.main}`}>
        <div className={styles.friends}>
          {friends.map(friend => (
            <div key={friend.seat} className={`${styles.friend} ${friend.out ? styles.out : ''}`} data-seat={friend.seat}>
              <div className={styles.friendHead}>
                <span className={styles.friendName}>
                  <span className={`${styles.seatChip} ${friend.seat === room.seat ? styles.seatMine : ''}`} aria-hidden="true">{friend.seat}</span>
                  {friend.name}
                  {friend.seat === room.seat ? ' (you)' : ''}
                </span>
                {(state.streak?.count[friend.seat] ?? 0) >= 5 && (
                  <span className={styles.streak} title={STREAK_RULE} aria-label={`${STREAK_NAME} ${state.streak!.count[friend.seat]}`}>
                    <span aria-hidden="true">🔥</span> {state.streak!.count[friend.seat]}
                  </span>
                )}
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
              <span className={styles.hpText}>{friend.out ? 'Out · frozen (cards paused)' : `${friend.hp} HP`}</span>
              {friend.cards.length > 0 && <span className={styles.cards}>{friend.cards.join(', ')}</span>}
            </div>
          ))}
        </div>
        <p className={`${styles.turn} ${mine ? styles.turnMine : ''}`} role="status" data-testid="team-turn">
          {turnLine(state, room.seat, names)}
        </p>
        <SkyChips state={state} className={styles.chips} />
        {room.seat && (
          <p className={styles.seatHint}>
            Your pieces wear a solid <span className={`${styles.seatChip} ${styles.seatMine}`}>{room.seat}</span> tag. Your friend's wear a white one.
          </p>
        )}
        {phone && (
          <div className={`${lobby.modeRow} ${styles.viewRow}`} role="radiogroup" aria-label="Board view">
            {([
              { id: 'left', label: 'Files a to h' },
              { id: 'whole', label: 'Whole board' },
              { id: 'right', label: 'Files e to l' },
            ] as const).map(option => (
              <button
                key={option.id}
                role="radio"
                aria-checked={shownView === option.id}
                className={`${lobby.modeBtn} ${shownView === option.id ? lobby.modeOn : ''}`}
                onClick={() => {
                  playClick();
                  setView(option.id);
                }}
              >
                {option.label}
              </button>
            ))}
          </div>
        )}
        <div className={`${styles.boardWrap} ${zoomed ? styles.zoomed : ''}`} data-testid="team-board-view">
          <div
            className={zoomed ? `${styles.zoomInner} ${shownView === 'right' ? styles.panRight : ''} ${glide ? styles.glide : ''}` : undefined}
          >
          <Board
            mySeat={room.seat}
            state={state}
            onMove={room.sendMove}
            controlColor="white"
            orientation="white"
            readOnly={!mine}
            onInfo={setInfo}
            notice={info}
            showLegalMoves={settings.showLegalMoves}
            autoQueen={settings.autoQueen}
            showCoordinates={settings.showCoordinates}
            canRevive={(from, to) => mine && canOfferRevive(state, room.seat, from, to)}
            skins={boardSkins}
          />
          </div>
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
