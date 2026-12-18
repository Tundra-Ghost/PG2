import { RadioGroup } from '../../a11y/radioGroup';
import { STREAK_NAME, STREAK_RULE } from '../../streak/streakText';
import type { Friend, SocialAck } from '@pigeon-chess/game-core';
import TeamInvite from './TeamInvite';
import { useTimedNotice } from '../../timedNotice';
import MatchTopBar from '../MatchTopBar/MatchTopBar';
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { ALL_MODIFIERS, MAX_CHAT_CHARS, TWO_VS_ONE_BALANCE_HOLDS, TWO_VS_ONE_BOT_LIMITS, getWinner, teamDraftOptions, teamDraftSeat, type TeamDraft, type TeamSeat } from '@pigeon-chess/game-core';
import DraftScreen, { type OnlineDraftControls } from '../DraftScreen/DraftScreen';
import { ParkPanel, ParkScreen, Plank, ParkTopBar } from '../ParkUI/ParkUI';
import OpponentCards from '../OpponentCards/OpponentCards';
import { opponentCardRows } from '../OpponentCards/opponentCards';
import { endedByPayoff } from '../../streak/finale';
import GrandFinish from '../../streak/Flourish';
import ResultSplash, { splashOutcome, splashShowing, splashStarts } from '../ResultSplash/ResultSplash';
import type { AppSettings } from '../../settings';
import { playClick } from '../../sound';
import { menuTrackFor, setMusic } from '../../music';
import { useTeamRoom } from '../../online/useTeamRoom';
import { SkyChips } from '../GameStatus/SkyChips';
import { canOfferRevive, friendStatuses, isMyTurn, TEAM_START_HP, teamResult, turnLine } from '../../online/teamView';
import ResultCard from '../GameStatus/ResultCard';
import LevelUpList from '../GameStatus/LevelUpList';
import { useOnlineLevelUps } from '../../onlineLevelUps';
import cardStyles from '../GameStatus/GameStatus.module.css';
import Board from '../Board/Board';
import { useSkinChoice } from '../../skins/choice';
import { teamSkins } from '../../skins/packs';
import appStyles from '../../App.module.css';
import lobby from '../OnlineMatch/OnlineMatch.module.css';
import { copyText } from '../../clipboard';
import type { Dev2v1Outcome } from '../../online/dev2v1';
import styles from './TeamMatch.module.css';
import { webglAvailable } from '../Board3D/webgl';
import { ConnectionLine } from '../OnlineMatch/ConnectionLine';

interface TeamMatchProps {
  settings: AppSettings;
  /** From the result card's Card Mastery rows: the card's page in the Scrapbook, to pick its Style or Quirk. */
  onCardPick?: (cardId: string) => void;
  /** A room code from a shared link: join it once connected. */
  joinRoomId?: string | null;
  onJoined?: () => void;
  /** Dev builds only (online/dev2v1.ts): end the running game as a friends win or a bot win. */
  devOutcome?: Dev2v1Outcome | null;
  onBack: () => void;
  onSettings: () => void;
  /** Signed in: friends to invite to a waiting room, and how to send the invite. */
  invite?: { friends: readonly Friend[]; send: (username: string, roomId: string) => Promise<SocialAck> } | null;
  /** The signed-in username, for the draft's saved sort. */
  account?: string | null;
  playerName?: string;
  playerAvatar?: string | null;
}

/** The link a friend opens to join this 2v1 room. */
export function teamLink(roomId: string, href = window.location.href): string {
  const url = new URL(href);
  url.search = `?team=${encodeURIComponent(roomId)}`;
  return url.toString();
}

/** Dev only: ?dev2v1 ends one game per page load, not every later 2v1 game in the tab. */
let devEndUsed = false;

/** The lobby hint (#813): it points to the invite list only when there is one. */
export function waitingHint(friendCount: number, signedIn = true): string {
  if (friendCount > 0) return 'Send the link or code to your friend, or invite one below.';
  // Guests cannot add friends until they sign in, so they only get the link line.
  return signedIn
    ? 'Send the link or code to your friend. Add friends on the Friends screen to invite them here next time.'
    : 'Send the link or code to your friend.';
}

