import challenger from './assets/menu/pigeon.webp';
import { DEFAULT_AVATAR_BODY } from './gameCoreLite';
import { dev2v1Outcome } from './online/dev2v1';
import { reportUsage } from './online/usage';
import { flushSync } from 'react-dom';
import { changeScreen, navDirection, screenTransitionsOn } from './screenTransition';
import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { ClockView, CoachLesson, Color, GameState, Square, StoryLine } from '@pigeon-chess/game-core';
import type { BoardArrow, BoardPick } from './components/Board/Board';
import type { TimeControlId } from '@pigeon-chess/game-core';
import { getStreak, isStreakFogged } from './gameCoreLite';
import { MODIFIER_IDS, currentRules, avatarSlotsFilled, shownAvatar, masteryLevel, draftMasteryOf, gameFacts, activeQuirk, matchQuirks, matchStyles, matchTrinkets, progressionStats, setsInUse, isFullCrayon, withCosts, type GameFacts } from './gameCoreLite';
import { useAchievements } from './useAchievements';
import { useProgression } from './useProgression';
import { onStoryPaid } from './progression';
import { useFavoriteSync } from './favorites';
import { currentSkins, useSkinSync } from './skins/choice';
import { readPins, togglePin, writePins } from './achievementPins';
import AchievementToast from './components/Achievements/AchievementToast';
import UnlockToast from './components/Achievements/UnlockToast';
import { useUnlockNotices } from './useUnlockNotices';
import UpdateToast from './components/UpdateToast/UpdateToast';
import Notices from './components/Notices/Notices';
import ConductNotice from './components/Conduct/ConductNotice';
import { onBeforeUpdateReload, reloadHold, updatePromptAllowed, saveAndReload, setReloadGate } from './updateCheck';
import { useUpdateCheck } from './useUpdateCheck';
import AchievementTracker from './components/Achievements/AchievementTracker';
import AchievementsScreen from './components/Achievements/AchievementsScreen';
import { createRuntimeRunner, loadGameRuntime, loadedGameRuntime, onGameRuntime, type GameRuntime } from './gameRuntimeLoader';
import ChessClock, { useClockNow } from './components/ChessClock/ChessClock';
import { clockSnapshot, useLocalClock, type ClockRestore, type LocalClock } from './localClock';
import { getBotReaction, getBotSpeaker } from './botChat';
import { activeQuirkName, pickQuirk, quirkMenu } from './quirkBadge';
import { levelUpRows, type LevelUpRow } from './levelUps';
import { noteLevel } from './levelMoment';
import { addNewPicks, clearNewPick } from './newPicks';
import type { BotId } from './opponents';
import { unlockBgm, playClick } from './sound';
import { menuTrackFor, setMusic } from './music';
import { battleTrack, isTense, useMatchMusic } from './useMatchMusic';
import { liveRemaining } from './components/ChessClock/ChessClock';
import type { AppSettings } from './settings';
import { applySettings, loadSettings, saveSettings } from './settings';
import { resolveBotColor } from './botColor';
import { longThinkDelay } from './longThink';
import { fetchWeeklyCard, localWeeklyCard, serverNowMs, type WeeklyCard } from './online/weeklyCard';
import OpeningSettings from './components/SettingsGear/OpeningSettings';
import { SettingsCorner } from './components/SettingsGear/SettingsGear';
import MatchTopBar from './components/MatchTopBar/MatchTopBar';
import { setSettingsOpener } from './components/SettingsGear/settingsCorner';
import { matchIsLive } from './matchLive';
import LeaveMatchDialog from './components/LeaveMatchDialog/LeaveMatchDialog';
import LoadingScreen from './components/LoadingScreen/LoadingScreen';
import { ScreenSkeleton } from './components/LoadState/LoadState';
import { movedYet, shouldAskBeforeLeaving } from './leaveMatch';
import { useAccount } from './online/useAccount';
import { useSocial } from './online/useSocial';
import { alertSupport, enableTurnAlerts, fetchTurnAlertKey, refreshTurnAlerts, roomFromAlertUrl } from './online/turnAlerts';
import { MatchDrawerBar, MatchTicker, useMatchDrawer } from './components/MatchDrawer/MatchDrawer';
import { latestCardEvent } from './components/ModifierPanel/firedCards';
import { DialogueStage } from './components/DialogueBox/DialogueBox';
import Friends from './components/Friends/Friends';
import PostGameSurvey from './components/PostGameSurvey/PostGameSurvey';
import { isFinished, resultFor, type GameSurveyContext } from './online/survey';
import { boardDialogue, flushWaitingLines, withWaitingLines, type MatchChatEntry } from './matchChat';
import type { StoryMatchLine } from './story/storySave';
import { claimStoryMatch, releaseStoryMatch } from './story/storyTabLock';
import type { StoryVoiceMemory } from './story/storyVoices';
import { buildBotProfile } from './matchProfiles';
import BotSelect from './components/BotSelect/BotSelect';
import MainMenu from './components/MainMenu/MainMenu';
import { useFlockSweep } from './components/FlockSweep/FlockSweep';
import ParkFallback from './components/ParkMenu/ParkFallback';
import PlayerBanner from './components/PlayerBanner/PlayerBanner';
import { avatarFor, avatarForSpeaker } from './characters';
import { useDiplomatPortrait } from './components/Story/diplomatMotion';
import { portable } from './portable';
import { ParkTopBar, Plank } from './components/ParkUI/ParkUI';
import LinkAccountGate from './components/LinkAccountGate/LinkAccountGate';
import {
  getProfileLevel,
  getSelectedTitle,
  viktorRank,
  botMatchMode,
  resumedBotMatchMode,
  ensureProfile,
  hasFinishedAMatch,
  recordProfileMatchCompletion,
  recordProfileMatchStart,
  recordProfileOnlineMatch,
  setProfileElo,
  type LocalProfile,
  type MatchMode,
} from './profile';
import styles from './App.module.css';
import { preloadAfterIdle, warmHandFont } from './lazyScreens';
import { toastKey } from './toastKeys';
import VsIntro, { vsIntroMs } from './components/VsIntro/VsIntro';
import { pigeonAvatarSrc } from './components/PigeonAvatar/pigeonAvatarSrc';

// Screens most visits never open load on demand, so the first page is smaller (#243).
const loadSettingsScreen = () => import('./components/Settings/Settings');
const loadOnline = () => import('./components/OnlineMatch/OnlineMatch');
const loadCollection = () => import('./components/CollectionVault/CollectionVault');
const loadPuzzles = () => import('./components/PuzzleScreen/PuzzleScreen');
const loadCoach = () => import('./components/Coach/CoachScreen');
const SettingsScreen = lazy(loadSettingsScreen);
const OnlineMatch = lazy(loadOnline);
const TeamMatch = lazy(() => import('./components/TeamMatch/TeamMatch'));
const CollectionVault = lazy(loadCollection);
const Scrapbook = lazy(() => import('./components/Scrapbook/Scrapbook'));
const SkinsScreen = lazy(() => import('./components/Skins/SkinsScreen'));
const PuzzleScreen = lazy(loadPuzzles);
const CoachScreen = lazy(loadCoach);
const RoadmapScreen = lazy(() => import('./components/Roadmap/RoadmapScreen'));
const AdminScreen = lazy(() => import('./components/Admin/AdminScreen'));
const loadProfileSetup = () => import('./components/ProfileSetup/ProfileSetup');
const ProfileSetup = lazy(loadProfileSetup);
// The Park menu is its own chunk with its art. Players who keep the Park (the default) start
// fetching it at once, in parallel with the rest of start-up; ParkFallback covers the wait.
const TableControls = lazy(() => import('./components/MatchTopBar/TableControls'));
const loadParkMenu = () => import('./components/ParkMenu/Clubhouse');
const ParkMenu = lazy(loadParkMenu);
if (!loadSettings().listMenu) loadParkMenu().catch(() => {});
// Fetched once the menu is idle, so opening them later is instant.
// The game code and the board come first: Play is the most common next step.
preloadAfterIdle([loadGameRuntime, () => import('./components/PhaserBoard/PhaserBoard'), loadSettingsScreen, loadOnline, loadCollection, loadPuzzles, loadProfileSetup, warmHandFont]);
import type { StoryMatchSpec } from './components/Story/StoryScreen';
import { frameLookFor } from './components/GardenFrame/frameLook';
import { appBase, historySaveId, isMatchScreen, pathFor, popTarget, screenFromPath, type Screen } from './routes';
import { stepAfterMatchEnd, stepForScreen, type TutorialStep } from './tutorial';
import { NUDGES, cameoSeen, coachActions, coachDot, laterLessonWaiting, lessonIsOpen, openLessons, graduationLesson, graduationStep, markCoachLessonsSeen, nudgeReturnLabels, handoffDue as readHandoffDue, markCameoSeen, migrateLegacy, needsPlacement, nudgeAllowed, placementLesson, newHereVisible, readCoachMatch, setHandoffDue as writeHandoffDue, writeCoachMatch } from './coach';
import CoachPrompt from './components/Coach/CoachPrompt';
import { ALL_MODIFIERS, GRADUATION_MIN_MOVES, LESSON_SUMMARIES, nextLesson, suggestedTrack, type CoachNudge, type CoachTrack } from './gameCoreLite';
import TutorialCoach from './components/TutorialCoach/TutorialCoach';
import OngoingGames from './components/OngoingGames/OngoingGames';
import { abandonCountsAsLoss, describeOnline, describeSeat, movesPlayed } from './ongoingGames';
import { useOnlineGameList } from './online/useOnlineGameList';
import {
  SAVE_VERSION,
  findSavedDraft,
  findSavedGame,
  newSaveId,
  readSavedGames,
  removeSavedGame,
  saveClock,
  saveGame,
  savedRules,
  type DraftSnapshot,
  type SavedAction,
  type SavedBotGame,
  type SavedClock,
} from './savedBotGames';
import { findReplay, readReplays, recordFinishedGame, removeReplay, saveReplay } from './replays';
import { sharedReplayId } from './replayList';
import { recordIdForLink } from './replayLinks';
import { discordShareNote, shareToDiscord } from './discordShare';
import ReplaysList, { SharedReplayStatus } from './components/ReplaysList/ReplaysList';
import type { MatchRecord, StoryReplayTag } from './gameCoreLite';
import { reportError, setErrorContext, type ErrorContext } from './errorReport';
import { devToastId, friendListUpdate } from './friendAchievements';
import { usePopupWhenFree, useResultMomentHeld } from './components/GameStatus/resultHold';


/** The h1 of the screen on show: one in a main landmark first, never a loading placeholder's or `skip`. */
function screenHeading(skip: Element | null = null): HTMLElement | undefined {
  const all = [...document.querySelectorAll<HTMLElement>('h1')].filter(h => h !== skip && !h.closest('[aria-busy="true"]'));
  return all.find(h => h.closest('main')) ?? all[0];
}

/** Where the game lives, read once: "/play/" on the site. */
const BASE = appBase(window.location.pathname);

/** The address the page opened on. */
const OPENED_ON = screenFromPath(window.location.pathname, BASE);
/** The 2v1 room a shared link opens (#256), e.g. /play/two-v-one?team=ABCDE */
const OPENED_TEAM_ROOM = OPENED_ON === 'team' ? new URLSearchParams(window.location.search).get('team') : null;
/** Dev builds only: ?dev2v1=win or lose ends the 2v1 game once it runs (online/dev2v1.ts). Always null in production. */
const OPENED_DEV_2V1 = dev2v1Outcome(window.location.search, import.meta.env.DEV);
/** The replay a shared link opens (#274), e.g. /play/replay?id=... */
/** The online game a turn alert opens, e.g. /play/online?room=ABCDE */
const OPENED_ROOM = OPENED_ON === 'online' ? roomFromAlertUrl(`online${window.location.search}`) : null;
/** The shared replay's status while it loads: shows the loading screen. */
const REPLAY_LOADING = 'Loading the replay...';
const OPENED_REPLAY_ID = OPENED_ON === 'replay' ? sharedReplayId(window.location.search) : null;
if (OPENED_REPLAY_ID) loadGameRuntime().catch(() => undefined);
/** Set in this tab when a replay is opened from inside the game, so a reload of it is not taken for a shared link. */
const IN_APP_REPLAY_KEY = 'pigeon-chess-replay-in-app';
function readInAppReplay(): string | null {
  try {
    return sessionStorage.getItem(IN_APP_REPLAY_KEY);
  } catch {
    return null;
  }
}
/** Opened from a link someone shared: Back from it has nowhere in the game to go. */
const OPENED_FROM_LINK = OPENED_REPLAY_ID !== null && readInAppReplay() !== OPENED_REPLAY_ID;
// A reload on a match or draft reopens it, which needs the game code: start fetching it now.
if (OPENED_ON === 'game' || OPENED_ON === 'draft') loadGameRuntime().catch(() => undefined);

/** The screen the address opens. A match or draft opens the menu, then the last saved bot game resumes. */
function initialScreen(): Screen {
  // A replay needs the record it was opened with, which a reload does not have.
  // A replay needs its record: a shared link names one, anything else goes to the menu.
  if (OPENED_ON === 'replay') return OPENED_REPLAY_ID ? 'replay' : 'menu';
  return OPENED_ON === 'game' || OPENED_ON === 'draft' ? 'menu' : OPENED_ON;
}

/** Which saved game this tab is showing, so a reload resumes that one and not another tab's. */
const TAB_SAVE_KEY = 'pigeon-chess-tab-save';

function readTabSave(): string | null {
  try {
    return sessionStorage.getItem(TAB_SAVE_KEY);
  } catch {
    return null;
  }
}

function writeTabSave(id: string | null): void {
  try {
    if (id) sessionStorage.setItem(TAB_SAVE_KEY, id);
    else sessionStorage.removeItem(TAB_SAVE_KEY);
  } catch {
    // Storage blocked: a reload opens the menu.
  }
}

/**
 * Stands in for a match until one starts, so the menu needs no engine. The game screen only
 * opens on a match that was started or resumed, so this is never on the board.
 */
const NO_MATCH = {
  id: 'no-match',
  status: 'active',
  turn: 'white',
  moveHistory: [],
  eventHistory: [],
  activeModifiers: [],
  flags: { fullMoveNumber: 1 },
} as unknown as GameState;

/** The game code, which every caller here knows has loaded (it is on the match screen). */
function gameRuntime(): GameRuntime {
  const runtime = loadedGameRuntime();
  if (!runtime) throw new Error('Game code used before it loaded');
  return runtime;
}

/** Screens that cannot show without the game code. They wait for it to load. */
const NEEDS_GAME_RUNTIME: ReadonlySet<Screen> = new Set<Screen>(['draft', 'game', 'ongoing', 'replay', 'story']);

/** The match on the board and every action that led to it, which is what gets saved. */
interface MatchLog {
  state: GameState;
  actions: SavedAction[];
}
type BotSelectMode = 'run' | 'quick' | 'practice' | null;

interface ProfileViewerState {
  profile: LocalProfile;
  editable: boolean;
  heading: string;
  subtitle: string;
  /** Someone else's profile (a bot): only their own titles, not the items this browser owns. */
  notMine?: boolean;
  /** A bot's own portrait art; without it the profile shows the player's pigeon. */
  portraitSrc?: string | null;
}

/** Screens where a friend's challenge banner would interrupt play, or repeat the list (#408). */
const QUIET_SCREENS: ReadonlySet<Screen> = new Set<Screen>(['friends', 'puzzles', 'story', 'replay']);

/** The opponent banner's line in a Story match. */
function storyMeta(spec: StoryMatchSpec): string {
  const tower = spec.tower ?? 1;
  if (spec.boss) return `Tower ${tower} boss`;
  return `Tower ${tower} - ${STORY_PLACES[tower] ?? 'Story'}`;
}

/** Where each Tower's matches are played, for the opponent banner (tower-N.md section 1). */
const STORY_PLACES: Readonly<Record<number, string>> = { 1: 'Saturday Juniors', 2: 'The Clocktower', 3: 'The Old Palm House', 4: 'The Mirror Palace', 5: 'The Pigeon Sanctum' };

function arenaClimate(cards: readonly { id: string }[], last?: string) {
  const weather = (id?: string) => {
    switch (id) {
      case MODIFIER_IDS.winterIsComing:
      case MODIFIER_IDS.letItGo: return 'frost';
      case MODIFIER_IDS.floorIsLava: return 'fire';
      case MODIFIER_IDS.stormClosesIn:
      case MODIFIER_IDS.gravitationalAnomaly:
      case MODIFIER_IDS.thinkingWithPortals: return 'storm';
      default: return undefined;
    }
  };
  return weather(last) ?? cards.map(m => weather(m.id)).find(Boolean) ?? 'ember';
}

