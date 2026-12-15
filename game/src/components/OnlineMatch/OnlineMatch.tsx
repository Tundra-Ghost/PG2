import { RadioGroup } from '../../a11y/radioGroup';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import MatchTopBar from '../MatchTopBar/MatchTopBar';
import { TIME_CONTROL_IDS, TIME_CONTROLS, chessEngine, quirkChoiceOptions, getStreak, getWinner, type ChatMessage, type Color, type GameSummary, type MatchKind, type MatchRecord, type TimeControlId } from '@pigeon-chess/game-core';
import ChessClock, { liveRemaining, useClockNow } from '../ChessClock/ChessClock';
import { menuTrackFor, setMusic } from '../../music';
import { battleTrack, isTense, useMatchMusic } from '../../useMatchMusic';
import { latestFeedLine, type MatchChatEntry } from '../../matchFeed';
import { MatchDrawerBar, MatchTicker, useMatchDrawer } from '../MatchDrawer/MatchDrawer';
import { latestCardEvent } from '../ModifierPanel/firedCards';
import { DialogueStage, useDialogueQueue } from '../DialogueBox/DialogueBox';
import VsIntro from '../VsIntro/VsIntro';
import type { AppSettings } from '../../settings';
import { useSkinChoice } from '../../skins/choice';
import { matchSkins } from '../../skins/packs';
import { playClick } from '../../sound';
import { useOnlineRoom } from '../../online/useOnlineRoom';
import { declinedNotice, drawDeclineNotes, latestDecline } from '../../online/drawDeclines';
import { draftViewFor } from '../../online/draftView';
import { RATING_WAIT_MS, ratingResultText, withRating } from '../../online/matchKind';
import { isFinished, resultFor, type GameSurveyContext } from '../../online/survey';
import PostGameSurvey from '../PostGameSurvey/PostGameSurvey';
import Board from '../Board/Board';
import ModifierPanel from '../ModifierPanel/ModifierPanel';
import { pigeonAvatarSrc } from '../PigeonAvatar/pigeonAvatarSrc';
import DraftScreen from '../DraftScreen/DraftScreen';
import StallLeave from './StallLeave';
import QuirkChoice from '../QuirkChoice/QuirkChoice';
import { quirkChoiceRows, quirkChoiceText } from '../QuirkChoice/quirkChoiceView';
import LevelUpList from '../GameStatus/LevelUpList';
import { useOnlineLevelUps } from '../../onlineLevelUps';
import GameStatus from '../GameStatus/GameStatus';
import { discordShareNote, shareToDiscord } from '../../discordShare';
import MoveHistory from '../MoveHistory/MoveHistory';
import OpponentCards from '../OpponentCards/OpponentCards';
import { opponentCardRows } from '../OpponentCards/opponentCards';
import PlayerBanner from '../PlayerBanner/PlayerBanner';
import appStyles from '../../App.module.css';
import styles from './OnlineMatch.module.css';
import { ConnectionLine } from './ConnectionLine';
import TurnAlertsAsk from './TurnAlertsAsk';
import ReportPlayer from '../Conduct/ReportPlayer';
import LoadingScreen from '../LoadingScreen/LoadingScreen';
import { backFromFinding, findingStep } from '../../online/findingRoom';
import type { MatchOutcome, OnlineMatchResult } from '../../profile';
import { ParkTopBar } from '../ParkUI/ParkUI';

/** Lobby buttons: the park's wooden planks (park-skin.css), the main action in Play blue. */
const PRIMARY = `park-plank is-primary ${styles.action}`;
const SECONDARY = `park-plank ${styles.action}`;

function onlineOutcome(status: string): MatchOutcome {
  if (status === 'checkmate' || status === 'draw' || status === 'timeout' || status === 'resigned') return status;
  return 'abandoned';
}

interface OnlineMatchProps {
  /** From the result card's Card Mastery rows: the card's page in the Scrapbook, to pick its Style or Quirk. */
  onCardPick?: (cardId: string) => void;
  playerName: string;
  /** This player's own pigeon avatar as an image, from their Scrapbook. */
  playerAvatar: string | null;
  /** This player's own pigeon parts. A guest sends them so the opponent sees the same pigeon. */
  pigeon?: Partial<Record<string, string>> | null;
  /** The signed-in account, or null for a guest. */
  account: string | null;
  /** A room to sit down in once connected (from a friend's invite or a challenge). */
  joinRoomId?: string | null;
  onJoined?: () => void;
  /** Opens 2v1: you and a friend against the bot (#256). */
  onTeam?: () => void;
  /** Opens the 2v1 screen and joins this room (a 2v1 code typed in the join box). */
  onTeamJoin?: (code: string) => void;
  /** Turns post-game surveys off (from the survey's "don't ask" link). */
  onStopSurveys: () => void;
  /** The signed-in player's ELO as the server has it, sent whenever it is known or changes. */
  onRating?: (elo: number) => void;
  /** A game ended while on screen: the server has judged it for achievements. */
  /** A game this player watched end. `result` is for the profile's stats and history. */
  onGameEnd?: (result: OnlineMatchResult) => void;
  /** Opens a finished game's replay (#274). */
  onWatchReplay?: (record: MatchRecord) => void;
  /** Pinned achievements (#275), shown on the result card. */
  tracker?: ReactNode;
  settings: AppSettings;
  /** Ask once, on leaving a game that is still going, whether to turn on turn alerts. */
  askTurnAlerts?: boolean;
  onTurnAlertsAnswer?: (yes: boolean) => void;
  onBack: () => void;
  onSettings: () => void;
}