/** Phones (#314): the 12-file board is zoomed so about 8 files fill the screen, and pans between halves. */
const PHONE_QUERY = '(max-width: 600px)';

export type TeamView = 'left' | 'whole' | 'right';

/** Which side of the zoomed phone board is cut off, so the fade goes there. */
export function cutSide(shownView: TeamView): 'left' | 'right' {
  return shownView === 'right' ? 'left' : 'right';
}

/**
 * Friend A starts on files a to f, Friend B on g to l: each opens on their own half.
 * A short landscape phone (#837) opens on the whole board: a half view is sized to the
 * screen width, so it would be taller than the screen and hide your own pieces.
 */
/**
 * How the board shows a view on a phone. The flat board zooms and pans the page
 * to a half; the 3D board instead aims its camera at the half's files (focus3d,
 * screen columns, from inclusive, to exclusive). Short landscape phones keep the
 * whole board in 3D: a focused half would be taller than the space there.
 * `active3d` is whether the 3D board really runs (not just the setting): with no
 * WebGL the board falls back to flat, and so does the zoom.
 */
export function teamBoardView(
  phone: boolean,
  shownView: TeamView,
  active3d: boolean,
  shortLandscape: boolean,
): { zoomed: boolean; focus3d?: { from: number; to: number }; viewButtons: boolean } {
  const halfView = phone && shownView !== 'whole';
  if (!active3d) return { zoomed: halfView, viewButtons: phone };
  if (shortLandscape || !halfView) return { zoomed: false, viewButtons: phone && !shortLandscape };
  return { zoomed: false, focus3d: shownView === 'left' ? { from: 0, to: HALF_FILES } : { from: TEAM_FILES - HALF_FILES, to: TEAM_FILES }, viewButtons: true };
}

export function homeView(seat: TeamSeat | null, shortLandscape = false): TeamView {
  if (shortLandscape) return 'whole';
  return seat === 'B' ? 'right' : 'left';
}

/** Files the 2v1 board has, and how many a half view shows. */
const TEAM_FILES = 12;
const HALF_FILES = 8;

export interface HalfViewSize {
  /** Width of the zoomed board, frame included. */
  width: number;
  /** How far the board moves left to show files e to l. */
  pan: number;
  /** The frame's left and right borders together: the bars under the board sit inside them. */
  border: number;
}

/**
 * Phone half views (#814): the board's width so 8 whole files plus the frame edge
 * (rank labels and border) fill the screen. `edgeLeft` and `edgeRight` are the frame
 * widths beside the squares; they do not grow with the board.
 */
export function halfViewSize(viewWidth: number, edgeLeft: number, edgeRight: number, border = 0): HalfViewSize {
  const square = (viewWidth - Math.max(edgeLeft, edgeRight)) / HALF_FILES;
  const width = square * TEAM_FILES + edgeLeft + edgeRight;
  return { width, pan: Math.max(0, width - viewWidth), border };
}

/** The zoomed board's width and pan. The legend and ability bar under it move back by the
 *  same amount (--pan-undo) and take the screen's width (--pan-view), so they stay in view. */
function halfViewStyle(size: HalfViewSize, right: boolean): CSSProperties {
  const pan = right ? size.pan : 0;
  return {
    width: `${size.width}px`,
    transform: `translateX(${-pan}px)`,
    '--pan-undo': `${pan}px`,
    '--pan-view': `${size.width - size.pan - size.border}px`,
  } as CSSProperties;
}