export default function App() {
  const [screen, setScreenNow] = useState<Screen>(initialScreen);
  /** The screen last asked for: ahead of `screen` while a screen change waits for its transition. */
  const targetScreen = useRef(screen);
  /** The screen Settings was opened over (prevScreen), for which way closing it goes. */
  const settingsUnder = useRef<Screen>('menu');
  /**
   * Changes the screen. Between menus the panels lift in, or sink out going Back
   * (screenTransition.ts); otherwise, or under Reduce Motion, it is a plain change.
   */
  /** The old screen's h1 when a change starts: it can stay on the page a moment while the new screen loads. */
  const headingBeforeChange = useRef<Element | null>(null);
  const setScreen = useCallback((to: Screen) => {
    headingBeforeChange.current = screenHeading() ?? null;
    const from = targetScreen.current;
    targetScreen.current = to;
    const direction = navDirection(from, to, settingsUnder.current);
    // Closing Settings onto the screen it was opened over: only the sheet moves.
    const sheetOnly = from === 'settings' && to === settingsUnder.current;
    if (!direction || !screenTransitionsOn()) {
      changeScreen(null, () => setScreenNow(to));
      return;
    }
    changeScreen(direction, () => flushSync(() => setScreenNow(to)), sheetOnly);
  }, []);
  const flockSweep = useFlockSweep(screen);
  /** Today's tour of the draft and match screens, as an index into TUTORIAL_STEPS. It runs in the Coach's M10 graduation match. */
  const [tutorialStep, setTutorialStep] = useState<number | null>(null);
  const [prevScreen, setPrevScreen] = useState<Screen>('menu');
  useEffect(() => {
    settingsUnder.current = prevScreen;
  }, [prevScreen]);
  // A change made without setScreen (none today) still moves the target on.
  useEffect(() => {
    targetScreen.current = screen;
  }, [screen]);
  const [accountStart, setAccountStart] = useState<'signin' | 'register' | undefined>(undefined);
  const [streakSlot, setStreakSlot] = useState<HTMLDivElement | null>(null);
  const [match, setMatch] = useState<MatchLog>(() => ({ state: NO_MATCH, actions: [] }));
  /** The game part of the app (engine, board, draft). Null until it has loaded. */
  const [rt, setRt] = useState<GameRuntime | null>(loadedGameRuntime);
  useEffect(() => {
    const unsubscribe = onGameRuntime(setRt);
    setRt(loadedGameRuntime());
    return unsubscribe;
  }, []);
  const gameState = match.state;
  /** Puts a new match on the board with an empty action log. */
  const setGameState = (state: GameState) => setMatch({ state, actions: [] });
  /**
   * Plays one action and logs it. With `expected`, does nothing if the board has
   * moved on since (the bot thought about a position that is gone).
   */
  const act = useCallback((action: SavedAction, expected?: GameState) => {
    setMatch(prev => {
      if (expected && prev.state !== expected) return prev;
      const next = gameRuntime().applyAction(prev.state, action);
      return next ? { state: next, actions: [...prev.actions, action] } : prev;
    });
  }, []);
  /** The saved game this match or draft is stored under. Also the match's state id. */
  const [saveId, setSaveId] = useState<string | null>(null);
  const saveIdRef = useRef(saveId);
  saveIdRef.current = saveId;
  /** Bot games in progress, for the menu and the Ongoing games list. */
  const [ongoingGames, setOngoingGames] = useState<SavedBotGame[]>(() => readSavedGames());
  /** Why a game just left the Ongoing list, shown there until the next tap. */
  const [ongoingNotice, setOngoingNotice] = useState<string | null>(null);
  /** A saved draft to reopen, read once by the draft screen. */
  const [draftResume, setDraftResume] = useState<DraftSnapshot | null>(null);
  const [vsBot, setVsBot] = useState(false);
  /** The chess clock for the match on the board. A resumed save keeps its saved clock (#312). */
  const [clockControl, setClockControl] = useState<TimeControlId>('untimed');
  /** A saved clock to pick up when a bot game is reopened after a reload. */
  const [clockRestore, setClockRestore] = useState<ClockRestore | null>(null);
  const gameStateIdRef = useRef(match.state.id);
  gameStateIdRef.current = match.state.id;
  const [selectedBot, setSelectedBot] = useState<BotId | null>(null);
  /** The bot is working out its move. */
  const [botThinking, setBotThinking] = useState(false);
  /** A Story opponent has been thinking for over 2 s: the badge says so and pulses gently. */
  const [botThinkingLong, setBotThinkingLong] = useState(false);
  // A link straight to the opponent list starts on the modifier draft tab.
  const [botSelectMode, setBotSelectMode] = useState<BotSelectMode>(() => (screen === 'botselect' ? 'run' : null));
  const [activePlayerModifierIds, setActivePlayerModifierIds] = useState<string[]>([]);
  const [pendingBotModifierIds, setPendingBotModifierIds] = useState<string[]>([]);
  const [currentMatchMode, setCurrentMatchMode] = useState<MatchMode>('quick');
  /** The Story match on the board (#298), or null for any other game. */
  const [storyMatch, setStoryMatch] = useState<StoryMatchSpec | null>(null);
  /** The side this screen plays against a bot: White, or Viktor's seeded colour in a Story match from Tower 2. */
  /** Your side in this bot game (settings.botColor, Random tossed when the bot is picked). Story sets its own. */
  const [botGameColor, setBotGameColor] = useState<Color>('white');
  // An old Story save has no Viktor colour: White, never a colour left over from a bot game.
  const playerSide: Color = storyMatch ? (storyMatch.viktor ?? 'white') : vsBot ? botGameColor : 'white';
  const botSide: Color = playerSide === 'white' ? 'black' : 'white';
  /** The Story match that just ended, so the Story screen plays its closing lines. */
  const [lastStoryMatch, setLastStoryMatch] = useState<{ npcId: string; result: 'win' | 'loss' | 'draw'; drawReason?: string; closingRead?: number } | null>(null);
  const [currentMatchStartedAt, setCurrentMatchStartedAt] = useState<string>(
    new Date().toISOString(),
  );
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  // True while infoMessage is a modifier event: phones already show it in the ticker under the board.
  const [infoIsEvent, setInfoIsEvent] = useState(false);
  const [modifierPanelCollapsed, setModifierPanelCollapsed] = useState(false);
  const [profileViewer, setProfileViewer] = useState<ProfileViewerState | null>(null);
  /**
   * Where Skins' Back goes: the screen it was opened from (Profile > Edit profile > Dress your pigeon opens on
   * the pigeon). Null means the menu. Kept while the Scrapbook is opened from Skins.
   */
  const [skinsFrom, setSkinsFrom] = useState<Screen | null>(null);
  /** Profile opens on this tab once: the Edit profile tab after dressing the pigeon (#1094). */
  const [profileStartTab, setProfileStartTab] = useState<'edit' | null>(null);
  /** Set when Skins opened the Scrapbook, so Back returns to Skins. */
  const [scrapbookFromSkins, setScrapbookFromSkins] = useState(false);
  /** The Scrapbook page last open, so a trip to Skins comes back to it. */
  const [scrapbookPage, setScrapbookPage] = useState(0);
  /** A card the level-up list opened: the Scrapbook shows the Card Mastery page with it in view. */
  const [scrapbookFocus, setScrapbookFocus] = useState<string | null>(null);
  /** The level-up list for the last finished bot or Story match. */
  const [levelUps, setLevelUps] = useState<{ gameId: string; rows: LevelUpRow[] } | null>(null);
  useEffect(() => {
    if (screen !== 'skins' && screen !== 'settings' && screen !== 'scrapbook') setSkinsFrom(null);
    if (screen !== 'scrapbook' && screen !== 'settings') setScrapbookFromSkins(false);
    if (screen !== 'scrapbook') setScrapbookFocus(null);
  }, [screen]);
  const [chatEntries, setChatEntries] = useState<MatchChatEntry[]>([]);
  const [dialogueQueue, setDialogueQueue] = useState<MatchChatEntry[]>([]);
  const [pendingDialogue, setPendingDialogue] = useState<MatchChatEntry | null>(null);
  const drawer = useMatchDrawer(chatEntries);
  const [inspectedCard, setInspectedCard] = useState<string | null>(null);
  useEffect(() => {
    setInspectedCard(null);
  }, [gameState.id]);
  // Stable ref so handleDialogueDismiss never changes identity (avoids resetting DialogueBox timers)
  const pendingDialogueRef = useRef<MatchChatEntry | null>(null);
  useEffect(() => {
    pendingDialogueRef.current = pendingDialogue;
  }, [pendingDialogue]);
  // Error reports say where the player was (errorReport.ts). Read at report time, so always current.
  const errorContextRef = useRef<ErrorContext>({ screen, mode: '', modifiers: [] });
  {
    const where = screen === 'settings' ? prevScreen : screen;
    errorContextRef.current = {
      screen,
      mode: where === 'game' ? (vsBot ? currentMatchMode : 'local') : isMatchScreen(where) ? where : '',
      modifiers: where === 'game' ? gameState.activeModifiers.map(mod => mod.id) : [],
    };
  }
  useEffect(() => setErrorContext(() => errorContextRef.current), []);
  const lastAnnouncedEventId = useRef<string | null>(null);
  const recordedStartIds = useRef<Set<string>>(new Set());
  /** The profile as a match started, for its level-up moment (levelMoment.ts). */
  const levelAtStart = useRef<{ gameId: string; profile: LocalProfile } | null>(null);
  const recordedCompletionIds = useRef<Set<string>>(new Set());
  const lastReactedMoveId = useRef<string | null>(null);
  // Pop the next queued entry into the DialogueBox when the previous one is dismissed
  useEffect(() => {
    if (pendingDialogue !== null) return;
    if (dialogueQueue.length === 0) return;
    const [next, ...rest] = dialogueQueue;
    setPendingDialogue(next);
    setDialogueQueue(rest);
  }, [pendingDialogue, dialogueQueue]);

  // A finished match (#817): lines still waiting for the speech box go straight into
  // Moves and chat and the box empties, so See board shows the board clean and the
  // achievement toast that waits on the box is free to show.
  useEffect(() => {
    const flushed = flushWaitingLines(chatEntries, pendingDialogue, dialogueQueue, gameState.status);
    if (!flushed) return;
    setChatEntries(flushed);
    setPendingDialogue(null);
    setDialogueQueue([]);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- chatEntries is read only to add to it.
  }, [pendingDialogue, dialogueQueue, gameState.status]);

  // Stable dismiss — reads entry from ref so it never changes identity across renders
  const handleDialogueDismiss = useCallback(() => {
    const entry = pendingDialogueRef.current;
    if (!entry) return;
    setChatEntries(prev => [...prev, { ...entry, shownInDialogue: true, spokenLive: true }]);
    setPendingDialogue(null);
  }, []);

  const soundBeforeMute = useRef({ bgmEnabled: true, sfxEnabled: true });
  const [settings, setSettings] = useState<AppSettings>(() => {
    const loaded = loadSettings();
    applySettings(loaded);
    return loaded;
  });
  const [profile, setProfile] = useState<LocalProfile>(() => ensureProfile());
  const account = useAccount(profile, setProfile);
  // Back from Discord or an email link with a message, or a reset link: show it on Settings > Account.
  // Keyed on each value, so a second message or link arriving while one shows still opens Settings.
  const noticeKey = account.returnCount;
  const hasNotice = noticeKey > 0;
  const screenNow = useRef(screen);
  screenNow.current = screen;
  useEffect(() => {
    if (!hasNotice) return;
    const current = screenNow.current;
    // Never pull a player out of a match: only the menu or Settings itself switch.
    if (current !== 'menu' && current !== 'settings') return;
    setAccountStart('signin');
    if (current !== 'settings') setPrevScreen(current);
    setScreen('settings');
  }, [hasNotice, noticeKey]);
  const achievements = useAchievements(profile, setProfile, account);
  const progression = useProgression(achievements.progress.unlocked, account);
  // The tutorial coach (docs/design/tutorial-coach.md). Its save is part of the progression save.
  const coach = useMemo(() => coachActions(progression.update), [progression.update]);
  /** The Coach's Park sign shows a dot while the suggested track has a lesson nobody has done or skipped. */
  const openLessonCount = openLessons(progression.save).length;
  const coachHasNew = coachDot(progression.save);
  // The later lessons open on a first visit to Online or 2v1 (design section 4.3).
  useEffect(() => {
    if (screen === 'online' || screen === 'team') coach.met(screen);
  }, [screen, coach]);
  // A nudge's lesson opens the Coach once; any other way of leaving forgets it.
  useEffect(() => {
    if (screen === 'coach') markCoachLessonsSeen(openLessonCount);
    else if (screen !== 'settings') {
      setCoachStart(null);
      setNudgeReturn(null);
      // Dev builds: a ?devScenario= lesson opens the Coach once too.
      setDevLesson(null);
    }
  }, [screen]);
  useEffect(() => migrateLegacy(progression.update), [progression.update]);
  /** The graduation match being played: its track, and its match id once it starts. */
  const coachMatch = useRef<{ track: CoachTrack; gameId: string | null } | null>(readCoachMatch());
  /** Show the placement question only after a new player chooses Learn. */
  const [placementLater, setPlacementLater] = useState(true);
  // Only the actual graduation result gets the invitation. Leaving to
  // inspect a replay must not turn an unrelated win into another graduation.
  const [graduationResult, setGraduationResult] = useState<{ gameId: string; track: CoachTrack }>();
  const [handoffDue, setHandoffDueState] = useState(readHandoffDue);
  const setHandoffDue = (due: boolean) => {
    writeHandoffDue(due);
    setHandoffDueState(due);
  };
  /** A nudge on screen, and the lesson the Coach screen opens with (a nudge's Show me). */
  const [nudge, setNudge] = useState<CoachNudge | null>(null);
  const [coachStart, setCoachStart] = useState<string | null>(null);
  /** Dev builds only: a playtest scenario from `?devScenario=<id>` (devScenarios.ts), played in the Coach. */
  const [devLesson, setDevLesson] = useState<CoachLesson | null>(null);
  useEffect(() => {
    // Production builds drop this branch, its import included: the address is ignored there.
    // Read the address now: the app tidies it while the scenario loads.
    const search = window.location.search;
    if (!import.meta.env.DEV || !new URLSearchParams(search).has('devScenario')) return;
    void import('./devScenarios').then(m => {
      const lesson = m.devScenarioFromUrl(search);
      if (!lesson) {
        console.warn(`[dev] Unknown devScenario. Try: ${Object.keys(m.DEV_SCENARIOS).join(', ')}`);
        return;
      }
      setDevLesson(lesson);
      setScreen('coach');
    });
  }, []);
  /** Modifier of the Week: this device's guess at once, then the server's answer (the same for everyone). */
  const [weeklyCard, setWeeklyCard] = useState<WeeklyCard | null>(() => localWeeklyCard());
  // Asked again when the week ends and when the app comes back into view, so an app left open
  // over Monday 00:00 UTC moves on to the new card.
  useEffect(() => {
    let live = true;
    const refresh = () => {
      void fetchWeeklyCard().then(card => {
        if (live) setWeeklyCard(card ?? localWeeklyCard());
      });
    };
    refresh();
    const onVisible = () => {
      if (document.visibilityState === 'visible') refresh();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      live = false;
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, []);
  useEffect(() => {
    const ends = weeklyCard?.ends ? Date.parse(weeklyCard.ends) : NaN;
    if (Number.isNaN(ends)) return;
    // A few seconds past the end, so the server is surely in the new week. Long waits are capped (setTimeout's limit).
    const wait = Math.min(Math.max(0, ends - serverNowMs()) + 5000, 2 ** 31 - 1);
    const timer = setTimeout(() => {
      void fetchWeeklyCard().then(card => setWeeklyCard(card ?? localWeeklyCard()));
    }, wait);
    return () => clearTimeout(timer);
  }, [weeklyCard?.ends]);
  /** The draft or match a nudge's Show me left, so its lesson can send the player back (#567). */
  const [nudgeReturn, setNudgeReturn] = useState<{ saveId: string; screen: 'draft' | 'game' } | null>(null);
  const [cameoDone, setCameoDone] = useState(cameoSeen);
  /** Offers a nudge once, if the settings and the game allow it and its lesson exists. */
  // `timed`: the clock of the game it shows in (a new draft takes the Settings clock; a resumed match keeps its own).
  const offerNudge = (id: CoachNudge, timed: boolean) => {
    if (progression.save.coach.nudges.includes(id) || !LESSON_SUMMARIES.some(lesson => lesson.id === NUDGES[id].lesson)) return;
    if (!nudgeAllowed({ on: settings.coachNudges, vsBot, story: storyMatch !== null, timed, touring: tutorialStep !== null || graduationInPlay() })) return;
    coach.nudged(id);
    setNudge(id);
  };
  // The pigeon is the only player avatar (docs/progression.md section 5). Never edited: the default pigeon.
  const myPigeon = useMemo(() => shownAvatar(progression.save.avatar, progression.owned), [progression.save.avatar, progression.owned]);
  const myPigeonSrc = useMemo(() => Object.values(myPigeon).some(id => id && id !== DEFAULT_AVATAR_BODY) ? pigeonAvatarSrc(myPigeon) : challenger, [myPigeon]);
  // The server paid for a checked Story run: read the account's saves again.
  const refreshAchievements = achievements.refresh;
  const refreshProgression = progression.refresh;
  useEffect(() => onStoryPaid(() => {
    refreshAchievements();
    refreshProgression();
  }), [refreshAchievements, refreshProgression]);
  // Mastery and Collection achievements read the progression save (docs/progression.md section 6).
  const applyAchievementStats = achievements.applyStats;
  useEffect(() => {
    applyAchievementStats(progressionStats(progression.save, progression.owned, avatarSlotsFilled(progression.save.avatar, progression.owned)));
  }, [progression.save, progression.owned, applyAchievementStats]);
  // Your Mastery flair on your own cards (your side) in bot and Story games.
  const ownMastery = useMemo(
    () => ({ [playerSide]: Object.fromEntries(Object.entries(progression.save.mastery.cards).map(([id, entry]) => [id, masteryLevel(entry.xp)])) }),
    [playerSide, progression.save.mastery],
  );
  /** The player's Styles for their drafted cards in bot games (looks only). The bot never has any. Online Styles come from the room. */
  const ownStyles = useMemo(
    () => ({ [playerSide]: matchStyles(activePlayerModifierIds, progression.save.picks, progression.save.mastery) }),
    [playerSide, activePlayerModifierIds, progression.save.picks, progression.save.mastery],
  );
  /** The Quirk each card would bring into a bot game (Upgraded Cards on), for the draft. The bot never has any. */
  const draftQuirks = useMemo(
    () => Object.fromEntries(Object.keys(progression.save.picks).flatMap(card => {
      const id = activeQuirk(card, progression.save.picks, progression.save.mastery);
      return id ? [[card, id]] : [];
    })),
    [progression.save.picks, progression.save.mastery],
  );
  /** Relics and Trinkets the player brought into the current match, for replays and saves. */
  const matchRelics = useRef<string[]>([]);
  /** A Quirk's start choice (Tailor's Choice) waiting at the end of the draft, before the board is shown. */
  const [quirkChoice, setQuirkChoice] = useState<{ state: GameState; color: Color; quirk: string; choose: (value: string) => void; story?: boolean } | null>(null);
  useFavoriteSync(account);
  useSkinSync(account);
  const [achievementPins, setAchievementPins] = useState<string[]>(() => readPins());
  // A tracked achievement that unlocks frees its slot.
  useEffect(() => {
    setAchievementPins(current => {
      const open = current.filter(id => !achievements.progress.unlocked[id]);
      if (open.length === current.length) return current;
      writePins(open);
      return open;
    });
  }, [achievements.progress]);
  /** Where Back on the Achievements screen goes: the screen it was opened from. */
  const [achievementsBackTo, setAchievementsBackTo] = useState<Screen>('menu');
  /** Park or list menu. The choice is saved, so the player's pick sticks. */
  function setListMenu(listMenu: boolean) {
    const next = { ...settings, listMenu };
    saveSettings(next);
    setSettings(next);
  }
  function openAchievements(from: Screen) {
    playClick();
    setAchievementsBackTo(from === 'achievements' ? 'menu' : from);
    setScreen('achievements');
  }
  const toggleAchievementPin = useCallback((id: string) => {
    setAchievementPins(current => {
      const next = togglePin(current, id);
      writePins(next);
      return next;
    });
  }, []);
  /** The match the last draft started, and whether it was a Random draft (#275). */
  const lastDraft = useRef<{ gameId: string; random: boolean } | null>(null);
  /** The local chess clock as last drawn, so a finished game can read the time left. */
  const clockSeen = useRef<LocalClock>({ id: '', view: null, at: 0 });
  const social = useSocial(account.account?.username ?? null);
  // #1046: a new friend can unlock Flock Together on the server. Read achievements again so its
  // popup shows now, on the Friends screen or wherever the player is.
  const friendCount = social.list.friends.length;
  const seenFriends = useRef<number | null>(null);
  const signedInAs = account.account?.username ?? null;
  // Each account starts its own count.
  useEffect(() => {
    seenFriends.current = null;
  }, [signedInAs]);
  const refreshForFriends = achievements.refresh;
  const achievementsLoaded = achievements.loaded;
  useEffect(() => {
    const update = friendListUpdate({ connected: social.connected, achievementsLoaded }, seenFriends.current, friendCount);
    seenFriends.current = update.seen;
    if (update.refresh) refreshForFriends();
  }, [friendCount, social.connected, achievementsLoaded, refreshForFriends]);
  // Dev builds: `?devToast=<achievement id>` shows that popup, to check its look on any screen.
  const previewAchievement = achievements.preview;
  useEffect(() => {
    const id = devToastId(window.location.search, import.meta.env.DEV);
    if (id) previewAchievement(id);
  }, [previewAchievement]);
  /** Online games for the Ongoing list. Online play needs an account, so guests skip it. */
  /** Bumped by Retry when the online games could not be checked. */
  const [onlineListTry, setOnlineListTry] = useState(0);
  const onlineList = useOnlineGameList(screen === 'ongoing' && Boolean(account.account), account.account?.username ?? null, onlineListTry);
  /** A room the Online screen should sit down in when it opens. */
  const [pendingRoomId, setPendingRoomId] = useState<string | null>(OPENED_ROOM);
  const clearPendingRoom = useCallback(() => setPendingRoomId(null), []);
  /** Saves a few settings from the latest ones (turn alerts change after an await). */
  const patchSettings = useCallback((patch: Partial<AppSettings>) => {
    setSettings(prev => {
      const next = { ...prev, ...patch };
      saveSettings(next);
      return next;
    });
  }, []);
  // Turn alerts: a tap on an alert while the game is open switches to that room.
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    const onMessage = (event: MessageEvent) => {
      const data = event.data as { type?: unknown; url?: unknown } | null;
      if (data?.type !== 'turn-alert' || typeof data.url !== 'string') return;
      const room = roomFromAlertUrl(data.url);
      if (!room) return;
      // Never pull the player out of a match or draft without the usual leave check.
      // The app is in front now; the Ongoing list shows whose move it is.
      if (['game', 'draft', 'team', 'story', 'coach'].includes(screenRef.current)) return;
      setPendingRoomId(room);
      setOnlineBackTo('ongoing');
      setScreen('online');
    };
    navigator.serviceWorker.addEventListener('message', onMessage);
    return () => navigator.serviceWorker.removeEventListener('message', onMessage);
  }, []);
  // A device's push subscription can change: send it again once per sign-in while alerts are on.
  const signedInName = account.account?.username ?? null;
  /** The server's turn alert key: the one-time ask waits for it, so it is never spent on a server without keys. */
  const [alertKey, setAlertKey] = useState<string | null>(null);
  const wasSignedIn = useRef(false);
  useEffect(() => {
    if (signedInName) {
      wasSignedIn.current = true;
      void fetchTurnAlertKey().then(setAlertKey);
      if (settings.turnAlerts) void refreshTurnAlerts();
    } else if (wasSignedIn.current) {
      // Signed out: this device was unsubscribed, so the switch goes off too.
      wasSignedIn.current = false;
      patchSettings({ turnAlerts: false });
    }
    // Only on sign-in and sign-out; turning the switch on subscribes by itself.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signedInName]);
  /** Ranked games change ELO on the server; the profile shows what the server says. */
  const applyServerElo = useCallback((elo: number) => setProfile(current => setProfileElo(current, elo)), []);
  /** Where the Online screen's Back goes: the Ongoing list when a game was opened from it. */
  const [onlineBackTo, setOnlineBackTo] = useState<'menu' | 'ongoing'>(OPENED_ROOM ? 'ongoing' : 'menu');
  const [pendingTeamRoom, setPendingTeamRoom] = useState<string | null>(OPENED_TEAM_ROOM);
  const clearPendingTeamRoom = useCallback(() => setPendingTeamRoom(null), []);
  /** The finished game the debrief is about, while it is open. */
  const [surveyFor, setSurveyFor] = useState<GameSurveyContext | null>(null);
  /** The finished game the result card offers a debrief for, until it is taken. */
  const [debriefReady, setDebriefReady] = useState<GameSurveyContext | null>(null);
  const surveyedIds = useRef(new Set<string>());

  useEffect(() => {
    // A new screen starts at the top. Without this, mobile kept the draft
    // screen's scroll offset and opened the match with the board off-screen.
    window.scrollTo(0, 0);
    // Profile > Edit profile > Dress your pigeon: Skins opens on the pigeon. The page scrolls itself when it
    // loads late; when it is already loaded its scroll runs before this reset, so redo it here.
    if (screen === 'skins' && skinsFrom === 'profile') document.getElementById('avatar-title')?.scrollIntoView({ block: 'start' });
    // The same for a card opened from the level-up list.
    if (screen === 'scrapbook' && scrapbookFocus) document.querySelector('[data-card-focus]')?.scrollIntoView({ block: 'center' });
  }, [screen]);
  // The Edit profile tab is opened once, on the way back from Skins: forgotten after the first
  // screen that follows Skins, whichever it is (#1094). Keyed on leaving Skins, not on the flag,
  // because the flag is set a render before the screen changes to Skins.
  const wasSkins = useRef(false);
  useEffect(() => {
    if (wasSkins.current && screen !== 'skins') setProfileStartTab(null);
    wasSkins.current = screen === 'skins';
  }, [screen]);

  // ── Addresses: each screen has its own URL, and Back/Forward move between them ──
  const lastScreen = useRef<Screen | null>(null);
  /** Settings was opened with a history entry, so closing it can step back. */
  const settingsPushed = useRef(false);
  const screenRef = useRef(screen);
  screenRef.current = screen;
  /** Runs a tap with the game code, waiting for it if needed (see createRuntimeRunner). */
  const [withRuntime] = useState(() => createRuntimeRunner(() => screenRef.current));
  const prevScreenRef = useRef(prevScreen);
  prevScreenRef.current = prevScreen;
  const abandonRef = useRef(commitAbandonmentIfNeeded);
  abandonRef.current = () => {
    // Back out of a Story match settles it like the Menu button.
    settleStoryMatch(rt);
    if (matchIsSaved()) return;
    commitAbandonmentIfNeeded();
    forgetCurrentSave();
  };
  /** Which way out of a match is waiting on "Leave this match?". */
  const [leaveAsk, setLeaveAsk] = useState<'menu' | 'new' | 'back' | null>(null);
  /** A promotion or drop choice is open on the board (Speedrun pauses). */
  const [boardPopup, setBoardPopup] = useState(false);
  /** Set while a confirmed Back is stepping through history, so it is not asked twice. */
  const leaveConfirmed = useRef(false);
  const profileBack = useRef<null | (() => void)>(null);
  const closeLeaveAsk = useCallback(() => setLeaveAsk(null), []);
  const askLeaveRef = useRef(askLeave);
  askLeaveRef.current = askLeave;
  const selectedBotRef = useRef(selectedBot);
  selectedBotRef.current = selectedBot;

  useEffect(() => {
    const from = lastScreen.current;
    lastScreen.current = screen;
    const link = screen === 'replay' && replayLinkId.current ? `?id=${encodeURIComponent(replayLinkId.current)}` : '';
    const path = pathFor(screen, BASE) + link;
    if (from === null && link) {
      // First load on a replay link. Extra query parameters (tracking tags) are dropped.
      window.history.replaceState(OPENED_FROM_LINK ? { replayLink: true } : null, '', path);
      return;
    }
    if (window.location.pathname + window.location.search === path) return;
    // Replace rather than add an entry for: the first load, closing Settings,
    // and the draft turning into the match (Back from a match goes to the opponent list).
    const replace = from === null || from === 'settings' || (from === 'draft' && screen === 'game');
    // A draft or match entry remembers its save, so Back reopens that one.
    const entry = (screen === 'draft' || screen === 'game') && saveId ? { saveId } : null;
    if (replace) window.history.replaceState(entry, '', path);
    else window.history.pushState(entry, '', path);
    settingsPushed.current = screen === 'settings' && !replace;
  }, [screen]);

  // A new screen puts focus on its h1, so a screen reader says where you are and Tab starts at the
  // top (keyboard audit). A screen that places focus itself (Story, a dialog) keeps it. Settings is an
  // overlay that handles its own focus, and closing it must not pull focus off a match in play.
  const focusedScreen = useRef<Screen | null>(null);
  useEffect(() => {
    const from = focusedScreen.current;
    focusedScreen.current = screen;
    // Closing Settings onto the screen under it keeps that screen's focus; a screen opened from Settings gets the heading.
    if (from === null || from === screen || screen === 'settings' || (from === 'settings' && screen === prevScreenRef.current)) return;
    // The button that changed the screen, and the old h1, can stay on the page while the old screen leaves.
    const before = document.activeElement;
    const oldHeading = headingBeforeChange.current;
    let frames = 0;
    let frame = 0;
    const place = () => {
      const active = document.activeElement;
      const placed = active && active !== document.body && active.isConnected;
      // Something on the new screen took focus.
      if (placed && active !== before) return;
      const heading = screenHeading(oldHeading);
      if (placed || !heading) {
        // Wait for the old screen to leave, or for a split-off screen to arrive.
        if (++frames < 180) frame = requestAnimationFrame(place);
        return;
      }
      if (!heading.hasAttribute('tabindex')) heading.tabIndex = -1;
      heading.focus({ preventScroll: true });
    };
    frame = requestAnimationFrame(place);
    return () => cancelAnimationFrame(frame);
  }, [screen]);

  useEffect(() => {
    const onPop = (event: PopStateEvent) => {
      // Back from a Quirk's start choice drops it; nothing has started yet.
      setQuirkChoice(null);
      const shown = screenRef.current;
      // Settings is an overlay: what matters is the screen under it.
      const current = shown === 'settings' ? prevScreenRef.current : shown;
      const named = screenFromPath(window.location.pathname, BASE);
      // Pop has already changed the URL. Leave the destination one step
      // behind the editor until the player chooses to discard the draft.
      if (shown === 'profile' && named !== 'profile' && profileBack.current) {
        window.history.pushState(null, '', pathFor('profile', BASE));
        profileBack.current();
        return;
      }
      // Back out of a match that would count as a loss asks first. The match
      // address goes back on the stack so the board stays put while it asks.
      if (current === 'game' && named !== 'game' && !leaveConfirmed.current && askLeaveRef.current('back')) {
        window.history.pushState({ saveId: saveIdRef.current }, '', pathFor('game', BASE));
        return;
      }
      leaveConfirmed.current = false;
      // Leaving a match by Back counts the same as the Menu button.
      if (current === 'game' && named !== 'game') abandonRef.current();
      const saved = named === 'draft' && current !== 'draft' ? findSavedDraft(historySaveId(event.state)) : null;
      const { screen: next, reopen } = popTarget(current, named, saved !== null, selectedBotRef.current !== null);
      if (next !== named) window.history.replaceState(null, '', pathFor(next, BASE));
      if (next === 'settings') setPrevScreen(current);
      settingsPushed.current = false;
      if (reopen && saved) {
        // The screen changes once the draft reopens, so the address effect sees where it came from.
        withRuntime(runtime => {
          lastScreen.current = next;
          resumeRef.current(saved, runtime);
        });
      } else {
        lastScreen.current = next;
        setScreen(next);
      }
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [withRuntime]);

  /** The Roadmap always goes back to the menu, so it is never opened from a match. */
  const openRoadmap = () => setScreen('roadmap');

  /** Closes Settings. Steps back through history when opening it added an entry. */
  function closeSettings() {
    if (settingsPushed.current) {
      settingsPushed.current = false;
      window.history.back();
    } else {
      setScreen(prevScreen);
    }
  }

  // A screen that needs the game code loads it now, if the idle prefetch has not yet.
  const baseScreenNow = screen === 'settings' ? prevScreen : screen;
  // A timed match keeps running under Settings, like an online one: the clock and the bot go on.
  const speedrunOn = gameState.activeModifiers.some(mod => mod.id === MODIFIER_IDS.speedrun && (!vsBot || mod.sourceColor !== botSide));
  const matchTimed = clockControl !== 'untimed' || speedrunOn;
  const matchLive = matchIsLive(screen, prevScreen, matchTimed);
  // New-unlock toasts and dots (unlocks.ts). Toasts wait out a match in play, a draft, online
  // play, a bot line on screen and the achievement popup; they show on the result card and menus.
  const unlockNotices = useUnlockNotices({
    owner: account.account?.id ?? account.account?.username ?? 'guest',
    unlockedAchievements: achievements.progress.unlocked,
    profile,
    save: progression.save,
    owned: progression.owned,
    // The account check, its save and its achievements have all arrived: owned items and titles depend on all three.
    settled: account.ready && progression.loaded && achievements.loaded,
    screen: baseScreenNow,
    hold:
      pendingDialogue !== null ||
      achievements.announce.length > 0 ||
      (baseScreenNow === 'game' && gameState.status === 'active') ||
      baseScreenNow === 'draft' ||
      baseScreenNow === 'online' ||
      baseScreenNow === 'team',
  });
  useEffect(() => {
    if (!rt && NEEDS_GAME_RUNTIME.has(baseScreenNow)) loadGameRuntime().catch(() => undefined);
  }, [rt, baseScreenNow]);

  // The menu's count follows saves made or removed elsewhere (a finished match, another tab).
  useEffect(() => {
    if (screen === 'menu' || screen === 'ongoing') setOngoingGames(readSavedGames());
  }, [screen]);

  // Menu music. Match screens and the Story screen pick their own tracks, and
  // Settings keeps whatever was playing under it.
  useEffect(() => {
    if (baseScreenNow === 'game' || baseScreenNow === 'online' || baseScreenNow === 'team' || baseScreenNow === 'story') return;
    setMusic(menuTrackFor(new Date().getHours()));
  }, [baseScreenNow]);

  /** The bot's planned pause before it searches: the VS intro when it opens a Story match as White, else a beat. */
  function botPauseMs(): number {
    // As Black, the bot opens: wait for the VS intro, so its first move is seen.
    return storyMatch && gameState.moveHistory.length === 0 ? Math.max(350, vsIntroMs() + 150) : 350;
  }

  useEffect(() => {
    // Off the match screen the bot waits: a kept match must not move on unseen and unsaved.
    // Under Settings a timed match plays on (matchLive).
    if (!matchLive) return;
    if (!vsBot) return;
    if (!selectedBot) return;
    if (gameState.status !== 'active') return;
    if (gameState.turn !== botSide) return;
    if (!rt) return;

    let cancelled = false;
    setBotThinking(true);
    const wait = botPauseMs();
    const timer = setTimeout(() => {
      void rt.requestBotMove(selectedBot, gameState, botSide, storyMatch?.depth, storyMatch?.slip, Boolean(storyMatch)).then(move => {
        // The match moved on (resign, menu, new game) while the bot was thinking.
        if (cancelled) return;
        setBotThinking(false);
        if (move) {
          act({ t: 'move', move }, gameState);
        } else if (rt.chessEngine.canShooGerald(gameState)) {
          // Gerald pinned the only movable piece. The bot spends its turn shooing him.
          act({ t: 'shoo' }, gameState);
        }
      });
    }, wait);

    return () => {
      cancelled = true;
      clearTimeout(timer);
      setBotThinking(false);
    };
  }, [matchLive, vsBot, selectedBot, gameState, act, rt, storyMatch, botSide]);

  // A Story opponent searches the same on every device, so on a slow phone a move can take a few
  // seconds. After 2 s of search (not counting the bot's own pause) the badge reads "Thinking hard…"
  // and pulses, so the wait reads as progress.
  useEffect(() => {
    if (!botThinking || !storyMatch) return;
    const timer = setTimeout(() => setBotThinkingLong(true), longThinkDelay(botPauseMs()));
    return () => {
      clearTimeout(timer);
      setBotThinkingLong(false);
    };
  }, [botThinking, storyMatch]);

  // Story bosses (Tower 2): the Archivist writes his Script before Viktor moves. His bot's search runs in the worker.
  useEffect(() => {
    if (!matchLive || !storyMatch?.boss || !rt || gameState.status !== 'active') return;
    if (rt.pendingBossChoice(gameState)?.by !== 'bot') return;
    let cancelled = false;
    setBotThinking(true);
    void rt.requestBossChoice(gameState).then(choice => {
      if (cancelled) return;
      // No answer from the worker: write the Script on the page, so the board never waits forever.
      let made = choice;
      if (!made) {
        try {
          made = rt.resolveBossChoice(gameState);
        } catch (error) {
          reportError('worker', error instanceof Error ? error : new Error(String(error)));
        }
      }
      setBotThinking(false);
      if (made) act({ t: 'bossChoice', choice: made }, gameState);
    });
    return () => {
      cancelled = true;
      setBotThinking(false);
    };
  }, [matchLive, storyMatch, gameState, act, rt]);

  // Story Napkin Stage Whisper: with a piece picked up, an arrow shows the bot's reply to each of its moves.
  const [whisperPick, setWhisperPick] = useState<{ square: Square; moves: readonly Square[] } | null>(null);
  // Story Napkins: the tray's target pick, shown and tapped on the board.
  const [napkinPick, setNapkinPick] = useState<BoardPick | null>(null);
  const [whisperArrows, setWhisperArrows] = useState<BoardArrow[]>([]);
  useEffect(() => {
    setWhisperArrows([]);
    if (!matchLive || !rt || !storyMatch?.napkins || !selectedBot || !whisperPick || !rt.stageWhisperOn(gameState)) return;
    let cancelled = false;
    void (async () => {
      // One arrow per different reply, labelled with your move when only one move leads to it.
      const replies = new Map<string, { from: Square; to: Square; moves: Square[] }>();
      for (const to of whisperPick.moves) {
        if (cancelled) return;
        const move = { ...rt.buildMove(gameState, whisperPick.square, to), playerColor: playerSide };
        const after = rt.applyAction(gameState, { t: 'move', move });
        if (!after || after.status !== 'active' || after.turn === playerSide) continue;
        // The same depth and seeded slip as the bot's real move, so the arrow is the reply it will make.
        // Magnus keeps his quick time limit here: one full search per arrow would take far too long on a phone.
        const reply = await rt.requestBotMove(selectedBot, after, after.turn, storyMatch.depth, storyMatch.slip, selectedBot !== 'magnus');
        if (cancelled) return;
        if (!reply) continue;
        const key = `${reply.from}-${reply.to}`;
        const seen = replies.get(key) ?? { from: reply.from, to: reply.to, moves: [] };
        seen.moves.push(to);
        replies.set(key, seen);
        setWhisperArrows([...replies.values()].map(r => ({ from: r.from, to: r.to, dashed: true, ...(r.moves.length === 1 ? { label: r.moves[0] } : {}) })));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [matchLive, rt, storyMatch, selectedBot, whisperPick, gameState, playerSide]);

  // Anonymous usage stats: one page load per visit.
  useEffect(() => reportUsage('visit'), []);

  /** The clock already saved for a match, so a full save does not drop it. */
  function keptClock(id: string): { clock?: SavedClock } {
    const clock = findSavedGame(id)?.match?.clock;
    return clock ? { clock } : {};
  }

  // Save the bot match after every action, so a reload or a closed tab can pick it up.
  // A finished match is removed from the saves.
  useEffect(() => {
    if (!matchLive || !vsBot || !selectedBot || !saveId) return;
    if (match.state.id !== saveId) return;
    // Story matches are kept with the run, not in Ongoing games, so a reload picks them up from the Story.
    if (storyMatch) {
      rt?.updateStoryMatch(saveId, match.actions);
      return;
    }
    if (match.state.status !== 'active') {
      reportUsage('bot_end', saveId);
      removeSavedGame(saveId);
      return;
    }
    recordEvicted(saveGame({
      v: SAVE_VERSION,
      id: saveId,
      bot: selectedBot,
      mode: botSelectMode ?? 'quick',
      matchMode: currentMatchMode,
      startedAt: currentMatchStartedAt,
      updatedAt: new Date().toISOString(),
      match: {
        prngSeed: match.state.prngSeed,
        playerModifierIds: activePlayerModifierIds,
        botModifierIds: pendingBotModifierIds,
        actions: match.actions,
        ...(matchRelics.current.length ? { relics: matchRelics.current } : {}),
        ...(match.state.streak ? { streak: match.state.streak.rules } : {}),
        ...savedRules(match.state, [...activePlayerModifierIds, ...pendingBotModifierIds]),
        // The clock is kept up to date by its own effect below; keep what it saved.
        ...keptClock(saveId),
      },
      summary: { turn: match.state.turn, moves: match.state.moveHistory.length },
      ...(playerSide === 'black' ? { color: 'black' as const } : {}),
    }));
  }, [
    match,
    matchLive,
    vsBot,
    selectedBot,
    saveId,
    botSelectMode,
    currentMatchMode,
    currentMatchStartedAt,
    activePlayerModifierIds,
    pendingBotModifierIds,
    storyMatch,
    rt,
    playerSide,
  ]);

  // Keep every finished bot or local game to watch again (#274), once per game.
  const recordedReplayIds = useRef<Set<string>>(new Set());
  /** The replay on the Replay screen. */
  const [replayOpen, setReplayOpen] = useState<MatchRecord | null>(null);
  /** An online replay's id goes in the address, so it can be reloaded or shared. */
  const replayLinkId = useRef<string | null>(OPENED_REPLAY_ID);
  /** Set while a shared link loads, or when it could not. */
  const [sharedStatus, setSharedStatus] = useState<string | null>(OPENED_REPLAY_ID ? REPLAY_LOADING : null);
  function openReplay(record: MatchRecord) {
    replayLinkId.current = record.kind === 'online' ? record.id : null;
    try {
      sessionStorage.setItem(IN_APP_REPLAY_KEY, record.id);
    } catch {
      // Storage blocked: a reload of this replay acts like a shared link.
    }
    setReplayOpen(record);
    setScreen('replay');
  }
  /** Back from a replay is browser Back, so the history stays one step deep. A shared link opened here goes to the menu. */
  function closeReplay() {
    if (window.history.state?.replayLink) setScreen('menu');
    else window.history.back();
  }
  /** Bumped by Retry on a shared link that failed to load. */
  const [replayTry, setReplayTry] = useState(0);
  // A shared link: this device's copy keeps your seat; otherwise fetch it from the server.
  useEffect(() => {
    if (!OPENED_REPLAY_ID) return;
    // The sharer's own link: their copy (kept under its own id) keeps their seat.
    const ownId = recordIdForLink(OPENED_REPLAY_ID);
    const local = findReplay(OPENED_REPLAY_ID) ?? (ownId ? findReplay(ownId) : null);
    if (local) {
      setReplayOpen(local);
      setSharedStatus(null);
      return;
    }
    let live = true;
    import('./online/sharedReplay')
      .then(({ fetchSharedReplay }) => fetchSharedReplay(OPENED_REPLAY_ID))
      .then(
        record => {
          if (!live) return;
          setReplayOpen(record);
          setSharedStatus(null);
        },
        (error: Error) => live && setSharedStatus(error.message || 'That replay could not be loaded.'),
      );
    return () => {
      live = false;
    };
  }, [replayTry]);
  /** Finished games, for the Replays list. */
  const [replays, setReplays] = useState<MatchRecord[]>([]);
  function openReplays() {
    playClick();
    setScreen('replays');
  }
  // Read the list whenever it shows, also after a reload or Back into it.
  useEffect(() => {
    if (screen === 'replays') setReplays(readReplays());
  }, [screen]);
  /** The replay of the game that just ended on the board, for the result card. */
  const [finishedReplay, setFinishedReplay] = useState<MatchRecord | null>(null);
  useEffect(() => {
    // A timed match can end under Settings: keep its replay then too, as its save is removed.
    if (!matchLive || match.state === NO_MATCH || recordedReplayIds.current.has(match.state.id)) return;
    const record = recordFinishedGame({
      kind: vsBot ? 'bot' : 'local',
      state: match.state,
      actions: match.actions,
      startedAt: currentMatchStartedAt,
      finishedAt: new Date().toISOString(),
      // A Story match as Black (Tower 2 on) puts the bot's names and cards on White.
      players: playerSide === 'black'
        ? { white: storyMatch?.npcName ?? getBotSpeaker(selectedBot)?.name ?? 'Opponent', black: profile?.displayName ?? 'Player' }
        : { white: profile?.displayName ?? 'Player', black: vsBot ? (storyMatch?.npcName ?? getBotSpeaker(selectedBot)?.name ?? 'Opponent') : 'Black' },
      ...(matchRelics.current.length ? { relics: matchRelics.current } : {}),
      // A named Story opponent's fixed Quirk, so the replay plays the same as the match.
      ...(storyMatch?.opponentRelics?.length ? { opponentRelics: storyMatch.opponentRelics } : {}),
      ...(storyMatch?.boons?.length ? { boons: storyMatch.boons } : {}),
      // Full Flock rides outside the loadout (playerExtra), but the replay needs it to rebuild the match.
      modifiers: playerSide === 'black'
        ? { white: pendingBotModifierIds, black: [...activePlayerModifierIds, ...(storyMatch?.playerExtra ?? [])] }
        : { white: [...activePlayerModifierIds, ...(storyMatch?.playerExtra ?? [])], black: pendingBotModifierIds },
      ...(vsBot ? { seat: playerSide } : {}),
      timeControl: clockControl,
      ...(vsBot && selectedBot ? { bot: selectedBot } : {}),
      skins: currentSkins().choice,
    });
    if (!record) return;
    const story = storyMatch ? storyReplayTag(storyMatch, record) : null;
    if (story) record.story = story;
    recordedReplayIds.current.add(record.id);
    saveReplay(record);
    setFinishedReplay(record);
  }, [
    match,
    matchLive,
    vsBot,
    selectedBot,
    profile,
    currentMatchStartedAt,
    activePlayerModifierIds,
    pendingBotModifierIds,
    clockControl,
  ]);

  /** Saves the bot draft as it changes. */
  function handleDraftChange(draft: DraftSnapshot) {
    if (!saveId || !selectedBot) return;
    recordEvicted(saveGame({
      v: SAVE_VERSION,
      id: saveId,
      bot: selectedBot,
      mode: botSelectMode ?? 'run',
      matchMode: currentMatchMode,
      startedAt: currentMatchStartedAt,
      updatedAt: new Date().toISOString(),
      draft,
      ...(botGameColor === 'black' ? { color: 'black' as const } : {}),
    }));
  }

  /** Opens a saved bot game where it was left. Returns false if it could not be rebuilt. */
  function resumeSavedGame(save: SavedBotGame, runtime: GameRuntime): boolean {
    setStoryMatch(null);
    setBotGameColor(save.color ?? 'white');
    let state: GameState | null = null;
    if (save.match) {
      state = runtime.rebuildMatch(save.id, save.match, save.startedAt, save.color ?? 'white');
      matchRelics.current = save.match.relics ?? [];
      if (!state || state.status !== 'active') {
        removeSavedGame(save.id);
        return false;
      }
    }
    setSaveId(save.id);
    setSelectedBot(save.bot);
    setVsBot(true);
    // Coming back to the match on the board keeps its clock. A save from earlier picks up
    // its saved clock (#312); one saved without a clock plays untimed.
    if (save.id !== gameStateIdRef.current) {
      const saved = save.match?.clock;
      setClockRestore(saved ? { id: save.id, clock: saved } : null);
      setClockControl(saved?.control ?? 'untimed');
    }
    setBotSelectMode(save.mode);
    setCurrentMatchMode(resumedBotMatchMode(save.matchMode));
    setCurrentMatchStartedAt(save.startedAt);
    setChatEntries([]);
    setDialogueQueue([]);
    setPendingDialogue(null);
    if (save.match && state) {
      setActivePlayerModifierIds(save.match.playerModifierIds);
      setPendingBotModifierIds(save.match.botModifierIds);
      setDraftResume(null);
      // The match already started and its moves were already announced.
      recordedStartIds.current.add(state.id);
      // Its level-up moment counts from here: what it earns from now on.
      levelAtStart.current = profile ? { gameId: state.id, profile } : null;
      lastReactedMoveId.current = `${state.id}:${state.moveHistory.length}`;
      lastAnnouncedEventId.current = state.eventHistory[state.eventHistory.length - 1]?.id ?? null;
      setMatch({ state, actions: save.match.actions });
      setScreen('game');
    } else {
      setActivePlayerModifierIds([]);
      setPendingBotModifierIds([]);
      setDraftResume(save.draft ?? null);
      setScreen('draft');
    }
    return true;
  }
  const resumeRef = useRef(resumeSavedGame);
  resumeRef.current = resumeSavedGame;

  /**
   * Set while a reload waits for the game code to reopen this tab's game. The tab's save is
   * kept until then, so another reload in the meantime still reopens it.
   */
  const reloadResume = useRef(false);
  // A reload on a match or draft address picks up the game this tab was showing.
  useEffect(() => {
    if (OPENED_ON !== 'game' && OPENED_ON !== 'draft') return;
    const id = readTabSave();
    if (!id) return;
    const save = readSavedGames().find(saved => saved.id === id);
    reloadResume.current = true;
    let stale = false;
    const done = () => {
      reloadResume.current = false;
      writeTabSave(saveIdRef.current);
    };
    withRuntime(
      runtime => {
        done();
        // A graduation match that cannot come back is forgotten, so the next match does not count.
        if (save) {
          if (!resumeRef.current(save, runtime)) forgetCoachMatch();
        } else forgetCoachMatch();
        // A Story match is saved with the run, not with the bot games. If another tab (a
        // duplicated one) is playing it, the Story screen says so.
        if (!save && runtime.savedStoryMatchId() === id) {
          void claimStoryMatch().then(mine => {
            // The player may have moved on from the menu while this waited.
            if (screenRef.current !== 'menu') {
              if (mine) releaseStoryMatch();
            } else if (!mine) setScreen('story');
            else if (!resumeStoryRef.current(runtime)) releaseStoryMatch();
          });
        }
      },
      () => {
        // React's dev double run drops the first wait for the second: nothing changed.
        if (stale) return;
        // Otherwise the player moved on while the game code loaded: the match is not coming back.
        done();
        forgetCoachMatch();
      },
    );
    return () => {
      stale = true;
    };
  }, [withRuntime]);
  // Declared after the resume, so the resume reads the old value first.
  useEffect(() => {
    if (!reloadResume.current) writeTabSave(saveId);
  }, [saveId]);

  /** Opens a fresh draft against the selected bot, saved under a new id. */
  function openDraft() {
    setSaveId(newSaveId());
    setDraftResume(null);
    setPendingBotModifierIds([]);
    setActivePlayerModifierIds([]);
    setCurrentMatchStartedAt(new Date().toISOString());
    setScreen('draft');
  }

  /** Drops the save of the match or draft being left. */
  function forgetCurrentSave() {
    if (saveId) removeSavedGame(saveId);
    setSaveId(null);
  }

  useEffect(() => {
    if (!infoMessage) return;
    const timer = setTimeout(() => setInfoMessage(null), 2200);
    return () => clearTimeout(timer);
  }, [infoMessage]);

  // Story matches (#339, #340): the opponent, Wren, Margaret and Viktor speak in their own voices.
  const storyVoiceMemory = useRef<StoryVoiceMemory>({ spokenPly: 0, announced: 0, tipPretend: false, tipPhase: false });
  const storyPrevState = useRef<GameState | null>(null);
  useEffect(() => {
    if (!storyMatch || screen !== 'game') return;
    const prev = storyPrevState.current;
    storyPrevState.current = gameState;
    // A move, or a boss event without a move (the Archivist writing his Script).
    if (!prev || prev.id !== gameState.id || (gameState.moveHistory.length <= prev.moveHistory.length && gameState.eventHistory.length <= prev.eventHistory.length)) return;
    const runtime = gameRuntime();
    const lines = runtime.storyMoveLines({ ...storyMatch, subtitles: loadSettings().subtitles }, prev, gameState, storyVoiceMemory.current);
    // Kept with the match, so Wren does not announce a rule twice after a reload.
    if (saveId && gameState.id === saveId) runtime.updateStoryMatchVoice(saveId, storyVoiceMemory.current);
    if (lines.length) queueStoryLines(lines, gameState);
  }, [gameState, screen, storyMatch]);

  useEffect(() => {
    if (!vsBot || !selectedBot) return;
    if (screen !== 'game') return;
    if (storyMatch) return;

    const latestMove = gameState.moveHistory[gameState.moveHistory.length - 1];
    if (!latestMove) return;
    const moveKey = `${gameState.id}:${gameState.moveHistory.length}`;
    if (lastReactedMoveId.current === moveKey) return;
    // After Ctrl+Z (MOD-C015) the move list is shorter: those moves were already reacted to.
    const [reactedId, reactedLen] = (lastReactedMoveId.current ?? '').split(':');
    if (reactedId === gameState.id && gameState.moveHistory.length < Number(reactedLen)) return;

    const currentSpeaker = getBotSpeaker(selectedBot);
    const currentOpponentName = currentSpeaker?.name ?? 'Opponent';
    const currentPortrait = currentSpeaker?.sprite ?? null;
    const currentOpponentIcon = currentPortrait ? null : currentSpeaker?.icon ?? null;

    const moveIndex = gameState.moveHistory.length - 1;
    const reaction = getBotReaction({
      speakerId: selectedBot,
      moveRecord: latestMove,
      moveIndex,
      gameStatus: gameState.status,
      playerColor: playerSide,
    });

    lastReactedMoveId.current = moveKey;
    if (!reaction) return;

    setDialogueQueue(prev => [
      ...prev,
      {
        id: `chat-${moveKey}`,
        order: gameRuntime().getDerivedFeedOrder(gameState, prev) + 1,
        ply: gameState.moveHistory.length,
        author: currentOpponentName,
        text: reaction.text,
        source: 'bot',
        avatarLabel: currentOpponentName.slice(0, 1).toUpperCase(),
        avatarIcon: currentOpponentIcon,
        portraitSrc: currentPortrait,
        portraitSlotLabel: currentSpeaker?.portraitSlotLabel ?? `${currentOpponentName} Portrait`,
        dialogueTheme: currentSpeaker?.dialogueTheme ?? 'npc',
        dialogueExpression: reaction.expression,
      },
    ]);
  }, [gameState, screen, selectedBot, vsBot, storyMatch]);

  useEffect(() => {
    const latestEvent = gameState.eventHistory[gameState.eventHistory.length - 1];
    if (!latestEvent) {
      lastAnnouncedEventId.current = null;
      return;
    }
    if (latestEvent.id === lastAnnouncedEventId.current) return;

    // Events only come from a real match, so the game code has loaded.
    const { pickBannerEvent, getModifierEventBannerMessage } = gameRuntime();
    const bannerEvent = pickBannerEvent(gameState.eventHistory, lastAnnouncedEventId.current);
    lastAnnouncedEventId.current = latestEvent.id;
    if (bannerEvent) {
      setInfoIsEvent(true);
      setInfoMessage(getModifierEventBannerMessage(bannerEvent, playerName, vsBot ? opponentName : 'Black'));
    }
  }, [gameState.eventHistory]);

  useEffect(() => {
    if (screen !== 'game') return;
    if (!profile) return;
    if (recordedStartIds.current.has(gameState.id)) return;

    const nextProfile = recordProfileMatchStart(profile, currentMatchMode);
    recordedStartIds.current.add(gameState.id);
    // The level before this match, for the level-up moment once it ends (levelMoment.ts).
    levelAtStart.current = { gameId: gameState.id, profile };
    setProfile(nextProfile);
  }, [screen, profile, gameState.id, currentMatchMode]);

  // The level-up moment: once this match has ended, the level it reached (its start, its result
  // and any achievement it unlocked) against the level before it. Only while its screen is up:
  // leaving the match, or another account signing in, forgets the start, so a level gained anywhere
  // else (an online game, an abandoned save, a sign-in) never shows on this match's card.
  const levelScreen = screen === 'settings' ? prevScreen : screen;
  const levelOwner = account.account?.id ?? account.account?.username ?? 'guest';
  useEffect(() => {
    if (levelScreen !== 'game') levelAtStart.current = null;
  }, [levelScreen]);
  useEffect(() => {
    levelAtStart.current = null;
  }, [levelOwner]);
  useEffect(() => {
    const start = levelAtStart.current;
    if (levelScreen !== 'game' || !profile || !start || start.gameId !== gameState.id || !isFinished(gameState)) return;
    noteLevel(gameState.id, start.profile, profile);
  }, [profile, gameState, levelScreen]);

  useEffect(() => {
    if (!profile) return;
    if (gameState.status !== 'checkmate' && gameState.status !== 'draw' && gameState.status !== 'timeout') return;
    if (recordedCompletionIds.current.has(gameState.id)) return;

    const result =
      gameState.status === 'draw'
        ? 'draw'
        : gameState.status === 'timeout'
          ? gameState.timedOut === botSide ? 'win' : 'loss'
          : gameState.turn === botSide ? 'win' : 'loss';

    const nextProfile = recordProfileMatchCompletion(profile, {
      matchId: gameState.id,
      playedAt: currentMatchStartedAt,
      mode: currentMatchMode,
      opponentName: getBotSpeaker(selectedBot)?.name ?? 'Opponent',
      opponentType: vsBot ? 'bot' : 'player',
      result,
      outcome: gameState.status === 'draw' ? 'draw' : gameState.status === 'timeout' ? 'timeout' : 'checkmate',
      moveCount: gameState.moveHistory.length,
      draftedModifierIds: activePlayerModifierIds,
    });

    recordedCompletionIds.current.add(gameState.id);
    setProfile(nextProfile);
    reportAchievements(gameState, result);
    finishGraduation(gameState.id);
  }, [
    profile,
    gameState.status,
    gameState.turn,
    gameState.timedOut,
    gameState.id,
    gameState.moveHistory.length,
    currentMatchStartedAt,
    currentMatchMode,
    selectedBot,
    vsBot,
    activePlayerModifierIds,
  ]);

  // Offer the optional debrief on the result card once a local game ends, once
  // per game. It never opens by itself, so the player sees the final board first.
  useEffect(() => {
    if (!isFinished(gameState)) {
      setDebriefReady(null);
      return;
    }
    if (portable || screen !== 'game' || !settings.postGameSurveys) return;
    if (surveyedIds.current.has(gameState.id)) return;
    surveyedIds.current.add(gameState.id);
    const context: GameSurveyContext = {
      mode: vsBot ? 'bot' : 'local',
      modifierIds: gameState.activeModifiers.map(mod => mod.id),
      result: resultFor(gameState, playerSide),
      details: {
        matchMode: currentMatchMode,
        bot: vsBot ? selectedBot : null,
        moves: gameState.moveHistory.length,
        ending: gameState.status,
      },
    };
    setDebriefReady(context);
  }, [screen, settings.postGameSurveys, gameState, vsBot, selectedBot, currentMatchMode]);

  const surveyOverlay = surveyFor ? (
    <PostGameSurvey
      context={surveyFor}
      onClose={() => setSurveyFor(null)}
      onStopAsking={() => {
        const next = { ...settings, postGameSurveys: false };
        saveSettings(next);
        setSettings(next);
      }}
    />
  ) : null;

  /**
   * Shows "Leave this match?" when leaving now would record a loss and the
   * player wants a confirm step. Returns true when it is asking.
   */
  function askLeave(way: 'menu' | 'new' | 'back'): boolean {
    // A saved bot match is kept, not lost, when you leave it. Only New Game gives it up.
    if (way !== 'new' && matchIsSaved()) return false;
    const ask = shouldAskBeforeLeaving({
      confirmResign: settings.confirmResign,
      hasProfile: Boolean(profile),
      state: gameState,
      recordedIds: recordedCompletionIds.current,
      ...(vsBot ? { you: playerSide } : {}),
      // New game throws the unfinished game away, so it always asks (first-time player audit, 9).
      always: way === 'new',
    });
    if (!ask) return false;
    setLeaveAsk(way);
    return true;
  }

  function confirmLeave() {
    const way = leaveAsk;
    setLeaveAsk(null);
    if (way === 'menu') leaveToMenu();
    else if (way === 'new') startNewGame();
    else if (way === 'back') {
      leaveConfirmed.current = true;
      window.history.back();
    }
  }

  function commitAbandonmentIfNeeded() {
    if (!profile) return;
    if (gameState.status !== 'active') return;
    if (!movedYet(gameState, vsBot ? playerSide : undefined)) return;
    if (recordedCompletionIds.current.has(gameState.id)) return;

    const nextProfile = recordProfileMatchCompletion(profile, {
      matchId: gameState.id,
      playedAt: currentMatchStartedAt,
      mode: currentMatchMode,
      opponentName: getBotSpeaker(selectedBot)?.name ?? 'Opponent',
      opponentType: vsBot ? 'bot' : 'player',
      result: 'loss',
      outcome: 'abandoned',
      moveCount: gameState.moveHistory.length,
      draftedModifierIds: activePlayerModifierIds,
    });

    recordedCompletionIds.current.add(gameState.id);
    // A left game counts too: no card to show it on, but the Roost's Level chip still pulses.
    noteLevel(gameState.id, profile, nextProfile);
    setProfile(nextProfile);
    reportAchievements({ ...gameState, status: 'abandoned', turn: playerSide }, 'loss');
  }

  /** Which run and floor a finished Story match belongs to, and whether it ended the run, for the Replays list. */
  function storyReplayTag(spec: StoryMatchSpec, record: MatchRecord): StoryReplayTag | null {
    if (!spec.run) return null;
    const result = record.winner === 'draw' || record.winner === null ? 'draw' : record.winner === playerSide ? 'win' : 'loss';
    const facts = gameRuntime().storyRunFactsFor(spec, result, undefined, 0, isStalemate(gameState));
    const end = facts?.cleared ? 'cleared' : facts?.runOver ? 'lost' : undefined;
    return { runId: spec.run.id, tower: spec.tower ?? 1, ...(typeof spec.floor === 'number' ? { floor: spec.floor } : {}), ...(spec.boss ? { boss: true } : {}), ...(end ? { end } : {}) };
  }

  /** A nudge's lesson is over: reopen the draft or match it was shown in, or the Park if that is gone. */
  function returnFromNudge() {
    const back = nudgeReturn;
    // The match is still on the board: show it again as it was, chat and all.
    if (back?.screen === 'game' && back.saveId === gameStateIdRef.current && gameState.status === 'active') {
      setScreen('game');
      return;
    }
    withRuntime(runtime => {
      const save = back ? readSavedGames().find(saved => saved.id === back.saveId) : undefined;
      if (!save || !resumeSavedGame(save, runtime)) setScreen('menu');
    });
  }

  /** Forgets a graduation that never got its game. One tied to a game waits for that game to end. */
  function forgetCoachMatch() {
    if (coachMatch.current?.gameId) return;
    coachMatch.current = null;
    writeCoachMatch(null);
  }

  /** The graduation is this draft or match, or is still waiting for its game. */
  function graduationInPlay(): boolean {
    const graduation = coachMatch.current;
    return graduation !== null && (graduation.gameId === null || graduation.gameId === saveId);
  }

  /** A graduation match ended (win, loss or draw): the lesson is done, and the hand-off plays once. */
  function finishGraduation(gameId: string) {
    const graduation = coachMatch.current;
    if (!graduation || graduation.gameId !== gameId) return;
    coachMatch.current = null;
    // Another tab may have started a newer graduation since: leave that one be.
    if (readCoachMatch()?.gameId === gameId) writeCoachMatch(null);
    const myMoves = gameState.moveHistory.filter(record => record.move.playerColor === playerSide).length;
    const lesson = graduationLesson(graduation, { id: gameId, bot: selectedBot, myMoves }, GRADUATION_MIN_MOVES);
    if (!lesson) return;
    coach.mark(lesson, 'done');
    setGraduationResult({ gameId, track: graduation.track });
    if (!progression.save.coach.handoff) setHandoffDue(true);
  }

  /** Judges a finished bot or local game for achievements. The player is White. */
  function reportAchievements(state: GameState, result: GameFacts['result']) {
    // A stalemate that will be played again gives no Mastery XP and no achievements, as on the server.
    if (storyMatch?.stalemateRematch && isStalemate(state) && storyMatch.stalemateRematch.played < storyMatch.stalemateRematch.cap) return;
    const drafted = lastDraft.current?.gameId === state.id || activePlayerModifierIds.length > 0;
    const seen = clockSeen.current.view;
    const whiteLeft = seen ? Math.max(0, seen.remaining.white - (seen.running === 'white' ? Date.now() - clockSeen.current.at : 0)) : null;
    // A Story match is judged with its run's card costs, as the server does.
    const facts = withCosts(storyMatch?.costs, () => gameFacts(state, playerSide, {
      opponent: vsBot ? 'bot' : 'local',
      matchMode: currentMatchMode === 'story' ? 'story' : 'quick',
      bot: vsBot ? selectedBot : null,
      ...(storyMatch ? { npcId: storyMatch.npcId, storyRun: gameRuntime().storyRunFactsFor(storyMatch, result, { cards: storyMatch.playerCards, trinkets: storyMatch.trinkets ?? [], ...(storyMatch.quirks?.length ? { quirks: storyMatch.quirks } : {}), ...(storyMatch.rules ? { rules: storyMatch.rules } : {}), actions: match.actions }, gameRuntime().crumbFeathers(state, playerSide), isStalemate(state)) } : {}),
      result,
      drafted: drafted ? activePlayerModifierIds : null,
      ...(drafted ? { draftMastery: draftMasteryOf(progression.save, activePlayerModifierIds) } : {}),
      setsUsed: setsInUse(currentSkins().choice).length,
      ...(isFullCrayon(currentSkins().choice) ? { fullCrayon: true } : {}),
      pieceSets: setsInUse(currentSkins().choice),
      usedRandom: lastDraft.current?.gameId === state.id && lastDraft.current.random,
      ...(coachMatch.current && coachMatch.current.gameId === state.id ? { coachTrack: coachMatch.current.track } : {}),
      clock: seen && whiteLeft !== null
        ? { control: seen.control, remaining: { white: whiteLeft, black: seen.remaining.black }, running: null, since: null, started: true }
        : null,
    }));
    if (facts) {
      achievements.recordGame(facts);
      const gain = progression.recordGame(facts);
      if (gain) {
        const rows = levelUpRows(gain.gained, gain.mastery);
        setLevelUps({ gameId: state.id, rows });
        // The Scrapbook marks these cards "New pick" until the player looks.
        addNewPicks(rows.filter(row => row.unlocked.length > 0).map(row => row.id));
      }
    }
  }

  /** From the level-up list: the card's row on the Scrapbook's Card Mastery page. */
  function openCardPick(cardId: string) {
    // A Story match is settled first, as Back to the tower would: the run records its result.
    if (storyMatch) settleStoryMatch(rt);
    clearNewPick(cardId);
    setLevelUps(null);
    setScrapbookFromSkins(false);
    setScrapbookFocus(cardId);
    setScreen('scrapbook');
  }

  function goToScrapbook() {
    playClick();
    setScrapbookFromSkins(false);
    setScrapbookFocus(null);
    setScreen('scrapbook');
  }

  function goToSkins() {
    playClick();
    setSkinsFrom(null);
    setScreen('skins');
  }

  function goToSettings() {
    // A second tap while Settings is still loading must not make Settings its own back screen.
    if (screen === 'settings') return;
    playClick();
    setAccountStart(undefined);
    setPrevScreen(screen);
    setScreen('settings');
  }
  // The gear on every screen opens Settings the same way. Set before the screens' effects run.
  useLayoutEffect(() => {
    setSettingsOpener(goToSettings);
  });


  /** Opens Settings on the account form, ready to turn the guest profile into an account. */
  function goToLinkAccount() {
    // A second tap while Settings is still loading must not make Settings its own back screen.
    if (screen === 'settings') return;
    playClick();
    setAccountStart('register');
    setPrevScreen(screen);
    setScreen('settings');
  }

  function goToProfile() {
    playClick();
    setScreen('profile');
  }

  function goToRoost() {
    playClick();
    setScreen('roost');
  }

  function goToCollection() {
    playClick();
    setScreen('collection');
  }

  // In check for over 30 seconds: the coach offers the check lesson once (section 4.4).
  const lastNotation = gameState.moveHistory[gameState.moveHistory.length - 1]?.notation ?? '';
  // Not while another dialog is open (leaving, a promotion choice): the timer starts again after it.
  // First match with a fog card: the coach offers M7 (section 4.4) on the match's first turn, before
  // any move. Not in the draft, where the prompt covered Start match (first-time player audit, 7).
  const fogMatch = screen === 'game' && gameState.status === 'active' && gameState.moveHistory.length === 0
    && gameState.activeModifiers.some(mod => ALL_MODIFIERS.find(card => card.id === mod.id)?.category === 'D');
  useEffect(() => {
    if (fogMatch) offerNudge('fog', clockControl !== 'untimed');
    // offerNudge reads the latest settings and only offers once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fogMatch, gameState.id]);

  const stuckInCheck = screen === 'game' && gameState.status === 'active' && gameState.turn === playerSide && /[+]$/.test(lastNotation) && leaveAsk === null && !boardPopup;
  useEffect(() => {
    if (!stuckInCheck) return;
    const timer = window.setTimeout(() => offerNudge('check', clockControl !== 'untimed'), 30_000);
    return () => window.clearTimeout(timer);
    // offerNudge reads the latest settings when it fires.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stuckInCheck, gameState.moveHistory.length]);

  // The graduation match is the first draft or match opened after the Coach's M10 or B10.
  // Once it has a save it stays tied to that game, so leaving and resuming it still counts (#587).
  // Leaving the path before it has one (the menu, another mode) forgets it.
  useEffect(() => {
    const graduation = coachMatch.current;
    // A draft's save id becomes its match's id (handleStartMatch).
    const step = graduationStep(graduation, screen, reloadResume.current, { saveId, gameId: gameState !== NO_MATCH ? gameState.id : null });
    if (step === 'forget') forgetCoachMatch();
    else if (step !== 'stay' && graduation) {
      graduation.gameId = step.tie;
      writeCoachMatch(graduation);
    }
  }, [screen, gameState, saveId]);

  // Keep the tour in step with the screen: a new screen opens its first step,
  // and leaving the tour's path (Menu, Back, another mode) ends it.
  const matchOver = gameState.status !== 'active';
  useEffect(() => {
    if (tutorialStep === null) return;
    const next = stepForScreen(tutorialStep, screen);
    if (next === null) {
      setTutorialStep(null);
    } else if (next !== tutorialStep) {
      setTutorialStep(next);
    }
  }, [screen, tutorialStep, matchOver]);
  // The tutorial match ended: the tour moves to its last step, so Got it is still there.
  useEffect(() => {
    if (screen !== 'game' || !matchOver) return;
    setTutorialStep(current => (current === null ? null : stepAfterMatchEnd(current)));
  }, [screen, matchOver]);

  function handleTutorialAction(step: TutorialStep) {
    if (step.action === 'start-match') {
      // The tour always plays Chick with a modifier draft, as White (its tips say so).
      handleMenuPlay('run');
      setSelectedBot('chick');
      setVsBot(true);
      setBotGameColor('white');
      openDraft();
    } else if (step.action === 'finish') {
      setTutorialStep(null);
    } else {
      setTutorialStep(current => (current === null ? null : current + 1));
    }
  }

  /** Hides the tour's tips. A graduation match still counts if it is played to the end. */
  function skipTutorial() {
    setTutorialStep(null);
  }

  /**
   * The Coach's graduation match: M10 is Chick with a draft and today's tour; B10 is plain chess vs Chick.
   * The match's facts carry the track, so the server grants the rewards.
   */
  function startGraduation(track: CoachTrack) {
    coachMatch.current = { track, gameId: null };
    writeCoachMatch(coachMatch.current);
    // Graduation matches are played as White, whatever the bot colour setting says.
    if (track === 'modifiers') {
      handleMenuPlay('run');
      setSelectedBot('chick');
      setVsBot(true);
      setBotGameColor('white');
      openDraft();
      setTutorialStep(1);
    } else {
      // B10: plain chess against Chick, no cards (tutorial-coach.md 4.1).
      withRuntime(runtime => {
        setPendingBotModifierIds([]);
        setActivePlayerModifierIds([]);
        setBotSelectMode('quick');
        selectBot('chick', runtime, 'quick', 'white');
      });
    }
  }

  function acceptGraduation() {
    coach.handedOff();
    setHandoffDue(false);
  }

  function visitCampaign() {
    acceptGraduation();
    setLastStoryMatch(null);
    setScreen('story');
  }

  function handleMenuPlay(mode: 'run' | 'quick') {
    setStoryMatch(null);
    setVsBot(false);
    setSelectedBot(null);
    setPendingBotModifierIds([]);
    setActivePlayerModifierIds([]);
    setBotSelectMode(mode);
    setCurrentMatchMode(botMatchMode());
    setScreen('botselect');
  }

  function handleBotSelect(botId: BotId) {
    playClick();
    withRuntime(runtime => selectBot(botId, runtime));
  }

  function selectBot(botId: BotId, runtime: GameRuntime, mode: BotSelectMode = botSelectMode, forceColor?: Color) {
    setStoryMatch(null);
    setSelectedBot(botId);
    setVsBot(true);
    // A reopened save below sets its own colour back.
    const color = forceColor ?? resolveBotColor(settings.botColor);
    setBotGameColor(color);

    if (mode === 'run' || mode === 'practice') {
      // Picking the bot of a draft you just left reopens it, never a second one.
      const left = findSavedDraft(saveId);
      if (left && left.bot === botId && left.mode === botSelectMode && resumeSavedGame(left, runtime)) return;
      openDraft();
      return;
    }

    const id = newSaveId();
    matchRelics.current = [];
    // The capture streak is on in bot games (Practice always goes through the draft, where it is off).
    const state = runtime.startMatchState(id, Date.now() | 0, [], [], [], color, [], 'on');
    reportUsage('bot_start', id);
    setSaveId(id);
    setActivePlayerModifierIds([]);
    setPendingBotModifierIds([]);
    setChatEntries([]);
    setDialogueQueue([]);
    setPendingDialogue(null);
    lastReactedMoveId.current = null;
    setCurrentMatchMode('quick');
    setCurrentMatchStartedAt(new Date().toISOString());
    setClockControl(settings.gameClock);
    setGameState(state);
    setScreen('game');
  }

  /** The Trinkets socketed on these cards that the player can bring (docs/progression.md 1.3). */
  function trinketsFor(cards: string[]): string[] {
    return matchTrinkets(cards, progression.save.sockets, progression.save.mastery, progression.owned);
  }

  /** The Quirks picked on these cards that the player has unlocked (modifier-upgrades.md 2.2). */
  function quirksFor(cards: string[]): string[] {
    return matchQuirks(cards, progression.save.picks, progression.save.mastery);
  }

  function handleStartMatch(playerModifierIds: string[], opponentModifierIds: string[], draft: { random: boolean } = { random: false }, chosen?: { relics: string[]; seed: number }) {
    const id = saveId ?? newSaveId();
    lastDraft.current = { gameId: id, random: draft.random };
    // Bot games bring Trinkets and Quirks only when the player turned on Upgraded Cards. Never Practice.
    // The bot always plays base cards.
    const relics = chosen?.relics ?? (vsBot && botSelectMode === 'run' && settings.upgradedCards ? [...trinketsFor(playerModifierIds), ...quirksFor(playerModifierIds)] : []);
    const seed = chosen?.seed ?? (Date.now() | 0);
    // The draft screen is part of the game code, so it has loaded.
    const runtime = gameRuntime();
    const color: Color = vsBot ? botGameColor : 'white';
    const state = runtime.startMatchState(id, seed, playerModifierIds, opponentModifierIds, relics, color, [], vsBot && botSelectMode === 'practice' ? undefined : 'on');
    // A Quirk's start choice (Tailor's Choice) comes before the board is shown. The game is built again from the same seed.
    const choice = runtime.quirkChoicesNeeded(state, color)[0];
    if (choice) {
      setQuirkChoice({ state, color, quirk: choice, choose: value => handleStartMatch(playerModifierIds, opponentModifierIds, draft, { relics: runtime.withQuirkChoice(relics, choice, value), seed }) });
      return;
    }
    setQuirkChoice(null);
    matchRelics.current = relics;
    reportUsage('bot_start', id);
    setSaveId(id);
    setDraftResume(null);
    setPendingBotModifierIds(opponentModifierIds);
    setActivePlayerModifierIds(playerModifierIds);
    setCurrentMatchMode(botMatchMode());
    setCurrentMatchStartedAt(new Date().toISOString());
    setClockControl(settings.gameClock);
    setChatEntries([]);
    setDialogueQueue([]);
    setPendingDialogue(null);
    lastReactedMoveId.current = null;
    setGameState(state);
    setScreen('game');
  }

  /** Queues Story lines as chat bubbles. A line with no speaker is the opponent's own. */
  function queueStoryLines(lines: readonly StoryLine[], state: GameState, spec: StoryMatchSpec | null = storyMatch) {
    if (!spec) return;
    setDialogueQueue(prev => {
      let order = gameRuntime().getDerivedFeedOrder(state, prev);
      return [
        ...prev,
        ...lines.map((line, i): MatchChatEntry => {
          const author = line.speaker ?? spec.npcName.split(',')[0];
          const viktor = author === 'Viktor';
          order += 1;
          return {
            id: `story-${state.id}-${state.moveHistory.length}-${i}-${line.id}`,
            order,
            ply: state.moveHistory.length,
            author,
            text: line.text,
            source: viktor ? 'player' : 'bot',
            ...(viktor ? {} : { sourceLabel: 'Story' }),
            avatarLabel: author.slice(0, 1).toUpperCase(),
            avatarIcon: null,
            portraitSrc: line.speaker ? avatarForSpeaker(line.speaker) : avatarFor(spec.npcId),
            portraitSlotLabel: `${author} Portrait`,
            dialogueTheme: viktor ? 'player' : 'npc',
            dialogueExpression: 'neutral',
          };
        }),
      ];
    });
  }

  /** A saved Story line back as a chat entry, with its portrait picked again for this build. */
  function storyLineEntry(line: StoryMatchLine, spec: StoryMatchSpec): MatchChatEntry {
    const npc = spec.npcName.split(',')[0];
    const portraitSrc = avatarForSpeaker(line.author) ?? (line.author === npc ? avatarFor(spec.npcId) : null);
    return { ...line, avatarIcon: null, portraitSrc, ...(line.shownInDialogue ? { spokenLive: true } : {}) };
  }

  // Once the match is over, lines still waiting in the speech bubble show in the chat at once.
  const feedChatEntries = useMemo(
    () => withWaitingLines(chatEntries, pendingDialogue, dialogueQueue, gameState.status),
    [chatEntries, pendingDialogue, dialogueQueue, gameState.status],
  );

  // Keep the Story lines with the saved match, so a reload shows them again (#510).
  useEffect(() => {
    if (!storyMatch || !rt || screen !== 'game' || !saveId || match.state.id !== saveId) return;
    const lines = [...chatEntries, ...(pendingDialogue ? [pendingDialogue] : []), ...dialogueQueue]
      .filter(entry => entry.id.startsWith('story-'))
      .map(({ portraitSrc: _portrait, avatarIcon: _icon, ...line }) => line);
    rt.updateStoryMatchLines(saveId, lines);
  }, [chatEntries, pendingDialogue, dialogueQueue, storyMatch, rt, screen, saveId, match.state.id]);

  /** Starts a Story match from the run (#298). Viktor is White; the opponent's cards are fixed. */
  function startStoryMatch(storySpec: StoryMatchSpec, runtime: GameRuntime, chosenQuirks?: string[]) {
    const id = newSaveId();
    // Story is where Trinkets live: they ride with Viktor's match relics.
    // A rematch after a stalemate keeps the Trinkets and Quirks of the first match.
    const trinkets = storySpec.rematchKit?.trinkets ?? trinketsFor(storySpec.playerCards);
    // A start choice (Tailor's Choice) rides with the Quirks, so the run proof carries it.
    const quirks = chosenQuirks ?? storySpec.rematchKit?.quirks ?? quirksFor(storySpec.playerCards);
    // The card rules versions go with the proof, so a run that spans a rules change still replays (docs/replays.md).
    const rules = currentRules([...storySpec.playerCards, ...(storySpec.playerExtra ?? []), ...storySpec.opponentCards]);
    const spec = { ...storySpec, relics: [...storySpec.relics, ...trinkets, ...quirks], trinkets, ...(quirks.length ? { quirks } : {}), ...(rules ? { rules } : {}) };
    // Boss fights show the counter only: the payoff never skips a boss's ending.
    const viktor = spec.viktor ?? 'white';
    const started = runtime.startMatchState(id, spec.seed, [...spec.playerCards, ...(spec.playerExtra ?? [])], spec.opponentCards, spec.relics, viktor, spec.opponentRelics ?? [], spec.boss ? 'show' : 'on', spec.boons ?? []);
    // Version 3 runs: Napkins are on, as in the run's replay (story/verify.ts replayStoryMatch).
    const state = spec.napkins ? runtime.withNapkins(started, viktor, { boss: spec.boss }) : started;
    const choice = runtime.quirkChoicesNeeded(state, viktor)[0];
    if (choice) {
      setQuirkChoice({ state, color: viktor, quirk: choice, story: true, choose: value => startStoryMatch(storySpec, runtime, runtime.withQuirkChoice(quirks, choice, value)) });
      return;
    }
    setQuirkChoice(null);
    matchRelics.current = spec.relics;
    reportUsage('bot_start', id);
    const startedAt = new Date().toISOString();
    runtime.beginStoryMatch(id, spec, startedAt);
    setStoryMatch(spec);
    setSelectedBot(spec.bot);
    setVsBot(true);
    setBotSelectMode(null);
    setSaveId(id);
    setDraftResume(null);
    setPendingBotModifierIds(spec.opponentCards);
    setActivePlayerModifierIds(spec.playerCards);
    setCurrentMatchMode('story');
    setCurrentMatchStartedAt(startedAt);
    setClockControl('untimed');
    setChatEntries([]);
    setDialogueQueue([]);
    setPendingDialogue(null);
    lastReactedMoveId.current = null;
    storyVoiceMemory.current = runtime.newStoryVoiceMemory();
    storyPrevState.current = state;
    setGameState(state);
    setScreen('game');
    const opening = runtime.storyOpeningLines({ ...spec, subtitles: loadSettings().subtitles });
    if (opening.length) queueStoryLines(opening, state, spec);
  }

  /**
   * Opens the saved Story match where it stopped (after a reload or a closed tab).
   * Returns false when there is none or it no longer replays; the run then offers the match afresh.
   */
  function resumeStoryMatch(runtime: GameRuntime): boolean {
    const saved = runtime.readStoryMatch();
    if (!saved) return false;
    const state = runtime.rebuildStoryMatch(saved);
    if (!state) {
      runtime.clearStoryMatch();
      return false;
    }
    // A match saved before the spec kept its run: the save knows the run and its place in it.
    const spec = saved.spec.run ? saved.spec : { ...saved.spec, run: { id: saved.runId, at: saved.at } };
    matchRelics.current = spec.relics;
    setStoryMatch(spec);
    setSelectedBot(spec.bot);
    setVsBot(true);
    setBotSelectMode(null);
    setSaveId(saved.id);
    setDraftResume(null);
    setPendingBotModifierIds(spec.opponentCards);
    setActivePlayerModifierIds(spec.playerCards);
    setCurrentMatchMode('story');
    setCurrentMatchStartedAt(saved.startedAt);
    setClockRestore(null);
    setClockControl('untimed');
    // The Story lines come back too (#510): read ones in the chat, unread ones are spoken again.
    const lines = (saved.lines ?? []).map(line => storyLineEntry(line, spec));
    setChatEntries(lines.filter(line => line.shownInDialogue));
    setDialogueQueue(lines.filter(line => !line.shownInDialogue));
    setPendingDialogue(null);
    // The match already started and its moves were already announced.
    recordedStartIds.current.add(state.id);
    // Its level-up moment counts from here: what it earns from now on.
    levelAtStart.current = profile ? { gameId: state.id, profile } : null;
    lastReactedMoveId.current = `${state.id}:${state.moveHistory.length}`;
    lastAnnouncedEventId.current = state.eventHistory[state.eventHistory.length - 1]?.id ?? null;
    // A match that ended before the reload was already counted and kept as a replay.
    // The result card links to that replay again (#511). One no longer kept was removed
    // or pushed out, so it is not saved again.
    if (state.status !== 'active') {
      recordedCompletionIds.current.add(state.id);
      recordedReplayIds.current.add(state.id);
      setFinishedReplay(findReplay(state.id));
    }
    // Moves played before the reload were already spoken.
    // What the voices said before the reload (Wren's announcements, tips) is not said again.
    storyVoiceMemory.current = runtime.restoreStoryVoiceMemory(saved.voice, state.moveHistory.length);
    storyPrevState.current = state;
    setMatch({ state, actions: saved.actions });
    setScreen('game');
    return true;
  }
  const resumeStoryRef = useRef(resumeStoryMatch);
  resumeStoryRef.current = resumeStoryMatch;
  // Opening the Story with a match saved mid-way (a closed tab) goes straight back to that match,
  // unless another tab is playing it: then this one says so and waits.
  const [storyElsewhere, setStoryElsewhere] = useState(false);
  const [classic, setClassic] = useState(() => import.meta.env.DEV && location.hash.includes('classic'));
  useEffect(() => {
    if (screen === 'menu') setClassic(false);
  }, [screen]);
  const [storyRetry, setStoryRetry] = useState(0);
  // Opening the Story starts the map's handwriting font now, while the game code loads, for players the
  // idle preload skipped (Save-Data, or a link straight to the Story). TowerMap re-measures when it lands.
  useEffect(() => {
    if (screen === 'story') void warmHandFont();
  }, [screen]);
  useEffect(() => {
    if (screen !== 'story' || !rt || storyMatch) return;
    if (!rt.savedStoryMatchId()) {
      setStoryElsewhere(false);
      return;
    }
    let live = true;
    void claimStoryMatch().then(mine => {
      if (!live) {
        if (mine) releaseStoryMatch();
        return;
      }
      setStoryElsewhere(!mine);
      if (mine && !resumeStoryRef.current(rt)) releaseStoryMatch();
    });
    return () => {
      live = false;
    };
  }, [screen, rt, storyMatch, storyRetry]);
  // A tab holds the Story match only while it is on the board.
  useEffect(() => {
    if (!storyMatch) releaseStoryMatch();
  }, [storyMatch]);
  /** Starts the run's match, unless another tab is playing the Story. */
  const playingStory = useRef(false);
  function playStoryMatch(spec: StoryMatchSpec, runtime: GameRuntime) {
    // A double tap starts one match.
    if (playingStory.current) return;
    playingStory.current = true;
    void claimStoryMatch().then(mine => {
      playingStory.current = false;
      if (screenRef.current !== 'story') {
        if (mine) releaseStoryMatch();
        return;
      }
      setStoryElsewhere(!mine);
      if (!mine) return;
      // Another tab may have played this match meanwhile, or left it half way: show the run
      // as it is now, which resumes a saved match instead of starting it again.
      if (!runtime.storyMatchIsWaiting(spec) || runtime.savedStoryMatchId()) {
        releaseStoryMatch();
        setStoryRetry(n => n + 1);
        return;
      }
      startStoryMatch(spec, runtime);
    });
  }

  // Story: the opponent's closing lines for the result card, once the match is over.
  // Madness comes from the match's cards: every loadout curse is always brought (lockedPicks),
  // so it is the run's Madness, the same the Story screen filters 51+ lines by.
  const storyClosing = useMemo(
    () => (storyMatch && rt && gameState.status !== 'active' ? rt.closingLines(storyMatch.npcId, finishedResult(gameState), storyMatch.playerCards, settings.subtitles) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- finishedResult reads only these fields of the state.
    [storyMatch, rt, gameState.id, gameState.status, gameState.turn, gameState.resignedBy, gameState.timedOut, settings.subtitles, playerSide],
  );
  // How many of them the player has read on the result card. The Story screen shows the rest.
  // The count belongs to one list of lines, so a new match never inherits the last one's.
  const storyClosingNow = useRef(storyClosing);
  storyClosingNow.current = storyClosing;
  const storyClosingRead = useRef<{ lines: readonly unknown[]; count: number } | null>(null);
  const onClosingRead = useCallback((count: number) => {
    storyClosingRead.current = { lines: storyClosingNow.current, count };
  }, []);

  /** A finished match's result for the player. */
  function finishedResult(s: GameState): 'win' | 'loss' | 'draw' {
    if (s.status === 'draw') return 'draw';
    const lost =
      (s.status === 'checkmate' && s.turn === playerSide) ||
      (s.status === 'resigned' && s.resignedBy === playerSide) ||
      (s.status === 'timeout' && s.timedOut === playerSide) ||
      s.status === 'abandoned';
    return lost ? 'loss' : 'win';
  }

  /**
   * Settles the Story match on the board when the player leaves it, by any way out.
   * A finished match records its result. A match left after a move is a loss, like
   * resigning. A match left before any move records nothing: it starts again from the run.
   * Returns the result recorded, or null.
   */
  function settleStoryMatch(runtime: GameRuntime | null): 'win' | 'loss' | 'draw' | null {
    if (!storyMatch) return null;
    const s = gameState;
    setStoryMatch(null);
    if (!runtime) return null;
    const result: 'win' | 'loss' | 'draw' | null = s.status === 'active' ? (s.moveHistory.length > 0 ? 'loss' : null) : finishedResult(s);
    if (result) {
      // The proof lets the server play the match again before it pays anything (docs/progression.md section 10).
      runtime.finishStoryMatch(result, { cards: storyMatch.playerCards, trinkets: storyMatch.trinkets ?? [], ...(storyMatch.quirks?.length ? { quirks: storyMatch.quirks } : {}), ...(storyMatch.rules ? { rules: storyMatch.rules } : {}), actions: match.actions }, runtime.crumbFeathers(s, playerSide), isStalemate(s));
      // Closing lines already read on the result card are not shown again on the Story screen;
      // any the player skipped (left early, or tapped only some) still are.
      const read = storyClosingRead.current;
      const closingRead = s.status !== 'active' && read?.lines === storyClosing ? Math.min(read.count, storyClosing.length) : 0;
      setLastStoryMatch({ npcId: storyMatch.npcId, result, ...(result === 'draw' && s.drawReason ? { drawReason: s.drawReason } : {}), ...(closingRead ? { closingRead } : {}) });
    } else {
      runtime.clearStoryMatch();
      setLastStoryMatch(null);
    }
    return result;
  }

  /** A finished game drawn by stalemate. */
  function isStalemate(s: GameState): boolean {
    return s.status === 'draw' && s.drawReason === 'stalemate';
  }

  /** Story, a run with rematches: this stalemate is played again (the cap not reached yet). */
  const storyRematch = storyMatch?.stalemateRematch && isStalemate(gameState) && storyMatch.stalemateRematch.played < storyMatch.stalemateRematch.cap
    ? storyMatch.stalemateRematch.played + 1
    : null;

  /** The result card's button in a Story match: back to the run. */
  function returnToStory(runtime: GameRuntime) {
    if (!storyMatch) return;
    if (gameState.status === 'active' && gameState.moveHistory.length > 0 && !window.confirm('Leave this match? It counts as a loss in your run.')) return;
    settleStoryMatch(runtime);
    setScreen('story');
  }

  function handleNewGame() {
    playClick();
    if (askLeave('new')) return;
    startNewGame();
  }

  function startNewGame() {
    commitAbandonmentIfNeeded();
    forgetCurrentSave();
    // A modifier match starts over at the draft against the same bot, so the
    // next game has modifiers too. Standard chess just resets the board.
    if (vsBot && selectedBot && (botSelectMode === 'run' || botSelectMode === 'practice')) {
      // Random tosses again for the new game, as in Standard chess.
      setBotGameColor(coachMatch.current ? 'white' : resolveBotColor(settings.botColor));
      openDraft();
      return;
    }
    const id = newSaveId();
    // New Game is on the match screen, so the game code has loaded.
    matchRelics.current = [];
    const color: Color = vsBot && !coachMatch.current ? resolveBotColor(settings.botColor) : 'white';
    if (vsBot) setBotGameColor(color);
    const state = gameRuntime().startMatchState(id, Date.now() | 0, [], [], [], color, [], vsBot && botSelectMode === 'practice' ? undefined : 'on');
    if (vsBot) reportUsage('bot_start', id);
    setSaveId(id);
    setActivePlayerModifierIds([]);
    setPendingBotModifierIds([]);
    setCurrentMatchStartedAt(new Date().toISOString());
    setClockControl(settings.gameClock);
    setChatEntries([]);
    setDialogueQueue([]);
    setPendingDialogue(null);
    lastReactedMoveId.current = null;
    setGameState(state);
  }

  function handleSendChat(text: string) {
    const trimmed = text.trim();
    if (!trimmed) return;

    // A typed line already had its moment in the composer. Sending it through
    // the character stage would obscure the clock and pause Speedrun.
    const id = 'chat-player-' + Date.now();
    setChatEntries(prev => [
      ...prev,
      {
        id,
        order: gameRuntime().getDerivedFeedOrder(gameState, [
          ...prev,
          ...(pendingDialogue ? [pendingDialogue] : []),
          ...dialogueQueue,
        ]) + 1,
        ply: Math.max(0, gameState.moveHistory.length),
        author: playerName,
        text: trimmed,
        source: 'player',
        shownInDialogue: true,
        avatarLabel: playerName.slice(0, 1).toUpperCase(),
        portraitSrc: storyPlayerPortrait ?? myPigeonSrc,
        portraitSlotLabel: `${playerName} Portrait`,
        dialogueTheme: 'player',
        dialogueExpression: 'neutral',
      },
    ]);
  }

  function handleBackToMenu() {
    playClick();
    if (screen === 'game' && askLeave('menu')) return;
    leaveToMenu();
  }

  function leaveToMenu() {
    if (screen === 'game' && !matchIsSaved()) {
      commitAbandonmentIfNeeded();
      forgetCurrentSave();
    }
    if (screen === 'game') settleStoryMatch(rt);
    setScreen('menu');
  }

  /** The bot match on the board is saved, so leaving it keeps it in Ongoing games. */
  function matchIsSaved(): boolean {
    if (!vsBot || !saveId || gameState.id !== saveId || gameState.status !== 'active') return false;
    return readSavedGames().some(saved => saved.id === saveId);
  }

  /** The Story match on the board is saved with its run, so a reload picks it up. */
  function storyMatchIsSaved(): boolean {
    return !!storyMatch && !!rt && gameState.id === saveId && rt.savedStoryMatchId() === saveId;
  }

  /** Gives up a saved game from the Ongoing list. A started match counts as a loss, as leaving one always has. */
  function abandonSavedGame(save: SavedBotGame) {
    recordAbandonLoss(save);
    if (saveId === save.id) setSaveId(null);
    setOngoingGames(removeSavedGame(save.id));
  }

  /** Started matches pushed out by the save limit count as abandoned, as leaving one used to. */
  function recordEvicted(evicted: SavedBotGame[]) {
    evicted.forEach(recordAbandonLoss);
  }

  function recordAbandonLoss(save: SavedBotGame) {
    if (save.match && abandonCountsAsLoss(save, Boolean(profile), recordedCompletionIds.current)) {
      const nextProfile = recordProfileMatchCompletion(profile, {
        matchId: save.id,
        playedAt: save.startedAt,
        mode: save.matchMode,
        opponentName: getBotSpeaker(save.bot)?.name ?? 'Opponent',
        opponentType: 'bot',
        result: 'loss',
        outcome: 'abandoned',
        moveCount: movesPlayed(save),
        draftedModifierIds: save.match.playerModifierIds,
      });
      recordedCompletionIds.current.add(save.id);
      noteLevel(save.id, profile, nextProfile);
      setProfile(nextProfile);
    }
  }

  function openOngoing() {
    playClick();
    setOngoingNotice(null);
    setOngoingGames(readSavedGames());
    setScreen('ongoing');
  }

  /** Attached to feedback so a report can be reproduced. */
  function feedbackContext(): Record<string, unknown> {
    const inMatch = prevScreen === 'game';
    return {
      screen: prevScreen,
      account: account.account?.username ?? null,
      ...(inMatch
        ? {
            mode: currentMatchMode,
            bot: vsBot ? selectedBot : null,
            modifiers: activePlayerModifierIds,
            moves: gameState.moveHistory.length,
            status: gameState.status,
            turn: gameState.turn,
          }
        : {}),
      viewport: `${window.innerWidth}x${window.innerHeight}`,
      userAgent: navigator.userAgent,
      url: window.location.href,
      sentAt: new Date().toISOString(),
    };
  }

  function handleSettingsSave(nextSettings: AppSettings) {
    setSettings(nextSettings);
  }

  const handleUnlock = () => unlockBgm();
  const selectedBotProfile = getBotSpeaker(selectedBot);
  const opponentName = storyMatch?.npcName ?? selectedBotProfile?.name ?? 'Opponent';
  /** Story matches put Viktor and the character on the banners (#298). */
  // The Diplomat bows before each move and loses the silver mask after the Final Offer (motion only).
  const diplomatPortrait = useDiplomatPortrait(gameState, botSide, storyMatch?.boss && rt ? rt.getDiplomatView(gameState) : null);
  const recentMove = gameState.moveHistory[gameState.moveHistory.length - 1];
  const climate = arenaClimate(gameState.activeModifiers, gameState.eventHistory[latestCardEvent(gameState).index]?.modifierId);
  const plainBoard = !storyMatch && gameState.activeModifiers.length === 0;
  const opponentPortrait = diplomatPortrait?.src ?? (storyMatch ? avatarFor(storyMatch.npcId) : null) ?? selectedBotProfile?.sprite ?? null;
  const storyPlayerPortrait = storyMatch ? avatarFor('viktor') : null;
  const opponentTagline = selectedBotProfile?.tagline ?? 'Awaiting challenger';
  const moveCountLabel =
    gameState.moveHistory.length > 0 ? `Move ${gameState.flags.fullMoveNumber}` : 'Opening position';
  const botProfile = buildBotProfile(selectedBot);
  const playerProfile = profile;
  // In Story Viktor plays, whatever the profile is called (#339).
  const playerName = storyMatch ? 'Viktor' : playerProfile?.displayName ?? 'Player';
  const playerTitle = playerProfile ? getSelectedTitle(playerProfile).name : 'Street Pigeon';
  // Viktor's rank reads the saved items: once per Story match, not every render.
  const storyRank = useMemo(() => (storyMatch ? viktorRank(playerProfile) : 'Grandmaster'), [storyMatch, playerProfile]);
  const playerLevel = playerProfile ? getProfileLevel(playerProfile) : 1;
  const opponentLevel = botProfile ? getProfileLevel(botProfile) : 1;
  const opponentTitle = botProfile ? getSelectedTitle(botProfile).name : 'Street Pigeon';

  // The chess clock stops only when the game is out of sight: a dialog, another
  // screen or the tour. Bot chat and the promotion picker are part of play.
  const clockPaused =
    leaveAsk !== null || profileViewer !== null || surveyFor !== null || tutorialStep !== null || !matchLive;
  // The flag only counts on the position the clock last saw, never after a move that beat it.
  const localClock = useLocalClock(gameState, clockControl, clockPaused, (color, seen) => act({ t: 'flag', color }, seen), clockRestore);
  clockSeen.current = localClock;
  // Keep the saved clock current after each move's increment and each pause, when the tab
  // is hidden or closes, and when the board is left, so a reload neither drops the clock
  // nor gives time back (#312). Off the board the clock is paused, so the saved time is exact.
  const clockSaveFor = vsBot && saveId === gameState.id && gameState.status === 'active' ? saveId : null;
  useEffect(() => {
    if (!clockSaveFor) return;
    const persist = () => {
      // Skip a clock still left over from the match before this one.
      if (clockSeen.current.id !== clockSaveFor) return;
      const clock = clockSnapshot(clockSeen.current, Date.now());
      if (clock) saveClock(clockSaveFor, clock);
    };
    const onHidden = () => {
      if (document.visibilityState === 'hidden') persist();
    };
    persist();
    window.addEventListener('pagehide', persist);
    document.addEventListener('visibilitychange', onHidden);
    const offUpdate = onBeforeUpdateReload(persist);
    return () => {
      offUpdate();
      persist();
      window.removeEventListener('pagehide', persist);
      document.removeEventListener('visibilitychange', onHidden);
    };
  }, [clockSaveFor, localClock.at]);
  const clockNow = useClockNow(localClock.view?.running != null && gameState.status === 'active');
  // Match music: the bed track, tension on check or low time, and the result stingers.
  const musicSide = vsBot ? playerSide : null;
  const bossPhase = storyMatch?.boss && rt ? rt.getProdigyView(gameState)?.phase ?? rt.getArchivistView(gameState)?.chapter ?? rt.getGroundskeeperView(gameState)?.season ?? rt.getDiplomatView(gameState)?.session ?? 1 : null;
  const sideToWatch = musicSide ?? gameState.turn;
  const musicClockLeft = localClock.view ? liveRemaining(localClock.view, sideToWatch, localClock.at, clockNow) : null;
  useMatchMusic({
    on: baseScreenNow === 'game',
    track: battleTrack({ control: clockControl, modifiers: gameState.activeModifiers.length > 0, story: storyMatch ? { boss: !!storyMatch.boss, phase: bossPhase } : null }),
    // Only a live match has a board to check; outside one the state is an empty placeholder.
    tense: isTense(baseScreenNow === 'game' && !!rt && rt.chessEngine.isInCheck(gameState, sideToWatch), localClock.view?.control === 'untimed' ? null : musicClockLeft),
    winner: baseScreenNow === 'game' && rt ? rt.getWinner(gameState) : null,
    me: musicSide,
    gameId: rt ? gameState.id : null,
    clockLeft: localClock.view?.control === 'untimed' ? null : musicClockLeft,
  });
  /** MOD-B009: the timer bar shows all match when a side this screen plays has Speedrun. */
  const speedrunShown = speedrunOn;

  // In a match a tap only closes the popup, so it can never pull the player out of the game.
  const inMatch = isMatchScreen(screen === 'settings' ? prevScreen : screen);
  // "Update ready" (a newer build is live). The pop-up shows on the main menu only, never
  // during a match. A code file that fails to load reloads the tab by itself only outside
  // match screens; in a match it waits for the menu.
  const updateIsReady = useUpdateCheck(BASE);
  const holdNow = () =>
    reloadHold({
      screen: baseScreenNow,
      matchActive: gameState !== NO_MATCH && gameState.status === 'active',
      matchSaved: matchIsSaved() || storyMatchIsSaved(),
      story: storyMatch !== null,
    });
  // Read fresh by the gate and the reload, so a missing code file is judged on the real save.
  const holdNowRef = useRef(holdNow);
  holdNowRef.current = holdNow;
  const inMatchRef = useRef(inMatch);
  inMatchRef.current = inMatch;
  const updateHold = updateIsReady ? holdNow() : null;
  useEffect(() => {
    setReloadGate(() => !inMatchRef.current && holdNowRef.current() === null);
    // This tab's save id, so the reload reopens the same game.
    const offTab = onBeforeUpdateReload(() => {
      if (!reloadResume.current) writeTabSave(saveIdRef.current);
    });
    return () => {
      setReloadGate(() => true);
      offTab();
    };
  }, []);
  const reloadForUpdate = useCallback(() => {
    if (holdNowRef.current() !== null) return;
    saveAndReload();
  }, []);

  // Puzzle screens keep Back and Restart in the header, so popups go to the bottom (#970).
  const toastsAtBottom = baseScreenNow === 'puzzles';
  const resultHeld = useResultMomentHeld();
  // Entering a Roost encounter suspends an existing notice too. Leaving a
  // tap target over the board could take a player out of a running fight.
  const quietTable = resultHeld && baseScreenNow === 'story';
  const achievementNow = usePopupWhenFree(quietTable ? null : achievements.announce[0], resultHeld);
  const unlockNow = usePopupWhenFree(quietTable ? null : unlockNotices.toast, resultHeld);
  const achievementToast = (
    <AchievementToast
      bottom={toastsAtBottom}
      key={toastKey('achievement', achievements.announce[0])}
      // Waits while a bot line is on screen, so it never sits over the dialogue's buttons.
      // Also waits for the end-of-match splash and the result card's entrance (resultHold.ts).
      id={pendingDialogue ? null : achievementNow}
      onDone={achievements.dismiss}
      onOpen={() => {
        achievements.dismiss();
        if (!inMatch) openAchievements(screen === 'settings' ? prevScreen : screen);
      }}
    />
  );
  const unlockToast = (
    <UnlockToast
      bottom={toastsAtBottom}
      // A fresh popup per unlock, so the next one never starts half faded.
      key={toastKey('unlock', unlockNotices.toast?.key)}
      notice={unlockNow}
      onDone={unlockNotices.dismiss}
      onOpen={() => {
        const notice = unlockNotices.toast;
        unlockNotices.dismiss();
        if (!notice || inMatch) return;
        if (notice.place === 'profile') goToProfile();
        else if (notice.place === 'skins') goToSkins();
        else if (notice.place === 'scrapbook') goToScrapbook();
        else if (notice.place === 'story') {
          setLastStoryMatch(null);
          setScreen('story');
        } else setScreen('coach');
      }}
    />
  );
  const graduated = graduationResult && graduationResult.gameId === gameState.id && !storyMatch
    ? graduationResult.track : undefined;
  const achievementTracker = (
    <AchievementTracker progress={achievements.progress} pins={achievementPins} compact />
  );

  const settingsLayer =
    screen === 'settings' ? (
      <Suspense fallback={<OpeningSettings close={closeSettings} />}>
        <SettingsScreen
          settings={settings}
          onSave={handleSettingsSave}
          onBack={closeSettings}
          account={account}
          feedbackContext={feedbackContext}
          accountStart={accountStart}
          liveGame={prevScreen === 'online' || prevScreen === 'team' || (prevScreen === 'game' && matchTimed && gameState.status === 'active')}
          onRoadmap={isMatchScreen(prevScreen) ? undefined : openRoadmap}
          onSkins={
            isMatchScreen(prevScreen) || prevScreen === 'skins'
              ? undefined
              : () => {
                  setSkinsFrom(prevScreen === 'menu' ? null : prevScreen);
                  setScreen('skins');
                }
          }
        />
      </Suspense>
    ) : tutorialStep !== null ? (
      <TutorialCoach step={tutorialStep} onAction={handleTutorialAction} onSkip={skipTutorial} />
    ) : null;
  // Placement runs on demand after the account save arrives.
  // It never blocks a replay, invite or online link; those open as normal and it waits for the menu.
  const saveSettled = account.ready && progression.loaded;
  const coachPrompt =
    screen === 'menu' && saveSettled && !placementLater && needsPlacement(progression.save) ? (
      <CoachPrompt
        label="The coach asks"
        lines={['Do you know how the pieces move?']}
        onDismiss={() => setPlacementLater(true)}
        choices={[
          { label: 'Yes, I play chess', primary: true, onPick: () => { coach.place('yes'); setScreen('coach'); } },
          { label: 'A little', onPick: () => { coach.place('little'); setScreen('coach'); } },
          // A new player goes straight into the first lesson (first-time audit), not the lesson list.
          { label: 'No', onPick: () => { coach.place('no'); setCoachStart(placementLesson('no')); setScreen('coach'); } },
          { label: 'Skip, let me play', onPick: () => coach.place('skip') },
        ]}
      />
    ) : nudge && screen !== 'settings' ? (
      <CoachPrompt
        label="The coach offers a lesson"
        lines={[NUDGES[nudge].line]}
        onDismiss={() => setNudge(null)}
        choices={[
          { label: 'Show me', primary: true, onPick: () => {
            setCoachStart(NUDGES[nudge].lesson);
            setNudgeReturn(saveId && (screen === 'draft' || screen === 'game') ? { saveId, screen } : null);
            setNudge(null);
            setScreen('coach');
          } },
          { label: 'No thanks', onPick: () => setNudge(null) },
        ]}
      />
    ) : handoffDue && screen === 'menu' ? (
      <CoachPrompt
        label="The coach"
        lines={['Lesson complete. Pip needs a wing in Rule the Roost.', 'Pick three cards from five. Each table has its own goal.', 'Watch the red squares. You can try the practice table for free.']}
        onDismiss={acceptGraduation}
        choices={[
          { label: 'Try Rule the Roost', primary: true, onPick: visitCampaign },
          { label: 'Later', onPick: acceptGraduation },
        ]}
      />
    ) : null;

  const settingsOverlay = (
    <>
      {/* The menus have their own Settings sign; a screen with its own button takes the corner. */}
      <SettingsCorner hidden={screen === 'settings' || baseScreenNow === 'menu'} />
      {settingsLayer}
      {coachPrompt}
      {achievementToast}
      {unlockToast}
      <UpdateToast ready={updateIsReady && updatePromptAllowed(baseScreenNow)} hold={updateHold} onReload={reloadForUpdate} />
      <Notices
        challenges={social.challenges}
        showChallenge={!isMatchScreen(baseScreenNow) && !QUIET_SCREENS.has(baseScreenNow)}
        onAccept={(from, roomId) => {
          social.accept(from);
          setPendingRoomId(roomId);
          setOnlineBackTo('menu');
          setScreen('online');
        }}
        onDecline={(from, roomId) => social.decline(from, roomId)}
        signedIn={Boolean(account.account)}
        showMoving={!isMatchScreen(baseScreenNow) && !QUIET_SCREENS.has(baseScreenNow)}
        onCreateAccount={goToLinkAccount}
        // Not while Settings is open over them: then the notices sit under Settings as anywhere else.
        raised={screen === 'profile' || screen === 'roost'}
      />
      <ConductNotice accountId={account.account ? (account.account.id ?? account.account.username) : null} />
    </>
  );

  const viewedProfileOverlay = profileViewer ? (
    <Suspense fallback={null}><ProfileSetup
      parkSkin={false}
      profile={profileViewer.profile}
      editable={profileViewer.editable}
      notMine={profileViewer.notMine}
      pigeon={profileViewer.notMine ? null : myPigeon}
      portraitSrc={profileViewer.portraitSrc}
      heading={profileViewer.heading}
      subtitle={profileViewer.subtitle}
      onBack={() => setProfileViewer(null)}
    /></Suspense>
  ) : null;

  const baseScreen = screen === 'settings' ? prevScreen : screen;

  if (baseScreen === 'menu') {
    const showPark = !settings.listMenu;
    return (
      <div onClick={handleUnlock}>
        {showPark ? (
          <Suspense fallback={<ParkFallback onList={() => setListMenu(true)} />}>
            <ParkMenu
              covered={screen === 'settings' || !!profileViewer}
              sound={settings.bgmEnabled || settings.sfxEnabled}
              toggleSound={() => {
                const enabled = !(settings.bgmEnabled || settings.sfxEnabled);
                const { bgmEnabled, sfxEnabled } = settings;
                if (!enabled) soundBeforeMute.current = { bgmEnabled, sfxEnabled };
                const mix = enabled ? soundBeforeMute.current : { bgmEnabled: false, sfxEnabled: false };
                const next = { ...settings, ...mix };
                saveSettings(next);
                setSettings(next);
                if (enabled) playClick();
              }}
              flock={flockSweep}
              onPlay={handleMenuPlay}
              onStory={() => {
                setLastStoryMatch(null);
                setScreen('story');
              }}
              onPuzzles={() => setScreen('puzzles')}
              onOnline={() => {
                setOnlineBackTo('menu');
                setScreen('online');
              }}
              onFriends={() => setScreen('friends')}
              onAchievements={() => openAchievements('menu')}
              onReplays={openReplays}
              onSettings={goToSettings}
              onCollection={goToCollection}
              onScrapbook={goToScrapbook}
              onSkins={goToSkins}
              onOngoing={openOngoing}
              ongoingCount={ongoingGames.length}
              onList={() => setListMenu(true)}
              onProfile={goToProfile}
              onStats={goToRoost}
              onTutorial={() => needsPlacement(progression.save) && saveSettled ? setPlacementLater(false) : setScreen('coach')}
              onRoadmap={openRoadmap}
              coachDot={coachHasNew}
              newHere={newHereVisible(saveSettled, !placementLater && needsPlacement(progression.save), progression.save, hasFinishedAMatch(profile))}
              onNewHere={() => {
                // How to play: "No" and "A little" start at B1; everyone else lands on School.
                if (suggestedTrack(progression.save.coach) === 'basics') setCoachStart('B1');
                setScreen('coach');
              }}
              newDots={unlockNotices.dots}
              onLinkAccount={account.session !== 'signedOut' ? undefined : goToLinkAccount}
              onAdmin={account.isAdmin || account.isModerator ? () => setScreen('admin') : undefined}
              profileName={profile.displayName || 'Player'}
              pigeon={myPigeon}
              friendsBadge={social.unread + social.list.incoming.length}
              // A brand-new player sees the ribbon only after a first finished match: before that,
              // a card and "+25% Mastery" mean nothing yet.
              weeklyCard={hasFinishedAMatch(profile) ? weeklyCard : null}
              onWeeklyCard={id => {
                setCoachStart(id);
                setScreen('coach');
              }}
            />
          </Suspense>
        ) : (
        <MainMenu
          onPlay={handleMenuPlay}
          onSettings={goToSettings}
          onProfile={goToProfile}
          onRoost={goToRoost}
          onAchievements={() => openAchievements('menu')}
          onCollection={goToCollection}
          onScrapbook={goToScrapbook}
          onSkins={goToSkins}
          onPuzzles={() => setScreen('puzzles')}
          onStory={() => {
            playClick();
            setLastStoryMatch(null);
            setScreen('story');
          }}
          onOnline={() => {
            playClick();
            setOnlineBackTo('menu');
            setScreen('online');
          }}
          onFriends={() => setScreen('friends')}
          onAdmin={account.isAdmin || account.isModerator ? () => setScreen('admin') : undefined}
          onLinkAccount={goToLinkAccount}
          onTutorial={() => needsPlacement(progression.save) && saveSettled ? setPlacementLater(false) : setScreen('coach')}
          onRoadmap={openRoadmap}
          onOngoing={openOngoing}
          ongoingCount={ongoingGames.length}
          onReplays={openReplays}
          friendsBadge={social.unread + social.list.incoming.length}
          profile={profile}
          pigeon={myPigeon}
          linked={account.session !== 'signedOut'}
          onPark={() => setListMenu(false)}
          // The same dots as the Park menu: new unlocks, and the Coach's new-lesson dot.
          newDots={coachHasNew ? new Set([...unlockNotices.dots, 'coach' as const]) : unlockNotices.dots}
        />
        )}
        {settingsOverlay}
      </div>
    );
  }

  if (baseScreen === 'replays') {
    return (
      <div onClick={handleUnlock}>
        <ReplaysList
          records={replays}
          onOpen={openReplay}
          onRemove={id => setReplays(removeReplay(id))}
          onBack={() => setScreen('menu')}
          onPlay={() => handleMenuPlay('run')}
        />
        {settingsOverlay}
      </div>
    );
  }

  if (baseScreen === 'replay' && !replayOpen && sharedStatus) {
    return (
      <div onClick={handleUnlock}>
        {sharedStatus === REPLAY_LOADING ? (
          <LoadingScreen title="Replay" line="Finding that replay…" server />
        ) : (
          <SharedReplayStatus
            message={sharedStatus}
            onBack={() => setScreen('menu')}
            onRetry={() => {
              setSharedStatus(REPLAY_LOADING);
              setReplayTry(n => n + 1);
            }}
          />
        )}
        {settingsOverlay}
      </div>
    );
  }

  // The draft, the match and the Ongoing list (it reads the modifier rules) wait for the game code.
  if (!rt && NEEDS_GAME_RUNTIME.has(baseScreen)) {
    // Never an empty page while the game code loads (#1127): the menu screens show their
    // panel frame; the draft, the board and a replay show the branded wait at once.
    return (
      <div onClick={handleUnlock}>
        {baseScreen === 'draft' || baseScreen === 'game' || baseScreen === 'replay' ? <LoadingScreen line="Setting up the board…" delay={0} /> : <ScreenSkeleton />}
        {settingsOverlay}
      </div>
    );
  }

  if (baseScreen === 'ongoing' && rt) {
    const ongoingRuntime = rt;
    return (
      <div onClick={handleUnlock}>
        <OngoingGames
          games={ongoingGames}
          notice={ongoingNotice}
          online={
            !account.account
              ? []
              : onlineList.status === 'ready'
                ? onlineList.games.map(game => describeOnline(game))
                : onlineList.status === 'offline'
                  ? onlineList.seats.map(describeSeat)
                  : []
          }
          onlineNote={
            !account.account
              ? null
              : onlineList.status === 'offline' && onlineList.seats.length > 0
                ? "Can't reach the server right now, so online games show without details."
                : null
          }
          onlineLoading={account.session === 'checking' || (Boolean(account.account) && onlineList.status === 'loading')}
          onlineError={
            // The session or the server could not be reached: say so, never "No games in progress" (#1017).
            account.session === 'unknown'
              ? { message: "Can't reach the game server to check your online games.", onRetry: account.retrySession }
              : account.account && onlineList.status === 'offline' && onlineList.seats.length === 0
                ? { message: "Can't reach the game server to check your online games.", onRetry: () => setOnlineListTry(n => n + 1) }
                : null
          }
          onResumeOnline={roomId => {
            setPendingRoomId(roomId);
            setOnlineBackTo('ongoing');
            setScreen('online');
          }}
          onResume={save => {
            setOngoingNotice(null);
            if (!resumeSavedGame(save, ongoingRuntime)) {
              setOngoingGames(readSavedGames());
              setOngoingNotice(`The game against ${getBotSpeaker(save.bot)?.name ?? 'the bot'} was saved by an older version and could not be loaded, so it was removed.`);
            }
          }}
          onAbandon={abandonSavedGame}
          onBack={() => setScreen('menu')}
          onPlay={() => handleMenuPlay('run')}
        />
        {settingsOverlay}
      </div>
    );
  }

  if (baseScreen === 'profile') {
    return (
      <div onClick={handleUnlock}>
        <Suspense fallback={<ScreenSkeleton layout="profile" />}>
          <ProfileSetup
            newHere={unlockNotices.newHere('profile')}
            profile={profile}
            browserBack={profileBack}
            editable
            guest={account.session === 'signedOut'}
            onLinkAccount={goToLinkAccount}
            onDiscordSignUp={account.features.discord ? account.signInWithDiscord : undefined}
            discord={
              // Signed in only: Link uses the session, so it links this account and never makes a new one.
              account.features.discord && account.account && account.links
                ? account.links.discord
                  ? { linked: true, username: account.links.discord.username }
                  : { linked: false, onLink: account.linkDiscord }
                : undefined
            }
            achievements={achievements.progress}
            onOpenAchievements={() => openAchievements('profile')}
            pigeon={myPigeon}
            onEditPigeon={saved => {
              if (saved) setProfile(saved);
              setSkinsFrom('profile');
              setProfileStartTab('edit');
              setScreen('skins');
            }}
            // Back from dressing the pigeon: open on the Edit profile tab it was dressed from (#1094).
            initialTab={profileStartTab ?? undefined}
            // Save keeps the player on Profile; the screen says it saved (round 17 retest).
            onSave={nextProfile => setProfile(nextProfile)}
            onBack={() => setScreen('menu')}
          />
        </Suspense>
        {settingsOverlay}
      </div>
    );
  }

  if (baseScreen === 'roost') {
    return (
      <div onClick={handleUnlock}>
        <Suspense fallback={<ScreenSkeleton layout="profile" />}>
          <ProfileSetup
            profile={profile}
            editable={false}
            heading="The Roost"
            levelPulse
            // Only a player the server says is signed out is asked to sign in (#1017).
            subtitle={account.session !== 'signedOut' ? 'Your stats, records, titles, achievements and match history.' : 'Your records, titles, achievements and match history on this device. Sign in for full stats.'}
            serverStats={{ signedIn: Boolean(account.account), session: account.session, onRetrySession: account.retrySession }}
            achievements={achievements.progress}
            onOpenAchievements={() => openAchievements('roost')}
            pigeon={myPigeon}
            onBack={() => setScreen('menu')}
          />
        </Suspense>
        {settingsOverlay}
      </div>
    );
  }

  if (portable && (baseScreen === 'friends' || baseScreen === 'team')) {
    return (
      <div onClick={handleUnlock}>
        <main className="park-screen portable-lobby">
          <section className="park-panel">
            <ParkTopBar venue={baseScreen} onBack={() => setScreen('menu')} />
            <h1 className="park-title">{baseScreen === 'team' ? 'Two against one' : 'Friends'}</h1>
            <p>Your campaign saves here. Visit the main Pigeon Chess site to meet friends and join live games.</p>
            <Plank primary onClick={() => handleMenuPlay('run')}>Play a local match</Plank>
            <Plank onClick={() => setScreen('story')}>Rule the Roost</Plank>
          </section>
        </main>
        {settingsOverlay}
      </div>
    );
  }

  if (baseScreen === 'friends') {
    return (
      <div onClick={handleUnlock}>
        <Friends
          account={account.account?.username ?? null}
          session={account.session}
          onRetrySession={account.retrySession}
          social={social}
          onBack={() => setScreen('menu')}
          onSignIn={goToSettings}
          onPlay={roomId => {
            setPendingRoomId(roomId);
            setOnlineBackTo('menu');
            setScreen('online');
          }}
        />
        {settingsOverlay}
      </div>
    );
  }

  if (baseScreen === 'online' && !account.account) {
    return (
      <div onClick={handleUnlock}>
        <LinkAccountGate
          session={account.session}
          onRetrySession={account.retrySession}
          playerName={playerName}
          onLink={goToLinkAccount}
          onSignIn={goToSettings}
          onBack={() => setScreen('menu')}
        />
        {settingsOverlay}
      </div>
    );
  }

  if (baseScreen === 'online') {
    return (
      <div onClick={handleUnlock}>
        {/* A slow phone connection must never show an empty page while the online screen loads (#366). */}
        <Suspense fallback={<LoadingScreen title="Online" line="Setting up the table…" />}>
        <OnlineMatch
          onCardPick={openCardPick}
          playerName={playerName}
          playerAvatar={myPigeonSrc}
          pigeon={myPigeon}
          account={account.account?.username ?? null}
          joinRoomId={pendingRoomId}
          onJoined={clearPendingRoom}
          onRating={applyServerElo}
          onGameEnd={game => {
            achievements.refresh();
            progression.refresh();
            setProfile(current => {
              const next = recordProfileOnlineMatch(current, game);
              noteLevel(game.matchId, current, next);
              return next;
            });
          }}
          onWatchReplay={openReplay}
          onTeam={() => setScreen('team')}
          onTeamJoin={code => {
            // 2v1's Back goes to the Online screen, whose Back goes to the menu.
            setOnlineBackTo('menu');
            setPendingTeamRoom(code);
            setScreen('team');
          }}
          tracker={achievementTracker}
          onStopSurveys={() => {
            const next = { ...settings, postGameSurveys: false };
            saveSettings(next);
            setSettings(next);
          }}
          settings={settings}
          askTurnAlerts={Boolean(account.account) && alertKey !== null && !settings.turnAlerts && !settings.turnAlertsAsked && alertSupport() === 'ok'}
          onTurnAlertsAnswer={yes => {
            patchSettings({ turnAlertsAsked: true });
            if (yes && alertKey) void enableTurnAlerts(alertKey).then(result => { if (result.ok) patchSettings({ turnAlerts: true }); });
          }}
          onBack={() => {
            setScreen(onlineBackTo);
            setOnlineBackTo('menu');
          }}
          onSettings={goToSettings}
        />
        </Suspense>
        {settingsOverlay}
      </div>
    );
  }

  if (baseScreen === 'team') {
    return (
      <div onClick={handleUnlock}>
        <Suspense fallback={<ScreenSkeleton />}>
          <TeamMatch
            onCardPick={openCardPick}
            settings={settings}
            joinRoomId={pendingTeamRoom}
            devOutcome={OPENED_DEV_2V1}
            onJoined={clearPendingTeamRoom}
            onBack={() => setScreen('online')}
            onSettings={goToSettings}
            account={account.account?.username ?? null}
            playerName={playerName}
            playerAvatar={myPigeonSrc}
            invite={account.account ? { friends: social.list.friends, send: social.teamInvite } : null}
          />
        </Suspense>
        {settingsOverlay}
      </div>
    );
  }

  if (baseScreen === 'scrapbook') {
    return (
      <div onClick={handleUnlock}>
        <Suspense fallback={<ScreenSkeleton layout="page" />}>
          <Scrapbook
            newHere={unlockNotices.newHere('scrapbook')}
            save={progression.save}
            owned={progression.owned}
            session={account.session}
            onChange={progression.update}
            onBack={() => setScreen(scrapbookFromSkins ? 'skins' : 'menu')}
            page={scrapbookPage}
            onPage={setScrapbookPage}
            focusCard={scrapbookFocus}
            onSkins={() => {
              // From Skins, this is just the way back; otherwise Skins' Back returns here.
              if (!scrapbookFromSkins) setSkinsFrom('scrapbook');
              setScreen('skins');
            }}
          />
        </Suspense>
        {settingsOverlay}
      </div>
    );
  }

  if (baseScreen === 'skins') {
    return (
      <div onClick={handleUnlock}>
        <Suspense fallback={<ScreenSkeleton layout="page" />}>
          <SkinsScreen
            newHere={unlockNotices.newHere('skins')}
            save={progression.save}
            owned={progression.owned}
            session={account.session}
            onChange={progression.update}
            focusPigeon={skinsFrom === 'profile'}
            onScrapbook={() => {
              setScrapbookFromSkins(true);
              setScreen('scrapbook');
            }}
            onBack={() => setScreen(skinsFrom ?? 'menu')}
          />
        </Suspense>
        {settingsOverlay}
      </div>
    );
  }

  if (baseScreen === 'achievements') {
    return (
      <div onClick={handleUnlock}>
        <AchievementsScreen
          owner={account.account?.id ?? account.account?.username ?? 'guest'}
          progress={achievements.progress}
          session={account.session}
          pins={achievementPins}
          onTogglePin={toggleAchievementPin}
          onBack={() => setScreen(achievementsBackTo)}
        />
        {settingsOverlay}
      </div>
    );
  }

  if (baseScreen === 'admin') {
    return (
      <div onClick={handleUnlock}>
        <Suspense fallback={null}><AdminScreen onBack={() => setScreen('menu')} /></Suspense>
        {settingsOverlay}
      </div>
    );
  }

  if (baseScreen === 'collection') {
    return (
      <div onClick={handleUnlock}>
        <Suspense fallback={<ScreenSkeleton layout="vault" />}><CollectionVault onBack={() => setScreen('menu')} /></Suspense>
        {settingsOverlay}
      </div>
    );
  }

  if (baseScreen === 'roadmap') {
    return (
      <div onClick={handleUnlock}>
        <Suspense fallback={<ScreenSkeleton layout="roadmap" />}>
          <RoadmapScreen onBack={() => setScreen('menu')} />
        </Suspense>
        {settingsOverlay}
      </div>
    );
  }

  if (baseScreen === 'coach') {
    return (
      <div onClick={handleUnlock}>
        <Suspense fallback={<ScreenSkeleton layout="coach" />}>
          <CoachScreen
            save={progression.save.coach}
            actions={coach}
            settings={settings}
            onBack={() => {
              setCoachStart(null);
              setScreen('menu');
            }}
            onGraduate={startGraduation}
            key={devLesson?.id ?? coachStart ?? "list"}
            startLesson={coachStart}
            startWith={devLesson}
            returnTo={nudgeReturn ? { ...nudgeReturnLabels(nudgeReturn.screen), onPick: returnFromNudge } : null}
            isOpen={lesson => lessonIsOpen(lesson, progression.save)}
            laterWaiting={laterLessonWaiting(progression.save)}
          />
        </Suspense>
        {settingsOverlay}
      </div>
    );
  }

  if (baseScreen === 'puzzles') {
    return (
      <div onClick={handleUnlock}>
        <Suspense fallback={<ScreenSkeleton layout="puzzles" />}><PuzzleScreen settings={settings} onBack={() => setScreen('menu')} /></Suspense>
        {settingsOverlay}
      </div>
    );
  }

  if (baseScreen === 'botselect') {
    const botSelectSubtitle =
      botSelectMode === 'practice'
        ? 'Pick a bot, then set up any modifiers for both sides'
        : botSelectMode === 'quick'
          ? 'Pick a bot - standard chess, no modifiers'
          : 'Pick a bot, then draft modifiers';

    return (
      <div onClick={handleUnlock}>
        <BotSelect
          onSelect={handleBotSelect}
          onBack={() => setScreen('menu')}
          subtitle={botSelectSubtitle}
          mode={botSelectMode ?? 'run'}
          onModeChange={mode => {
            setBotSelectMode(mode);
            setCurrentMatchMode(botMatchMode());
          }}
          clock={settings.gameClock}
          onClockChange={gameClock => {
            const next = { ...settings, gameClock };
            saveSettings(next);
            setSettings(next);
          }}
          color={settings.botColor}
          onColorChange={botColor => {
            const next = { ...settings, botColor };
            saveSettings(next);
            setSettings(next);
          }}
        />
        {settingsOverlay}
      </div>
    );
  }

  // The draft and the match are part of the game code.
  if (!rt) return <div onClick={handleUnlock}>{settingsOverlay}</div>;
  const { Board, DraftScreen, GameStatus, ModifierPanel, ModifierHand, OpponentCards, MoveHistory, SpeedrunTimer, isOnSpeedrunClock, latestFeedLine, BossStrip, NapkinTray, HouseRuleChips } = rt;

  // A Quirk's start choice (Tailor's Choice) covers the draft or the Story screen, which stay
  // mounted under it, so Back returns to them as they were.
  let quirkChoiceOverlay: ReactNode = null;
  if (quirkChoice) {
    const { QuirkChoice, quirkChoiceRows, quirkChoiceText, quirkChoiceOptions } = rt;
    quirkChoiceOverlay = (
      <QuirkChoice
        {...quirkChoiceText(quirkChoice.quirk, quirkChoice.state, quirkChoice.color)}
        rows={quirkChoiceRows(quirkChoice.state, quirkChoiceOptions(quirkChoice.state, quirkChoice.color, quirkChoice.quirk))}
        onChoose={value => {
          playClick();
          quirkChoice.choose(value);
        }}
        overlay
        backLabel={quirkChoice.story ? 'Back to the run' : 'Back to the draft'}
        onBack={() => {
          playClick();
          // Nothing has started: the draft (or the run's match) waits as it was.
          if (quirkChoice.story) releaseStoryMatch();
          setQuirkChoice(null);
        }}
      />
    );
  }

  if (baseScreen === 'story') {
    const { StoryScreen, Rush } = rt;
    // In-progress tower battles still return to their own map.
    if (!classic && !lastStoryMatch && !storyElsewhere && !rt.savedStoryMatchId()) {
      return (
        <div onClick={handleUnlock}>
          <Rush
            settings={settings}
            paused={screen === 'settings'}
            onMenu={() => setScreen('menu')}
            onClassic={() => setClassic(true)}
            onSettings={goToSettings}
          />
          {settingsOverlay}
        </div>
      );
    }
    const storyRuntime = rt;
    return (
      <div onClick={handleUnlock}>
        <StoryScreen
          newHere={unlockNotices.newHere('story')}
          // Try again reads the run afresh: another tab may have moved it on.
          key={storyRetry}
          signedIn={Boolean(account.account?.username) && account.sync === 'synced'}
          lastMatch={lastStoryMatch}
          coachLessons={Object.keys(progression.save.coach.lessons).filter(id => progression.save.coach.lessons[id].state === 'done')}
          coachCameo={progression.save.coach.handoff && !cameoDone}
          onCameoSeen={() => {
            markCameoSeen();
            setCameoDone(true);
          }}
          onBack={() => setScreen('menu')}
          quirkOf={cardId => activeQuirkName(cardId, progression.save)}
          quirkMenu={cardId => quirkMenu(cardId, progression.save)}
          onPickQuirk={(cardId, quirkId) => {
            playClick();
            progression.update(current => pickQuirk(current, cardId, quirkId));
            // Like the Scrapbook: changing the Quirk clears the card's "New pick" mark.
            clearNewPick(cardId);
          }}
          onPlayMatch={spec => {
            playClick();
            playStoryMatch(spec, storyRuntime);
          }}
          openElsewhere={storyElsewhere}
          onRetry={() => {
            playClick();
            setStoryRetry(n => n + 1);
          }}
        />
        {quirkChoiceOverlay}
        {settingsOverlay}
      </div>
    );
  }

  if (baseScreen === 'replay') {
    // The replay is still opening: the branded wait, never an empty page (#1127).
    if (!replayOpen) return <div onClick={handleUnlock}><LoadingScreen title="Replay" line="Opening the replay…" delay={0} />{settingsOverlay}</div>;
    const { ReplayViewer } = rt;
    return (
      <div onClick={handleUnlock}>
        <ReplayViewer record={replayOpen} onBack={closeReplay} showCoordinates={settings.showCoordinates} board3d={settings.board3d} showOpponentSkins={settings.showOpponentSkins} />
        {settingsOverlay}
      </div>
    );
  }

  if (baseScreen === 'draft') {
    return (
      <div onClick={handleUnlock}>
        <DraftScreen
          key={saveId ?? 'draft'}
          onStartMatch={handleStartMatch}
          onBack={() => setScreen('botselect')}
          saved={draftResume ?? undefined}
          onDraftChange={handleDraftChange}
          opponentName={opponentName}
          opponentModifierIds={pendingBotModifierIds}
          practice={botSelectMode === 'practice'}
          account={account.account?.username ?? null}
          playerName={playerName}
          playerAvatar={myPigeonSrc}
          opponentAvatar={opponentPortrait}
          {...(botSelectMode === 'run' && settings.upgradedCards ? { quirks: { player: draftQuirks } } : {})}
        />
        {quirkChoiceOverlay}
        {settingsOverlay}
      </div>
    );
  }

  return (
    <div className={`${styles.app} ${styles.matchIn}`} data-arena={climate} onClick={handleUnlock}>
      <div className={styles.weather} aria-hidden="true">
        {Array.from({ length: 36 }, (_, i) => (
          <i key={i} style={{ left: (i * 37) % 100 + '%', animationDelay: -i * 1.77 + 's', animationDuration: 5 + i % 6 + 's' }} />
        ))}
        {recentMove?.pieceCaptured && !rt.isMoveHidden(gameState,recentMove,playerSide) && <b key={gameState.moveHistory.length}/>}
      </div>
      <MatchTopBar onBack={handleBackToMenu} onSettings={goToSettings}>
        <div className={styles.broadcast} ref={setStreakSlot} />
        <div className={styles.turnBanner} key={gameState.moveHistory.length}>
          <strong>{gameState.status !== 'active' ? 'Match complete'
            : vsBot ? gameState.turn === playerSide ? 'Your move' : 'Opponent’s move'
            : gameState.turn === 'white' ? 'White to move' : 'Black to move'}</strong>
          <span>{recentMove ? latestFeedLine(gameState, 'White', 'Black', vsBot ? playerSide : undefined)
            : vsBot ? playerSide === 'white' ? 'You play White' : 'You play Black'
            : plainBoard ? 'Standard chess' : 'Modifier chess'}</span>
          <button type="button" aria-label="Read the full move log" onClick={() => drawer.select('feed')} />
        </div>
      </MatchTopBar>

      <main className={styles.main}>
        <h1 className={styles.srOnly}>{storyMatch ? `Story match against ${opponentName}` : `Match against ${opponentName}`}</h1>
        <section className={styles.matchHud} data-mobile-tab={drawer.tab} data-drawer={drawer.open ? 'open' : 'closed'}>
          <div className={styles.bannerRow}>
            <div className={styles.selfSlot} data-turn={gameState.turn === playerSide}>
            <PlayerBanner
              role="Player"
              name={playerName}
              metaLine={storyMatch ? `${storyRank} - Story` : `${playerTitle} - Lv ${playerLevel} - Elo ${playerProfile?.elo ?? 1200}`}
              subtitle={storyMatch ? moveCountLabel : playerProfile?.motto || moveCountLabel}
              badge={gameState.turn === playerSide ? 'To move' : 'Waiting'}
              streak={getStreak(gameState, playerSide)}
              portraitLabel={playerName.slice(0, 1).toUpperCase()}
              portraitSrc={storyPlayerPortrait ?? myPigeonSrc}
              portraitPixelArt={!!storyPlayerPortrait}
              clock={localClock.view ? <ChessClock view={localClock.view} color={playerSide} receivedAt={localClock.at} now={clockNow} /> : undefined}
              onClick={storyMatch ? undefined : () => {
                if (!playerProfile) return;
                setProfileViewer({
                  profile: playerProfile,
                  editable: false,
                  heading: `${playerName} Profile`,
                  subtitle: 'Read-only in-match profile view.',
                });
              }}
            />
            </div>
            <div className={styles.opponentSlot} data-turn={gameState.turn === botSide} data-opponent-slot="">
            <PlayerBanner
              role={storyMatch ? 'Story' : vsBot ? 'AI' : 'Opponent'}
              name={opponentName}
              metaLine={storyMatch ? storyMeta(storyMatch) : `${opponentTitle} - Lv ${opponentLevel} - Elo ${botProfile?.elo ?? 1200}`}
              subtitle={storyMatch?.npcWho ?? (botProfile?.motto || opponentTagline)}
              badge={gameState.turn === botSide ? (vsBot && botThinking ? (botThinkingLong ? 'Thinking hard…' : 'Thinking…') : 'To move') : 'Standing by'}
              badgeBusy={gameState.turn === botSide && vsBot && botThinking && botThinkingLong}
              streak={isStreakFogged(gameState) ? null : getStreak(gameState, botSide)}
              portraitLabel={storyMatch ? opponentName.slice(0, 1).toUpperCase() : selectedBotProfile?.icon ?? selectedBotProfile?.name.slice(0, 1).toUpperCase() ?? 'O'}
              portraitSrc={opponentPortrait}
              portraitPixelArt={!!storyMatch}
              portraitMotion={diplomatPortrait?.motion}
              align="right"
              extra={<OpponentCards state={gameState} opponent={botSide} name={opponentName} />}
              clock={localClock.view ? <ChessClock view={localClock.view} color={botSide} receivedAt={localClock.at} now={clockNow} /> : undefined}
              onClick={() => {
                if (!botProfile || storyMatch) return;
                setProfileViewer({
                  profile: botProfile,
                  editable: false,
                  notMine: true,
                  portraitSrc: opponentPortrait,
                  heading: `${opponentName} Dossier`,
                  subtitle: `${opponentName}'s record, titles and style of play.`,
                });
              }}
            />
            </div>
          </div>

          {/* Wren's fight on a phone: above the board, so the chat bubble never covers it (#337). Wider screens keep it in the footer or beside the board. */}
          {storyMatch?.boss && (
            <div className={styles.bossSlot}>
              <BossStrip state={gameState} onBossChoice={choice => act({ t: 'bossChoice', choice }, gameState)} lastLife={storyMatch?.lastLife} />
            </div>
          )}

          <div className={styles.stageRow}>
            <div className={styles.logDock}>
              <MoveHistory
                state={gameState}
                whiteLabel={playerSide === 'black' ? opponentName : storyMatch ? 'Viktor' : playerName}
                blackLabel={playerSide === 'black' ? (storyMatch ? 'Viktor' : playerName) : vsBot ? opponentName : 'Black'}
                chatEntries={feedChatEntries}
                onSendChat={gameState.status === 'active' ? handleSendChat : undefined}
                playerAvatarLabel={playerName.slice(0, 1).toUpperCase()}
                composerAvatarSrc={storyPlayerPortrait ?? myPigeonSrc}
                playerAvatarSrc={storyPlayerPortrait ?? myPigeonSrc}
                opponentAvatarIcon={opponentPortrait ? null : selectedBotProfile?.icon ?? null}
                opponentAvatarSrc={opponentPortrait}
                viewerColor={vsBot ? playerSide : undefined}
              />
            </div>

            <div className={`${styles.boardOnly} ${speedrunShown ? styles.boardOnlyTimed : ''}`}>
              {speedrunShown && (
                <SpeedrunTimer
                  state={gameState}
                  active={isOnSpeedrunClock(gameState) && (!vsBot || gameState.turn === playerSide)}
                  paused={
                    boardPopup || leaveAsk !== null || profileViewer !== null || surveyFor !== null
                    || pendingDialogue !== null || tutorialStep !== null || !matchLive
                    // A Treaty waits for the player's answer: the clock stops until it is given.
                    || rt.pendingBossChoice(gameState)?.by === 'player'
                  }
                  onTimeout={(move, from) => act({ t: 'move', move }, from)}
                />
              )}
              <div className={styles.boardShell}>
                <Board
                  state={gameState}
                  streakSlot={streakSlot}
                  frameLook={frameLookFor(storyMatch?.tower, Boolean(storyMatch?.boss))}
                  onPopupChange={setBoardPopup}
                  onMove={move => (rt.pendingBossChoice(gameState)?.by === 'player' ? (setInfoIsEvent(false), setInfoMessage('Answer the Treaty first: Accept or Refuse.')) : act({ t: 'move', move }))}
                  onShooGerald={() => act({ t: 'shoo' })}
                  onFakeDot={(from, to) => (rt.pendingBossChoice(gameState)?.by === 'player' ? (setInfoIsEvent(false), setInfoMessage('Answer the Treaty first: Accept or Refuse.')) : act({ t: 'recalc', from, to }))}
                  onTouchPiece={square => act({ t: 'touch', square })}
                  onUndo={() => act({ t: 'undo' })}
                  controlColor={vsBot ? playerSide : undefined}
                  orientation={vsBot ? playerSide : undefined}
                  cardStyles={vsBot ? ownStyles : undefined}
                  cardMastery={vsBot ? ownMastery : undefined}
                  {...(storyMatch?.boss ? { arrows: rt.bossArrows(gameState) } : whisperArrows.length ? { arrows: whisperArrows } : {})}
                  {...(storyMatch?.napkins ? { onSelect: (square: Square | null, moves: readonly Square[]) => setWhisperPick(prev => {
                    // Same piece and moves: keep the old pick, so no search starts again.
                    if (!square || !moves.length) return null;
                    return prev && prev.square === square && prev.moves.join() === moves.join() ? prev : { square, moves };
                  }) } : {})}
                  onInfo={setInfoMessage}
                  pick={storyMatch?.napkins ? napkinPick : null}
                  notice={infoMessage}
                  noticeIsEvent={infoIsEvent}
                  showLegalMoves={settings.showLegalMoves}
                  autoQueen={settings.autoQueen}
                  showCoordinates={settings.showCoordinates}
                  board3d={settings.board3d}
                />
              </div>
            </div>

            <div
              className={`${styles.modifierDock} ${
                !plainBoard && modifierPanelCollapsed ? styles.modifierDockCollapsed : ''
              }`}
            >
              {storyMatch?.boss && !modifierPanelCollapsed && (
                <div className={styles.bossBeside}>
                  <BossStrip state={gameState} onBossChoice={choice => act({ t: 'bossChoice', choice }, gameState)} lastLife={storyMatch?.lastLife} />
                </div>
              )}
              <div className={styles.modifierFill}>
                {plainBoard ? (
                  <Suspense fallback={null}>
                    <TableControls game={gameState} settings={settings} update={patchSettings} />
                  </Suspense>
                ) : <ModifierPanel
                  key={gameState.id}
                  selection={[inspectedCard, setInspectedCard]}
                  state={gameState}
                  collapsed={modifierPanelCollapsed}
                  playerLabel="Your draft"
                  opponentLabel={selectedBot ? `${opponentName}'s draft` : 'Opponent draft'}
                  playerColor={playerSide}
                  mastery={vsBot ? ownMastery : undefined}
                  cardStyles={vsBot ? ownStyles : undefined}
                  onToggleCollapsed={() => setModifierPanelCollapsed(prev => !prev)}
                />}
              </div>
            </div>
          </div>

          <div className={styles.gameFooter}>
            {storyMatch && gameState.status === 'active' && <HouseRuleChips state={gameState} />}
            {storyMatch?.napkins && storyMatch.napkins.length > 0 && gameState.status === 'active' && (
              <NapkinTray state={gameState} hand={storyMatch.napkins} onPlay={(id, targets) => act({ t: 'napkin', id, targets }, gameState)} onBoardPick={setNapkinPick} />
            )}
            {storyMatch?.boss && (
              <div className={`${styles.bossFooter} ${modifierPanelCollapsed ? '' : styles.bossBelow}`}>
                <BossStrip state={gameState} onBossChoice={choice => act({ t: 'bossChoice', choice }, gameState)} lastLife={storyMatch?.lastLife} />
              </div>
            )}
            <GameStatus
              state={gameState}
              onNewGame={storyMatch ? () => returnToStory(rt) : graduated ? visitCampaign : handleNewGame}
              {...(graduated ? {
                actionLabel: 'Try Rule the Roost',
                graduation: {
                  lesson: graduated === 'basics' ? 'Basics' : 'Modifiers',
                  replay: () => { acceptGraduation(); handleNewGame(); },
                },
              } : {})}
              {...(storyMatch ? { actionLabel: storyRematch ? 'Rematch' : 'Back to the tower' } : {})}
              {...(storyRematch && storyMatch?.stalemateRematch ? { resultNote: `Stalemate. Rematch? Same cards, no Composure lost (rematch ${storyRematch} of ${storyMatch.stalemateRematch.cap}).` } : {})}
              onWatchReplay={
                finishedReplay && finishedReplay.id === gameState.id ? () => openReplay(finishedReplay) : undefined
              }
              onShareDiscord={
                finishedReplay && finishedReplay.id === gameState.id
                  ? () => shareToDiscord(finishedReplay, gameState).then(discordShareNote)
                  : undefined
              }
              sides={vsBot ? { you: playerSide, names: playerSide === 'white' ? { white: playerName, black: opponentName } : { white: opponentName, black: playerName } } : undefined}
              tracker={achievementTracker}
              bossMatch={!!storyMatch?.boss}
              closing={storyRematch && storyMatch ? [{ id: 'story.rematch', speaker: storyMatch.npcName, text: 'Again. From the top.' }] : storyClosing}
              hideReview={storyRematch !== null || !!graduated}
              onClosingRead={onClosingRead}
              levelKey={gameState.id}
              levelUps={levelUps && levelUps.gameId === gameState.id
                ? <rt.LevelUpList rows={levelUps.rows} onPick={openCardPick} onLater={() => setLevelUps(null)} />
                : undefined}
              onDebrief={
                debriefReady
                  ? () => {
                      setSurveyFor(debriefReady);
                      setDebriefReady(null);
                    }
                  : undefined
              }
            />
          </div>

          {!plainBoard && gameState.activeModifiers.length > 0 && gameState.status === 'active' && (
            <ModifierHand state={gameState} playerColor={playerSide} onInspect={key => {
              setModifierPanelCollapsed(false);
              setInspectedCard(key);
              drawer.select('modifiers');
            }} />
          )}
          <MatchTicker line={latestFeedLine(gameState, playerSide === 'black' ? opponentName : playerName, playerSide === 'black' ? playerName : vsBot ? opponentName : 'Black', vsBot ? playerSide : undefined)} onOpen={() => drawer.select('feed')} />
          <MatchDrawerBar drawer={drawer} table={plainBoard} modifierCount={gameState.activeModifiers.length} cardEvent={latestCardEvent(gameState)} />
          <DialogueStage entry={boardDialogue(pendingDialogue, gameState.status)} onDismiss={handleDialogueDismiss} raised={drawer.open} />
          {storyMatch && gameState.moveHistory.length === 0 && (
            <VsIntro
              introKey={gameState.id}
              left={{ name: playerName, avatar: storyPlayerPortrait, sub: storyRank, pixel: true }}
              right={{ name: opponentName, avatar: opponentPortrait, sub: storyMatch.boss ? 'Boss' : 'Story', pixel: true }}
              line={rt.storyTaunt(storyMatch.npcId, storyMatch.seed)}
            />
          )}
        </section>
      </main>
      {leaveAsk && (
        <LeaveMatchDialog
          onLeave={() => { playClick(); confirmLeave(); }}
          onStay={closeLeaveAsk}
          {...(leaveAsk === 'new'
            ? {
                heading: 'Start a new game?',
                text: 'This game isn’t finished. It will count as a loss.',
                leaveLabel: 'New game',
              }
            : {})}
        />
      )}

      {settingsOverlay}
      {surveyOverlay}
      {viewedProfileOverlay}
    </div>
  );
}