/**
 * Online two-player match (TDD P0-03, with the P1-03 modifier draft).
 * Every pick and move goes to the server; the screen only shows what the server sends.
 */
/** What the draft says about Trinkets in a casual game (owner decision 1). Nothing when nobody turned them on. */
export function upgradedNote(kind: string | null, upgraded: Record<'white' | 'black', boolean> | null): string | null {
  if (kind !== 'casual' || !upgraded || (!upgraded.white && !upgraded.black)) return null;
  return upgraded.white && upgraded.black
    ? 'Trinkets on: you both turned on Upgraded cards.'
    : 'Trinkets come in only if you both turn on Upgraded cards.';
}

export default function OnlineMatch({
  playerName,
  playerAvatar,
  pigeon,
  account,
  joinRoomId,
  onJoined,
  onTeam,
  onTeamJoin,
  onStopSurveys,
  onRating,
  onGameEnd,
  onWatchReplay,
  tracker,
  settings,
  askTurnAlerts = false,
  onTurnAlertsAnswer,
  onBack,
  onSettings,
  onCardPick,
}: OnlineMatchProps) {
  const room = useOnlineRoom(account, settings.upgradedCards, pigeon ?? null);
  const levelUps = useOnlineLevelUps(room.masteryGain, room.roomId && room.state ? `${room.roomId}:${room.state.id}` : null);
  // Skin packs (#245): your board and pieces, and the opponent's pieces and move effect.
  const ownSkins = useSkinChoice();
  const othersKey = JSON.stringify(room.skins);
  const boardSkins = useMemo(
    () => matchSkins(ownSkins, room.color, room.skins, settings.showOpponentSkins),
    // othersKey stands in for room.skins, which is a new object with every snapshot.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ownSkins, room.color, othersKey, settings.showOpponentSkins],
  );
  const onGameEndRef = useRef(onGameEnd);
  onGameEndRef.current = onGameEnd;
  const myRating = room.color ? (room.ratings?.[room.color] ?? null) : null;

  useEffect(() => {
    if (account && myRating !== null) onRating?.(myRating);
  }, [account, myRating, onRating]);

  // A ranked result that never arrives (server error, lost connection) must not say "updating" forever.
  const awaitingRating =
    room.kind === 'ranked' && !!room.state && isFinished(room.state) && room.ratingChange === null && !room.ratingFailed;
  const [ratingStalled, setRatingStalled] = useState(false);
  useEffect(() => {
    setRatingStalled(false);
    if (!awaitingRating) return;
    const timer = window.setTimeout(() => setRatingStalled(true), RATING_WAIT_MS);
    return () => window.clearTimeout(timer);
  }, [awaitingRating, room.roomId]);
  const [surveyFor, setSurveyFor] = useState<GameSurveyContext | null>(null);
  /** The finished game the result card offers a debrief for, until it is taken. */
  const [debriefReady, setDebriefReady] = useState<GameSurveyContext | null>(null);
  /** The last status seen per room, so only a game that ends while watched asks. */
  const lastStatus = useRef<{ roomId: string; status: string } | null>(null);

  useEffect(() => {
    const state = room.state;
    if (!state || !isFinished(state)) setDebriefReady(null);
    if (!state || !room.roomId || !room.color) return;
    const previous = lastStatus.current;
    lastStatus.current = { roomId: room.roomId, status: state.status };
    if (!isFinished(state)) return;
    if (!previous || previous.roomId !== room.roomId || previous.status !== 'active') return;
    const opponent = room.names?.[room.color === 'white' ? 'black' : 'white'] ?? null;
    onGameEndRef.current?.({
      matchId: `online:${room.roomId}:${state.id}`,
      opponentName: opponent ?? 'Opponent',
      result: resultFor(state, room.color),
      outcome: onlineOutcome(state.status),
      moveCount: state.moveHistory.length,
      draftedModifierIds: room.draft ? [...room.draft.picks[room.color]] : [],
    });
    if (!settings.postGameSurveys) return;
    const context: GameSurveyContext = {
      mode: 'online',
      modifierIds: state.activeModifiers.map(mod => mod.id),
      result: resultFor(state, room.color),
      details: { room: room.roomId, moves: state.moveHistory.length, ending: state.status, signedIn: Boolean(account) },
    };
    // Offered on the result card, never opened by itself, so the final board shows first.
    setDebriefReady(context);
  }, [room.state, room.roomId, room.color, room.names, room.draft, settings.postGameSurveys, account]);

  // A room opened from outside (a friend's invite, the Ongoing list). A 2v1 room opens the 2v1 screen.
  const roomKindRef = useRef(room.roomKind);
  roomKindRef.current = room.roomKind;
  const onTeamJoinRef = useRef(onTeamJoin);
  onTeamJoinRef.current = onTeamJoin;
  // Dropped if the player leaves this screen first. Not on a re-run: onJoined clears joinRoomId
  // straight away, and that must not drop the answer. `asking` stops a double ask (StrictMode).
  const asking = useRef<string | null>(null);
  useEffect(() => {
    if (!joinRoomId || room.connection !== 'online' || asking.current === joinRoomId) return;
    const code = joinRoomId;
    onJoined?.();
    if (!onTeamJoinRef.current) {
      room.resumeGame(code);
      return;
    }
    asking.current = code;
    void roomKindRef.current(code).then(
      kind => {
        asking.current = null;
        if (!mounted.current) return;
        if (kind === 'team') onTeamJoinRef.current?.(code);
        else room.resumeGame(code);
      },
      () => {
        asking.current = null;
        if (mounted.current) setFinding(false);
      },
    );
  }, [joinRoomId, room.connection, room.resumeGame, onJoined]);
  // A room opened by link or Resume: the loading screen shows until the room arrives, instead of
  // the lobby flashing first. It gives way on an error, when the server is out of reach, or after 12 s.
  const [finding, setFinding] = useState(Boolean(joinRoomId));
  // The error showing when the ask began: an old one must not end the wait at once.
  const errorAtAsk = useRef(room.error);
  useEffect(() => {
    // Only a new link or Resume starts a wait, so room.error is read here, not watched.
    if (!joinRoomId) return;
    errorAtAsk.current = room.error;
    setFinding(true);
  }, [joinRoomId]);
  useEffect(() => {
    const step = findingStep({
      roomId: room.roomId,
      hasState: Boolean(room.state),
      error: room.error,
      errorAtAsk: errorAtAsk.current,
      connection: room.connection,
    });
    errorAtAsk.current = step.errorAtAsk;
    if (step.stop) setFinding(false);
  }, [room.roomId, room.state, room.error, room.connection]);
  useEffect(() => {
    if (!finding) return;
    const timer = window.setTimeout(() => setFinding(false), 12000);
    return () => window.clearTimeout(timer);
  }, [finding]);
  // The join box's answer can come after the player left this screen: it is dropped then.
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const [code, setCode] = useState('');
  const [joining, setJoining] = useState(false);
  const [withDraft, setWithDraft] = useState(true);
  const [timeControl, setTimeControl] = useState<TimeControlId>('blitz');
  const clockNow = useClockNow(room.clock?.running != null && room.state?.status === 'active');
  // Music: the lobby keeps the menu track; a game on the board gets battle music.
  const choosingNow = !!room.choosing && (room.choosing.white.length > 0 || room.choosing.black.length > 0);
  const playing = !!room.state && !!room.color && !(room.draft && room.draft.turn !== null) && !choosingNow;
  useEffect(() => {
    if (!playing) setMusic(menuTrackFor(new Date().getHours()));
  }, [playing]);
  const myClockLeft = playing && room.clock && room.clock.control !== 'untimed' ? liveRemaining(room.clock, room.color!, room.clockAt, clockNow) : null;
  useMatchMusic({
    on: playing,
    track: battleTrack({ control: room.timeControl, ranked: room.kind === 'ranked' }),
    tense: playing && isTense(chessEngine.isInCheck(room.state!, room.color!), myClockLeft),
    winner: room.state ? getWinner(room.state) : null,
    me: room.color,
    // A room counts as opened when its first board state arrives, so a finished game opened later stays quiet.
    gameId: room.state ? room.roomId : null,
    clockLeft: myClockLeft,
  });
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (room.error) setInfoMessage(room.error);
  }, [room.error]);

  useEffect(() => {
    if (!infoMessage) return;
    const timer = setTimeout(() => setInfoMessage(null), 2200);
    return () => clearTimeout(timer);
  }, [infoMessage]);

  const [askingAlerts, setAskingAlerts] = useState(false);
  /** Leaves the room. Callers play their own click (the draft's Back and the result card's button already do). */
  function leave() {
    // A game still going: the one moment a turn alert makes sense. Asked once, ever.
    if (askTurnAlerts && onTurnAlertsAnswer && !askingAlerts && room.state?.status === 'active' && room.state.moveHistory.length > 0 && room.seats?.black && room.seats.black !== 'empty') {
      setAskingAlerts(true);
      return;
    }
    leaveNow();
  }
  function leaveNow() {
    // Leaving also stops a search, or calls off a just-found ranked match (see room.leave).
    room.leave();
    onBack();
  }
  function answerAlerts(yes: boolean) {
    onTurnAlertsAnswer?.(yes);
    leaveNow();
  }

  const opponentColor = room.color === 'white' ? 'black' : 'white';
  const opponentSeat = room.seats?.[opponentColor] ?? 'empty';
  const inGame = room.state && room.color && opponentSeat !== 'empty';
  const opponentAccount = room.names?.[opponentColor] ?? null;
  const opponentName = opponentAccount ?? 'Opponent';
  // The pigeon from their avatar editor, which the room sends. None sent: the default pigeon.
  const avatarsKey = JSON.stringify(room.avatars);
  const opponentAvatar = useMemo(
    () => pigeonAvatarSrc(room.avatars?.[opponentColor] ?? {}),
    // avatarsKey stands in for room.avatars, a new object with every snapshot.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [avatarsKey, opponentColor],
  );
  const myAvatar = useMemo(
    () => playerAvatar ?? (room.color ? pigeonAvatarSrc(room.avatars?.[room.color]) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [playerAvatar, avatarsKey, room.color],
  );
  const chatEntries = useMemo(
    () =>
      room.color
        ? toChatEntries(room.chat, room.color, { name: playerName, avatar: myAvatar }, { name: opponentName, avatar: opponentAvatar })
        : [],
    [room.chat, room.color, playerName, myAvatar, opponentName, opponentAvatar],
  );
  const declineNotes = useMemo(
    () => (room.color ? drawDeclineNotes(room.drawDeclines, room.color, opponentName, room.chat) : []),
    [room.drawDeclines, room.color, opponentName, room.chat],
  );
  const drawer = useMatchDrawer(chatEntries);
  const dialogue = useDialogueQueue(chatEntries);
  const [panelCollapsed, setPanelCollapsed] = useState(false);

  if (!inGame && finding) return <LoadingScreen title="Online" line="Finding your table…" server onBack={() => backFromFinding(room, onBack)} />;

  if (!inGame) {
    return (
      <div className={`${styles.root} menu-theme park-screen`}>
        <div className={`park-panel ${styles.card}`}>
          <ParkTopBar onBack={() => { playClick(); leave(); }} />
          <h1 className="park-title">Play online</h1>
          {room.closedNotice && (
            <div className={styles.closedNotice} role="alert">
              <p>{room.closedNotice}</p>
              <button type="button" className={styles.closedDismiss} onClick={() => { playClick(); room.dismissClosedNotice(); }}>
                OK
              </button>
            </div>
          )}
          <p className={styles.lede}>Find a ranked opponent or play a friend. Draft modifiers first, or play standard chess.</p>

          <ConnectionLine connection={room.connection} onRetry={room.reconnect} />
          <p className={styles.hint}>
            {account
              ? `Signed in as ${account}. Your games follow you to any device.`
              : 'Playing as a guest: games are saved on this device.'}
          </p>

          {room.roomId ? (
            <div className={styles.waiting}>
              <div className={styles.kindRow}>
                <span className={styles.label}>Room code</span>
                {room.kind && <KindBadge kind={room.kind} />}
              </div>
              <div className={styles.codeRow}>
                <span className={styles.code}>{room.roomId}</span>
                <button
                  className={SECONDARY}
                  onClick={() => {
                    void navigator.clipboard?.writeText(room.roomId ?? '');
                    setCopied(true);
                  }}
                >
                  {copied ? 'Copied' : 'Copy'}
                </button>
              </div>
              <p className={styles.hint}>
                Send this code to your opponent. You play White.
                {room.draft ? ' You both draft modifiers once they join.' : ''} Waiting for them to join.
                {room.kind === 'ranked' ? ' A guest opponent makes it Casual.' : ''}
              </p>
            </div>
          ) : room.searching ? (
            <div className={styles.waiting} role="status">
              <span className={styles.label}>
                Ranked · {TIME_CONTROLS[room.searching].name}
                {room.searching !== 'untimed' ? ` ${TIME_CONTROLS[room.searching].short}` : ''}
              </span>
              <p className={styles.hint}>Looking for an opponent who wants the same game. You can wait here.</p>
              <button className={SECONDARY} onClick={() => { playClick(); room.cancelMatch(); }}>
                Stop looking
              </button>
            </div>
          ) : (
            <>
              <RadioGroup className={`${styles.modeRow} ${styles.lobbyModes}`} aria-label="Game type">
                {[
                  { draft: true, label: 'Modifier draft' },
                  { draft: false, label: 'Standard chess' },
                ].map(option => (
                  <button
                    key={option.label}
                    role="radio"
                    aria-checked={withDraft === option.draft}
                    className={`${styles.modeBtn} ${withDraft === option.draft ? `${styles.modeOn} park-chip-on` : ''}`}
                    onClick={() => {
                      playClick();
                      setWithDraft(option.draft);
                    }}
                  >
                    {option.label}
                  </button>
                ))}
              </RadioGroup>
              <RadioGroup className={styles.clockRow} aria-label="Time control">
                {TIME_CONTROL_IDS.map(id => (
                  <button
                    key={id}
                    role="radio"
                    aria-checked={timeControl === id}
                    className={`${styles.modeBtn} ${styles.clockBtn} ${timeControl === id ? `${styles.modeOn} park-chip-on` : ''}`}
                    onClick={() => {
                      playClick();
                      setTimeControl(id);
                    }}
                  >
                    <span>{TIME_CONTROLS[id].name}</span>
                    <span className={styles.clockShort}>{TIME_CONTROLS[id].short}</span>
                  </button>
                ))}
              </RadioGroup>
              {account && (
                <button
                  className={PRIMARY}
                  disabled={room.connection !== 'online'}
                  onClick={() => {
                    playClick();
                    room.findMatch(timeControl, withDraft);
                  }}
                >
                  Find ranked game
                </button>
              )}
              <button
                className={account ? SECONDARY : PRIMARY}
                disabled={room.connection !== 'online'}
                onClick={() => {
                  playClick();
                  room.createRoom(withDraft, timeControl);
                }}
              >
                Create room
              </button>
              <p className={styles.hint}>
                {account
                  ? 'Ranked games change both Elo ratings. A room you share is Ranked too if your opponent is signed in. Friend challenges are Casual.'
                  : 'Guest games are Casual and never change Elo. Sign in to play Ranked.'}
              </p>

              {onTeam && (
                <button className={SECONDARY} onClick={() => { playClick(); onTeam(); }}>
                  2v1: you and a friend vs the bot
                </button>
              )}

              <div className={styles.divider}><span>or join a 1v1 or 2v1 room</span></div>

              <form
                className={styles.joinRow}
                onSubmit={event => {
                  event.preventDefault();
                  if (!code.trim() || joining) return;
                  playClick();
                  // One box for both: a 2v1 code opens the 2v1 room, anything else joins a 1v1 room.
                  setJoining(true);
                  void room.roomKind(code).then(kind => {
                    if (!mounted.current) return;
                    setJoining(false);
                    if (kind === 'team' && onTeamJoin) onTeamJoin(code.trim().toUpperCase());
                    else room.joinRoom(code);
                  });
                }}
              >
                <input
                  className={`${styles.input} ${styles.codeInput}`}
                  value={code}
                  onChange={event => setCode(event.target.value.toUpperCase())}
                  placeholder="Room code"
                  maxLength={5}
                  aria-label="Room code"
                  autoCapitalize="characters"
                  spellCheck={false}
                />
                <button className={SECONDARY} type="submit" disabled={room.connection !== 'online' || !code.trim() || joining}>
                  {joining ? 'Joining…' : 'Join'}
                </button>
              </form>
            </>
          )}

          {!room.roomId && room.savedGames.length > 0 && (
            <SavedGames
              games={room.savedGames}
              onResume={room.resumeGame}
              onForget={account ? undefined : room.forgetGame}
            />
          )}

          {room.error && <p className={styles.error}>{room.error}</p>}
        </div>
      </div>
    );
  }

  const state = room.state!;
  const myColor = room.color!;
  // A drafted game gets the modifier panel, like a bot game.
  const hasPanel = room.draft !== null || state.activeModifiers.length > 0;
  const roomMastery = room.mastery
    ? { ...(room.mastery.white ? { white: room.mastery.white } : {}), ...(room.mastery.black ? { black: room.mastery.black } : {}) }
    : undefined;
  const roomStyles = room.styles
    ? { ...(room.styles.white ? { white: room.styles.white } : {}), ...(room.styles.black ? { black: room.styles.black } : {}) }
    : undefined;
  const opponentAway = opponentSeat === 'disconnected';
  // A declined draw offer (#1206): the ticker and, for the side that offered, the status bar,
  // until the next move or a new offer.
  const plies = state.moveHistory.length;
  const offerOpen = room.drawOffer !== null;
  const declineLine = state.status === 'active' ? latestDecline(room.drawDeclines, myColor, opponentName, plies, offerOpen) : null;
  const declineNotice = state.status === 'active' ? declinedNotice(room.drawDeclines, myColor, opponentName, plies, offerOpen) : null;

  // The opponent holds up the draft or a start choice: after 90 seconds, leave unrated.
  // Leaving lands in the online lobby, which says the game ended unrated.
  const stallBar = (what: 'pick' | 'choice', placement: 'dock' | 'inline') => (
    <StallLeave stall={room.stall} myColor={myColor} receivedAt={room.clockAt} opponentName={opponentName} what={what} placement={placement} onLeave={room.leaveUnrated} />
  );

  if (room.draft && room.draft.turn !== null) {
    const draft = room.draft;
    return (
      <>
        <DraftScreen
          account={account}
          playerName={playerName}
          playerAvatar={myAvatar}
          opponentName={opponentName}
          onBack={leave}
          banner={stallBar('pick', 'dock')}
          quirks={room.quirks && room.color ? { player: room.quirks[room.color], opponent: room.quirks[room.color === 'white' ? 'black' : 'white'] } : undefined}
          online={{
            ...draftViewFor(draft, myColor),
            onPick: room.draftPick,
            onFinish: room.draftFinish,
            onRandom: room.draftRandom,
            opponent: {
              avatar: opponentAvatar,
              rating: room.ratings?.[opponentColor] ?? null,
              away: opponentAway,
            },
          }}
        />
        {infoMessage && <p className={styles.draftError} role="alert">{infoMessage}</p>}
        {upgradedNote(room.kind, room.upgraded) && <p className={styles.draftNote} role="status">{upgradedNote(room.kind, room.upgraded)}</p>}
      </>
    );
  }

  // A Quirk's start choice (Tailor's Choice) comes after the draft and before the board is shown, for both players.
  if (choosingNow) {
    const mine = room.choosing![myColor][0];
    const text = quirkChoiceText(mine ?? '', state, myColor);
    return (
      <>
        <QuirkChoice
          {...text}
          rows={mine ? quirkChoiceRows(state, quirkChoiceOptions(state, myColor, mine)) : []}
          onChoose={value => {
            playClick();
            room.quirkChoose(mine!, value);
          }}
          notice={mine ? undefined : stallBar('choice', 'inline')}
          {...(mine ? {} : { waiting: opponentAway ? `${opponentName} left while making a choice for one of their Quirks. You can wait or leave.` : `${opponentName} is making a choice for one of their Quirks. The board shows once they are done.` })}
          onBack={() => { playClick(); leave(); }}
        />
        {infoMessage && <p className={styles.draftError} role="alert">{infoMessage}</p>}
      </>
    );
  }

  return (
    <div className={appStyles.app}>
      <MatchTopBar onBack={() => { playClick(); leave(); }} onSettings={onSettings} backLabel="Leave the match for the menu">
        <span className={appStyles.phase}>
          Online · {room.roomId}
          {room.timeControl !== 'untimed' ? ` · ${TIME_CONTROLS[room.timeControl].name} ${TIME_CONTROLS[room.timeControl].short}` : ''}
        </span>
        {room.kind && <KindBadge kind={room.kind} />}
      </MatchTopBar>

      <main className={appStyles.main}>
        <h1 className={appStyles.srOnly}>{opponentAccount ? `Online match against ${opponentAccount}` : 'Online match'}</h1>
        <section
          className={`${appStyles.matchHud} ${styles.hud}`}
          // The opponent's cards button moves their clock left on phones; the draw banner stops sooner.
          data-opp-cards={opponentCardRows(state, opponentColor).length > 0 ? '' : undefined}
          data-mobile-tab={drawer.tab} data-drawer={drawer.open ? 'open' : 'closed'}>
          <div className={appStyles.bannerRow}>
            <div className={appStyles.selfSlot}>
            <PlayerBanner
              role={withRating(`You · ${myColor === 'white' ? 'White' : 'Black'}`, room.ratings?.[myColor])}
              name={playerName}
              subtitle={room.connection === 'online' ? 'Connected' : 'Reconnecting...'}
              badge={state.turn === myColor ? 'To move' : 'Waiting'}
              badgeArrive={state.status === 'active'}
              streak={getStreak(state, myColor)}
              portraitLabel={playerName.slice(0, 1).toUpperCase()}
              portraitSrc={myAvatar}
              clock={room.clock ? <ChessClock view={room.clock} color={myColor} receivedAt={room.clockAt} now={clockNow} /> : undefined}
            />
            </div>
            <div className={appStyles.opponentSlot} data-opponent-slot="">
            <PlayerBanner
              role={withRating(`Opponent · ${opponentColor === 'white' ? 'White' : 'Black'}`, room.ratings?.[opponentColor])}
              name={opponentName}
              subtitle={opponentAway ? 'Disconnected. Their seat is held for them.' : 'Connected'}
              badge={state.turn === opponentColor ? 'To move' : 'Standing by'}
              streak={getStreak(state, opponentColor)}
              portraitLabel={opponentName.slice(0, 1).toUpperCase()}
              portraitSrc={opponentAvatar}
              align="right"
              extra={<OpponentCards state={state} opponent={opponentColor} name={opponentName} />}
              clock={room.clock ? <ChessClock view={room.clock} color={opponentColor} receivedAt={room.clockAt} now={clockNow} /> : undefined}
            />
            </div>
          </div>

          {room.drawOffer === opponentColor && state.status === 'active' && (
            // The status bar sits below the board (phones) or below the fold (desktop, #1204), so the
            // offer is repeated near the top: above the board on phones, floating over the player
            // banners on desktop, so the board never moves.
            <div className={styles.drawBanner} role="alert">
              <span className={styles.drawLong}>{opponentName} offers a draw.</span>
              {/* Phones: short, so the banner fits beside the opponent's clock. */}
              <span className={styles.drawShort} aria-hidden="true">Draw?</span>
              {/* Phones show "Draw? Yes No" to fit beside the clock; each name holds both words. */}
              <button className={`park-quiet ${styles.controlBtn}`} aria-label="Yes, accept the draw" onClick={() => { playClick(); room.answerDraw(true); }}>
                <span className={styles.drawLong}>Accept</span><span className={styles.drawShort} aria-hidden="true">Yes</span>
              </button>
              <button className={`park-quiet ${styles.controlBtn}`} aria-label="No, decline the draw" onClick={() => { playClick(); room.answerDraw(false); }}>
                <span className={styles.drawLong}>Decline</span><span className={styles.drawShort} aria-hidden="true">No</span>
              </button>
            </div>
          )}

          <MatchTicker
            line={declineLine ?? latestFeedLine(state, myColor === 'white' ? playerName : opponentName, myColor === 'black' ? playerName : opponentName, myColor)}
            onOpen={() => drawer.setOpen(true)}
            announce={declineLine}
          />
          <MatchDrawerBar drawer={drawer} modifierCount={hasPanel ? state.activeModifiers.length : undefined} cardEvent={latestCardEvent(state)} />
          <DialogueStage entry={dialogue.current} onDismiss={dialogue.dismiss} raised={drawer.open} />
          {room.kind === 'ranked' && state.moveHistory.length === 0 && (
            <VsIntro
              introKey={`${room.roomId}:${state.id}`}
              skip={room.timeControl === 'bullet'}
              left={{ name: playerName, avatar: myAvatar, sub: room.ratings?.[myColor] != null ? `Elo ${room.ratings[myColor]}` : null }}
              right={{ name: opponentName, avatar: opponentAvatar, sub: room.ratings?.[opponentColor] != null ? `Elo ${room.ratings[opponentColor]}` : null }}
            />
          )}

          <div className={hasPanel ? appStyles.stageRow : styles.stageRow}>
            <div className={appStyles.logDock}>
              <MoveHistory
                state={state}
                whiteLabel={myColor === 'white' ? playerName : opponentName}
                blackLabel={myColor === 'black' ? playerName : opponentName}
                chatEntries={chatEntries}
                notes={declineNotes}
                onSendChat={room.sendChat}
                playerAvatarLabel={playerName.slice(0, 1).toUpperCase() || 'P'}
                composerAvatarSrc={myAvatar}
                // The feed puts your moves and chat on your side (#315).
                playerAvatarSrc={myAvatar}
                opponentAvatarSrc={opponentAvatar}
                viewerColor={myColor}
              />
            </div>

            <div className={appStyles.boardOnly}>
              <div className={appStyles.boardShell}>
                <Board
                  state={state}
                  onMove={room.sendMove}
                  onShooGerald={room.shooGerald}
                  onFakeDot={room.pickFakeDot}
                  onTouchPiece={room.touchPiece}
                  onUndo={room.undo}
                  controlColor={myColor}
                  orientation={myColor}
                  onInfo={setInfoMessage}
                  notice={infoMessage}
                  showLegalMoves={settings.showLegalMoves}
                  autoQueen={settings.autoQueen}
                  showCoordinates={settings.showCoordinates}
                  board3d={settings.board3d}
                  skins={boardSkins}
                  cardStyles={roomStyles}
                  cardMastery={roomMastery}
                />
              </div>
            </div>

            {hasPanel && (
              <div className={`${appStyles.modifierDock} ${panelCollapsed ? appStyles.modifierDockCollapsed : ''}`}>
                <div className={appStyles.modifierFill}>
                  {/* Both drafts, Mastery flair (ranked too, cosmetic) and casual Trinkets by side. */}
                  <ModifierPanel
                    state={state}
                    collapsed={panelCollapsed}
                    onToggleCollapsed={() => setPanelCollapsed(prev => !prev)}
                    playerLabel="Your draft"
                    opponentLabel={`${opponentName}'s draft`}
                    playerColor={myColor}
                    mastery={roomMastery}
                    cardStyles={roomStyles}
                  />
                </div>
              </div>
            )}
          </div>

          <div className={appStyles.gameFooter}>
            <GameStatus
              state={state}
              levelKey={room.roomId ? `online:${room.roomId}:${state.id}` : undefined}
              onNewGame={leave}
              onWatchReplay={room.replay && onWatchReplay ? () => onWatchReplay(room.replay!) : undefined}
              onShareDiscord={room.replay ? () => shareToDiscord(room.replay!, room.state).then(discordShareNote) : undefined}
              sides={{ you: myColor, names: { [opponentColor]: opponentName } }}
              turnNames={{ [myColor]: playerName, [opponentColor]: opponentName }}
              tracker={tracker}
              levelUps={levelUps.rows.length > 0
                ? <LevelUpList rows={levelUps.rows} onPick={id => onCardPick?.(id)} onLater={levelUps.later} />
                : null}
              onDebrief={
                debriefReady
                  ? () => {
                      setSurveyFor(debriefReady);
                      setDebriefReady(null);
                    }
                  : undefined
              }
              infoMessage={opponentAway ? 'Opponent disconnected.' : declineNotice}
              infoInTicker={!opponentAway && declineNotice !== null}
              resultNote={ratingResultText(room.kind, room.ratingChange?.[myColor] ?? null, room.ratings?.[myColor] ?? null, {
                failed: room.ratingFailed,
                stalled: ratingStalled,
              })}
              actionLabel="Leave room"
              cardFooter={account && room.roomId && room.names?.[opponentColor]
                ? <ReportPlayer roomId={room.roomId} opponent={room.names[opponentColor]!} />
                : null}
              controls={
                <MatchControls
                  myColor={myColor}
                  drawOffer={room.drawOffer}
                  confirmResign={settings.confirmResign}
                  onResign={room.resign}
                  onOfferDraw={room.offerDraw}
                  onAnswerDraw={room.answerDraw}
                />
              }
            />
          </div>
        </section>
      </main>
      {askingAlerts && <TurnAlertsAsk onAnswer={answerAlerts} />}
      {surveyFor && (
        <PostGameSurvey context={surveyFor} onClose={() => setSurveyFor(null)} onStopAsking={onStopSurveys} />
      )}
    </div>
  );
}