/** Measures the board's frame edges and the space it has, and sizes the half views from them. */
function useHalfViewSize(zoomed: boolean) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<HalfViewSize | null>(null);
  useLayoutEffect(() => {
    const wrap = wrapRef.current;
    if (!zoomed || !wrap) {
      setSize(null);
      return;
    }
    const measure = () => {
      const grid = innerRef.current?.querySelector<HTMLElement>('[data-board-grid]');
      const frame = grid?.closest<HTMLElement>('[data-board-shape]');
      if (!grid || !frame) return;
      // Edges from the frame itself, so a frame narrower than the wrapper does not count as edge.
      const box = frame.getBoundingClientRect();
      const squares = grid.getBoundingClientRect();
      const css = getComputedStyle(frame);
      const border = parseFloat(css.borderLeftWidth) + parseFloat(css.borderRightWidth);
      const next = halfViewSize(wrap.clientWidth, squares.left - box.left, box.right - squares.right, border);
      setSize(current =>
        current && Math.abs(current.width - next.width) < 0.5 && Math.abs(current.pan - next.pan) < 0.5 ? current : next,
      );
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(wrap);
    return () => observer.disconnect();
  }, [zoomed]);
  return { wrapRef, innerRef, size };
}

/**
 * Landscape phones (#828): the legend wraps on this screen, so its real height (all its
 * rows) goes to the board as --legend-height, and the board leaves room for it.
 * Only the landscape board rules read it. Written straight to the element, so no re-render.
 */