/** "Ranked" or "Casual", so nobody is surprised by a rating change. */
function KindBadge({ kind }: { kind: MatchKind }) {
  const ranked = kind === 'ranked';
  return (
    <span
      className={`${styles.kind} ${ranked ? styles.kindRanked : styles.kindCasual}`}
      title={ranked ? 'This game changes both Elo ratings.' : 'This game never changes Elo.'}
      aria-label={ranked ? 'Ranked: this game changes both Elo ratings.' : 'Casual: this game never changes Elo.'}
    >
      {ranked ? 'Ranked' : 'Casual'}
    </span>
  );
}

interface ChatSide {
  name: string;
  avatar: string | null;
}

/** Server chat as match-log entries, placed after the move they were sent on. */
function toChatEntries(messages: ChatMessage[], myColor: Color, me: ChatSide, opponent: ChatSide): MatchChatEntry[] {
  const perPly = new Map<number, number>();
  return messages.map(message => {
    const index = perPly.get(message.ply) ?? 0;
    perPly.set(message.ply, index + 1);
    const mine = message.color === myColor;
    const side = mine ? me : opponent;
    const author = side.name;
    return {
      id: message.id,
      // Moves sit at ply * 100 and modifier events just after; chat follows them.
      order: message.ply * 100 + 60 + Math.min(index, 39),
      ply: message.ply,
      author,
      text: message.text,
      source: mine ? 'player' : 'bot',
      sourceLabel: 'Opponent',
      avatarLabel: author.slice(0, 1).toUpperCase(),
      portraitSrc: side.avatar,
      dialogueTheme: mine ? 'player' : 'npc',
      shownInDialogue: true,
      spokenLive: true,
    };
  });
}

/** Full moves from the server; an older server only sends plies, so halve those. */
export function moveLabel(game: Pick<GameSummary, 'moveCount' | 'fullMoves'>): string {
  const moves = game.fullMoves ?? Math.ceil(game.moveCount / 2);
  return moves === 1 ? '1 move' : `${moves} moves`;
}

function gameStatusText(game: GameSummary): { text: string; yourTurn: boolean } {
  if (game.status !== 'active') return { text: 'Finished', yourTurn: false };
  if (!game.opponentJoined) return { text: 'Waiting for opponent', yourTurn: false };
  // The draft, or a Quirk's start choice, still runs: nobody has a turn yet.
  if (game.drafting) return { text: 'Getting ready', yourTurn: false };
  return game.turn === game.color
    ? { text: 'Your turn', yourTurn: true }
    : { text: 'Their turn', yourTurn: false };
}

interface SavedGamesProps {
  games: GameSummary[];
  onResume: (roomId: string) => void;
  /** Left out for signed-in players: their games live on the account until they expire. */
  onForget?: (roomId: string) => void;
}

/** Games this browser or account can pick back up, so a match can run over several days. */
function SavedGames({ games, onResume, onForget }: SavedGamesProps) {
  return (
    <section className={styles.savedGames} aria-label="Your games">
      <div className={styles.divider}><span>your games</span></div>
      {games.map(game => {
        const status = gameStatusText(game);
        return (
          <div key={game.roomId} className={styles.savedRow}>
            <div className={styles.savedInfo}>
              <span className={styles.savedCode}>{game.roomId}</span>
              <span className={styles.savedMeta}>
                {game.color === 'white' ? 'White' : 'Black'}
                {game.opponentName ? ` vs ${game.opponentName}` : ''} · {moveLabel(game)}
                {game.kind ? ` · ${game.kind === 'ranked' ? 'Ranked' : 'Casual'}` : ''}
              </span>
            </div>
            <span className={status.yourTurn ? styles.yourTurn : styles.savedStatus}>{status.text}</span>
            <button className={SECONDARY} onClick={() => { playClick(); onResume(game.roomId); }}>
              {game.status === 'active' ? 'Resume' : 'View'}
            </button>
            {onForget && (
              <button
                className={styles.forget}
                aria-label={`Remove game ${game.roomId}`}
                onClick={() => onForget(game.roomId)}
              >
                ×
              </button>
            )}
          </div>
        );
      })}
      <p className={styles.hint}>Games are saved after every move. A game with no moves for 14 days is deleted. In a Ranked game, the player whose turn it was loses.</p>
    </section>
  );
}