function useLegendHeight(wrapRef: React.RefObject<HTMLDivElement | null>, active: boolean) {
  useLayoutEffect(() => {
    const wrap = wrapRef.current;
    if (!active || !wrap) return;
    const measure = () => {
      const legend = wrap.querySelector<HTMLElement>('[data-board-legend]');
      const next = legend ? `${Math.ceil(legend.getBoundingClientRect().height)}px` : '';
      if (wrap.style.getPropertyValue('--legend-height') !== next) wrap.style.setProperty('--legend-height', next);
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    // The wrap grows and shrinks with the legend, so watching it catches new rows too.
    const observer = new ResizeObserver(measure);
    observer.observe(wrap);
    return () => observer.disconnect();
  }, [wrapRef, active]);
}

/** Short landscape phones (#837): the same query the board's landscape rules use. */
const SHORT_LANDSCAPE_QUERY = '(orientation: landscape) and (max-height: 520px)';

function useMedia(media: string): boolean {
  const [matches, setMatches] = useState(() => typeof window !== 'undefined' && window.matchMedia?.(media).matches === true);
  useEffect(() => {
    const query = window.matchMedia?.(media);
    if (!query) return;
    const update = () => setMatches(query.matches);
    update();
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, [media]);
  return matches;
}

const cardNames = (ids: readonly string[]) => ids.map(id => ALL_MODIFIERS.find(card => card.id === id)?.name ?? id).join('; ');
/** The 2v1 balance holds, named for the draft (the draft hides cards it does not offer). */
const HELD_ALL = cardNames(TWO_VS_ONE_BALANCE_HOLDS.all);
const HELD_BOT = cardNames(TWO_VS_ONE_BALANCE_HOLDS.bot);

/** The three-seat draft (A, Bot, B, Bot) on the same screen as the 1v1 draft: search, sort,
 *  filters and side panels. Your friend shows as a third side; the bot is the opponent. */
function TeamDraftScreen({ draft, seat, names, partnerAway, onPick, onFinish, onBack, account, playerName, playerAvatar }: {
  draft: TeamDraft;
  seat: TeamSeat;
  names: Partial<Record<TeamSeat, string | null>>;
  onPick: (id: string) => void;
  onFinish: () => void;
  onBack: () => void;
  account: string | null;
  playerName: string;
  playerAvatar: string | null;
  /** Your friend lost their connection mid-draft. */
  partnerAway: boolean;
}) {
  const picking = teamDraftSeat(draft);
  const partnerSeat: TeamSeat = seat === 'A' ? 'B' : 'A';
  const partnerName = names[partnerSeat] ?? `Friend ${partnerSeat}`;
  const allowed = useMemo(() => teamDraftOptions(draft, seat).map(card => card.id), [draft, seat]);
  const status = (s: TeamSeat | 'bot') => (draft.done[s] ? 'Ready' : picking === s ? 'Picking' : 'Waiting');
  const online: OnlineDraftControls = {
    myPicks: draft.picks[seat],
    theirPicks: draft.picks.bot,
    turn: picking === null ? 'done' : picking === seat ? 'player' : 'opponent',
    iAmDone: draft.done[seat],
    theyAreDone: draft.done.bot,
    iAmRandom: false,
    theyAreRandom: false,
    onPick,
    onFinish,
    onRandom: () => {},
    opponent: { avatar: null, rating: null, away: false },
  };
  const held = (HELD_ALL || HELD_BOT) ? (
    <>
      {HELD_ALL && <p>Off for now while they are rebalanced: {HELD_ALL}.</p>}
      {HELD_BOT && <p>The bot may not pick these, but you may: {HELD_BOT}.</p>}
    </>
  ) : undefined;
  return (
    <DraftScreen
      onBack={onBack}
      opponentName="The bot"
      online={online}
      account={account}
      playerName={names[seat] ?? playerName}
      playerAvatar={playerAvatar}
      team={{
        seat,
        allowed,
        pickerName: picking === 'bot' ? 'The bot' : picking === partnerSeat ? partnerName : null,
        partner: { name: partnerName, picks: draft.picks[partnerSeat], status: partnerAway ? 'Away' : status(partnerSeat), active: picking === partnerSeat },
        bot: { status: status('bot'), budget: TWO_VS_ONE_BOT_LIMITS.budget, max: TWO_VS_ONE_BOT_LIMITS.count },
        orderNote: 'Picks go you and your friend in turn, with the bot between. The bot gets a bigger budget.',
        heldNote: held,
      }}
    />
  );
}

/** 2v1 (#256): you and a friend against the bot, online. Always casual. */
export default function TeamMatch({ settings, joinRoomId, onJoined, devOutcome = null, onBack, onSettings, account = null, playerName = 'You', playerAvatar = null, invite, onCardPick }: TeamMatchProps) {
  // A tab opening a room joins it, and takes back another tab's seat only in that room (#815).
  const room = useTeamRoom(joinRoomId ?? null);
  const levelUps = useOnlineLevelUps(room.masteryGain, room.roomId && room.state ? `${room.roomId}:${room.state.id}` : null);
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
  // The win, lose or draw splash plays once when the game ends while you watch. The team plays White.
  // Armed only once the first state arrives, so a room that was already over (a reload, a rejoin) skips it.
  const finished = room.state ? room.state.status !== 'active' : null;
  const wasFinished = useRef<boolean | null>(null);
  const [splashState, setSplash] = useState(false);
  // The render that ends the game already counts as splashing, so the result card never mounts ahead of it.
  const splash = splashShowing(splashState, wasFinished.current, finished);
  useLayoutEffect(() => {
    if (splashStarts(wasFinished.current, finished)) setSplash(true);
    if (finished !== true) setSplash(false);
    wasFinished.current = finished;
  }, [finished]);
  // After the splash, the same result card as a 1v1 match. "See board" tucks it away.
  const [seeBoard, setSeeBoard] = useState(false);
  const chatInput = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (finished !== true) setSeeBoard(false);
    // A friend typing in team chat as the game ends keeps the chat in view: the card waits behind Show result.
    else if (document.activeElement === chatInput.current && chatInput.current) setSeeBoard(true);
  }, [finished]);
  // See board leaves focus on Show result, so the keyboard is never dropped to the page (keyboard audit).
  const showResultRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (seeBoard && document.activeElement === document.body) showResultRef.current?.focus({ preventScroll: true });
  }, [seeBoard]);
  /** From the result card: the board and team chat, with the cursor in the chat. */
  const openChat = () => {
    setSeeBoard(true);
    window.setTimeout(() => chatInput.current?.focus(), 0);
  };
  const [withDraft, setWithDraft] = useState(true);
  const phone = useMedia(PHONE_QUERY);
  const shortLandscape = useMedia(SHORT_LANDSCAPE_QUERY);
  const [view, setView] = useState<TeamView | null>(null);
  const shownView: TeamView = view ?? homeView(room.seat, shortLandscape);
  // Whether the 3D board really runs: Board says so (no WebGL falls back to flat).
  const [active3d, setActive3d] = useState(() => settings.board3d && webglAvailable());
  const { zoomed, focus3d, viewButtons } = teamBoardView(phone, shownView, active3d, shortLandscape);
  // The board only exists once the game state arrives, so measure from then.
  const half = useHalfViewSize(zoomed && room.state !== null && room.state !== undefined);
  useLegendHeight(half.wrapRef, room.state !== null && room.state !== undefined);
  // Short landscape phones (#837): the turn line, board and legend must fit one screen.
  // The view buttons move under the board (CSS), the board's height budget is the screen
  // less everything from the turn line down to the board, and the game opens scrolled to
  // the turn line, once. Later scrolling is the player's.
  const turnRef = useRef<HTMLParagraphElement>(null);
  const hasState = room.state !== null && room.state !== undefined;
  useLayoutEffect(() => {
    const wrap = half.wrapRef.current;
    const turn = turnRef.current;
    if (!shortLandscape || !hasState || !wrap || !turn) {
      wrap?.style.removeProperty('--land-board');
      return;
    }
    const measure = () => {
      const above = wrap.getBoundingClientRect().top - turn.getBoundingClientRect().top;
      const next = `${Math.max(160, Math.floor(window.innerHeight - above - 8))}px`;
      if (wrap.style.getPropertyValue('--land-board') !== next) wrap.style.setProperty('--land-board', next);
    };
    measure();
    window.addEventListener('resize', measure);
    // New chips or a wrapped line above the board move it down.
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    if (turn.parentElement) observer?.observe(turn.parentElement);
    return () => {
      window.removeEventListener('resize', measure);
      observer?.disconnect();
    };
  }, [shortLandscape, hasState, half.wrapRef]);
  const scrolledToTurn = useRef(false);
  useEffect(() => {
    if (!shortLandscape || !hasState || scrolledToTurn.current) return;
    scrolledToTurn.current = true;
    turnRef.current?.scrollIntoView({ block: 'start' });
  }, [shortLandscape, hasState]);

  // The first pan (opening on your half, or coming back from the whole board) jumps;
  // later taps glide unless motion is reduced.
  const [glide, setGlide] = useState(false);
  useEffect(() => {
    if (!zoomed) {
      setGlide(false);
      return;
    }
    if (glide) return;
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

  // Dev builds only: ?dev2v1=win or ?dev2v1=lose ends the running game once, to check the splash.
  // Seat A sends it (both tabs may carry the flag), and only for the first 2v1 game this page opens.
  useEffect(() => {
    if (!devOutcome || devEndUsed || room.state?.status !== 'active' || room.seat !== 'A') return;
    devEndUsed = true;
    room.devEnd(devOutcome);
  }, [devOutcome, room]);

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
  /** A seat is still open (A may have left, too): the room waits, and friends can be invited. */
  const waitingForFriend = room.seats?.A === 'empty' || room.seats?.B === 'empty' || !room.seats;
  const names = room.names ?? {};

  if (!state && room.roomId && room.draft && room.seat && room.seats && room.seats.B !== 'empty') {
    return (
      <TeamDraftScreen
        draft={room.draft}
        seat={room.seat}
        names={names}
        partnerAway={room.seats[room.seat === 'A' ? 'B' : 'A'] === 'disconnected'}
        onPick={room.draftPick}
        onFinish={room.draftFinish}
        onBack={leave}
        account={account}
        playerName={playerName}
        playerAvatar={playerAvatar}
      />
    );
  }

  if (!state) {
    const online = room.connection === 'online';
    return (
      <ParkScreen as="div" className={`${styles.lobbyRoot} menu-theme`}>
        <ParkPanel className={styles.lobby}>
          <ParkTopBar venue="team" onBack={leave} />
          <span className={styles.kicker}>You and a friend</span>
          <h1 className="park-title">2v1 vs the bot</h1>
          <p className={styles.lede}>
            Team up against one bigger bot army on a 12x8 board. Each of you has two kings and an HP bar. Mate the bot to win. Always casual.
          </p>
          <ConnectionLine connection={room.connection} onRetry={room.reconnect} />
          {room.roomId ? (
            <div className={`park-card ${styles.roomBox}`}>
              <span className={styles.sectionLabel}>Room code</span>
              <div className={styles.codeRow}>
                <span className={styles.code}>{room.roomId}</span>
                <Plank
                  onClick={() => {
                    playClick();
                    void copyText(teamLink(room.roomId!)).then(ok => setCopied(ok ? 'ok' : 'failed'));
                  }}
                >
                  {copied === 'ok' ? 'Link copied' : 'Copy link'}
                </Plank>
              </div>
              {copied === 'failed' && (
                <p className={styles.hint} role="status">Copy failed. Share the room code instead.</p>
              )}
              <p className={styles.hint}>
                {waitingForFriend
                  ? `${waitingHint(invite?.friends.length ?? 0, account !== null)} You are Friend ${room.seat}. The game starts when they join.`
                  : 'Your friend is here. Getting the table ready…'}
              </p>
              {waitingForFriend && invite && <TeamInvite roomId={room.roomId} friends={invite.friends} send={invite.send} />}
            </div>
          ) : (
            <>
              <span className={styles.sectionLabel} id="team-type">Game type</span>
              <RadioGroup className={styles.toggleRow} aria-labelledby="team-type">
                {[
                  { draft: true, label: 'Modifier draft' },
                  { draft: false, label: 'Standard rules' },
                ].map(option => (
                  <button
                    key={option.label}
                    type="button"
                    role="radio"
                    aria-checked={withDraft === option.draft}
                    className={`${styles.toggle} ${withDraft === option.draft ? `${styles.toggleOn} park-chip-on` : ''}`}
                    onClick={() => {
                      playClick();
                      setWithDraft(option.draft);
                    }}
                  >
                    {option.label}
                  </button>
                ))}
              </RadioGroup>
              <Plank
                primary
                className={styles.create}
                disabled={!online}
                onClick={() => {
                  playClick();
                  room.createRoom(withDraft);
                }}
              >
                Create 2v1 room
              </Plank>
              <div className={styles.divider}><span>or join one</span></div>
              <form
                className={styles.joinRow}
                onSubmit={event => {
                  event.preventDefault();
                  if (!code.trim()) return;
                  playClick();
                  room.joinRoom(code);
                }}
              >
                <input
                  className={styles.codeInput}
                  value={code}
                  onChange={event => setCode(event.target.value.toUpperCase())}
                  placeholder="Room code"
                  maxLength={5}
                  aria-label="2v1 room code"
                  autoCapitalize="characters"
                  spellCheck={false}
                />
                <Plank type="submit" disabled={!online || !code.trim()}>
                  Join
                </Plank>
              </form>
            </>
          )}
          {joinNote && <p className={styles.hint} role="status">{joinNote}</p>}
          {room.error && <p className={styles.error} role="alert">{room.error}</p>}
        </ParkPanel>
      </ParkScreen>
    );
  }

  const mine = isMyTurn(state, room.seat);
  const friends = friendStatuses(state, names);

  return (
    <div className={appStyles.app}>
      <MatchTopBar onBack={leave} onSettings={onSettings} backLabel="Leave the match for the menu">
        <span className={appStyles.phase}>2v1 · {room.roomId}</span>
      </MatchTopBar>
      {splash && (() => {
        const outcome = splashOutcome(getWinner(state), 'white');
        if (endedByPayoff(state))
          return <GrandFinish key={state.id} id={state.id} mine={outcome !== 'lose'} onDone={() => setSplash(false)} />;
        return outcome ? <ResultSplash outcome={outcome} line={turnLine(state, room.seat, names)} mate={state.status === 'checkmate'} onDone={() => setSplash(false)} /> : null;
      })()}
      {!splash && !seeBoard && (() => {
        const result = teamResult(state, room.seat, names);
        return result ? (
          <ResultCard
            fixed
            revealKey={state.id}
            {...result}
            actionLabel="Leave room"
            onAction={leave}
            onSeeBoard={() => setSeeBoard(true)}
            links={
              <button type="button" className={cardStyles.overlayLink} onClick={() => { playClick(); openChat(); }}>
                Team chat
              </button>
            }
          >
            {levelUps.rows.length > 0 && <LevelUpList rows={levelUps.rows} onPick={id => onCardPick?.(id)} onLater={levelUps.later} />}
          </ResultCard>
        ) : null;
      })()}
      <main className={`${appStyles.main} ${styles.main}`}>
        <h1 className={appStyles.srOnly}>Two against one match</h1>
        <div className={styles.friends}>
          {friends.map(friend => (
            <div key={friend.seat} className={`on-dark ${styles.friend} ${friend.out ? styles.out : ''}`} data-seat={friend.seat}>
              <div className={styles.friendHead}>
                <span className={styles.friendName}>
                  <span className={`${styles.seatChip} ${friend.seat === room.seat ? styles.seatMine : ''}`} aria-hidden="true">{friend.seat}</span>
                  <span className={styles.friendLabel} title={friend.name}>{friend.name}</span>
                </span>
                {/* Second line, the same in both banners: "You" on yours, then the streak and the kings. */}
                <span className={styles.youSlot}>
                  {friend.seat === room.seat && <span className={styles.youTag}><span className={styles.srOnly}>(</span>You<span className={styles.srOnly}>)</span></span>}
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
        <p ref={turnRef} className={`${styles.turn} ${mine ? styles.turnMine : ''}`} role="status" data-testid="team-turn">
          {turnLine(state, room.seat, names)}
        </p>
        {/* 2v1: the bot plays Black. Its cards, as the Modifiers drawer lists them. */}
        {opponentCardRows(state, 'black').length > 0 && (
          <div className={styles.botCards}>
            <span>The bot's cards</span>
            <OpponentCards state={state} opponent="black" name="The bot" />
          </div>
        )}
        <SkyChips state={state} className={styles.chips} />
        {room.seat && (
          <p className={styles.seatHint}>
            Your pieces wear a solid <span className={`${styles.seatChip} ${styles.seatMine}`}>{room.seat}</span> tag. Your friend's wear a white one.
          </p>
        )}
        {viewButtons && (
          <RadioGroup className={`${lobby.modeRow} ${styles.viewRow}`} aria-label="Board view">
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
          </RadioGroup>
        )}
        <div ref={half.wrapRef} className={`${styles.boardWrap} ${zoomed ? `${styles.zoomed} ${cutSide(shownView) === 'left' ? styles.cutLeft : styles.cutRight}` : ''}`} data-testid="team-board-view">
          <div
            ref={half.innerRef}
            className={zoomed ? `${styles.zoomInner} ${shownView === 'right' && !half.size ? styles.panRight : ''} ${glide ? styles.glide : ''}` : undefined}
            style={zoomed && half.size ? halfViewStyle(half.size, shownView === 'right') : undefined}
          >
          <Board
            mySeat={room.seat}
            state={state}
            onMove={room.sendMove}
            controlColor="white"
            orientation="white"
            readOnly={!mine}
            reserveAbilityRoom
            onInfo={setInfo}
            notice={info}
            showLegalMoves={settings.showLegalMoves}
            autoQueen={settings.autoQueen}
            showCoordinates={settings.showCoordinates}
            board3d={settings.board3d}
            focus3d={focus3d}
            onBoard3d={setActive3d}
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
          {state.status !== 'active' && (
            <>
              <button ref={showResultRef} className={lobby.secondary} onClick={() => { playClick(); setSeeBoard(false); }}>Show result</button>
              <button className={lobby.primary} onClick={leave}>Leave room</button>
            </>
          )}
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
            <input ref={chatInput} className={`${lobby.input} ${styles.chatInput}`} value={chatText} onChange={event => setChatText(event.target.value)} placeholder="Message your friend" aria-label="Chat message" maxLength={MAX_CHAT_CHARS} />
            <button className={lobby.secondary} type="submit" disabled={!chatText.trim()}>Send</button>
          </form>
        </section>
      </main>
    </div>
  );
}