interface MatchControlsProps {
  myColor: 'white' | 'black';
  drawOffer: 'white' | 'black' | null;
  confirmResign: boolean;
  onResign: () => void;
  onOfferDraw: () => void;
  onAnswerDraw: (accept: boolean) => void;
}

/** How long the confirm's Resign ignores taps after it opens, so a double tap on Resign can't resign. */
export const RESIGN_CONFIRM_GUARD_MS = 400;

/** Whether a tap on the confirm's Resign counts: not within the guard after the confirm opened. */
export function resignConfirmReady(openedAt: number, now: number): boolean {
  return now - openedAt >= RESIGN_CONFIRM_GUARD_MS;
}

/** Resign and draw offer buttons for an online match (TDD §05). */
function MatchControls({ myColor, drawOffer, confirmResign, onResign, onOfferDraw, onAnswerDraw }: MatchControlsProps) {
  const [confirming, setConfirming] = useState(false);
  const confirmOpenedAt = useRef(0);
  // An opponent's offer replaces the confirm; once answered, the old confirm doesn't come back.
  useEffect(() => {
    if (drawOffer && drawOffer !== myColor) setConfirming(false);
  }, [drawOffer, myColor]);

  if (drawOffer && drawOffer !== myColor) {
    return (
      <div className={styles.controls} role="group" aria-label="Draw offer">
        {/* Phones show the offer in the floating banner; here the words are for screen readers
            only, so the row keeps its one-line height and nothing below moves (#1227). */}
        <span className={`${styles.controlsText} ${styles.offerText}`}>Opponent offers a draw.</span>
        <button className={`park-quiet ${styles.controlBtn}`} onClick={() => { playClick(); onAnswerDraw(true); }}>Accept</button>
        <button className={`park-quiet ${styles.controlBtn}`} onClick={() => { playClick(); onAnswerDraw(false); }}>Decline</button>
      </div>
    );
  }

  if (confirming) {
    return (
      <div className={styles.controls} role="group" aria-label="Confirm resign">
        {/* Short, so the confirm stays on one line on a 360 phone and nothing below it moves (#1205). */}
        <span className={styles.controlsText}>Resign?</span>
        {/* Keep playing comes first, where Resign was, so a double tap doesn't resign. */}
        <button className={`park-quiet ${styles.controlBtn}`} onClick={() => { playClick(); setConfirming(false); }}>Keep playing</button>
        <button
          className={`park-quiet ${styles.controlBtn}`}
          onClick={() => {
            // A double tap on Resign can land here (on desktop it always does): ignore it.
            if (!resignConfirmReady(confirmOpenedAt.current, performance.now())) return;
            playClick();
            setConfirming(false);
            onResign();
          }}
        >
          Resign
        </button>
      </div>
    );
  }

  return (
    <div className={styles.controls}>
      <button
        className={`park-quiet ${styles.controlBtn}`}
        disabled={drawOffer === myColor}
        onClick={() => { playClick(); onOfferDraw(); }}
      >
        {drawOffer === myColor ? 'Draw offered' : 'Offer draw'}
      </button>
      <button
        className={`park-quiet ${styles.controlBtn} ${styles.resignBtn}`}
        onClick={() => {
          playClick();
          if (confirmResign) {
            confirmOpenedAt.current = performance.now();
            setConfirming(true);
          } else onResign();
        }}
      >
        Resign
      </button>
    </div>
  );
}

