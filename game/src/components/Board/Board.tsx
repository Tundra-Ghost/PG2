import { playChime } from '../../sfx';
import { lazy, Suspense, type ComponentType, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from 'react';
import { LEGEND_FOLD_QUERY, legendFolds } from './legendFold';
import type { Color, GameState, Move, PieceType, Square } from '@pigeon-chess/game-core';
import { chessEngine, getWinner, isMoveHidden, pieceSetFor } from '@pigeon-chess/game-core';
import { moverKey } from '@pigeon-chess/game-core';
import StreakHud from '../../streak/StreakHud';
import { buildMove, needsSpoilerMark, canCtrlZ, ctrlZ, ctrlZBlocker, getShooBlocker, getTouchedPiece, hasTouchMove, touchPiece, touchedReason, isHiddenPieceMove } from '@pigeon-chess/game-core';
import {
  flipSquare,
  flippedMovesLeft,
  getFakeMoveHints,
  canPickFakeHint,
  displayLegalMoves,
  pickFakeHint,
  recalculatingCostsTurn,
  getAbilityChoices,
  getAbilityOptions,
  getActiveAbility,
  getBoardWideAbilities,
  quirkAbilityFor,
  quirkConfirmText,
  getValidPromotionTypes,
  isHistoryBlackout,
  modifierRegistry,
} from '@pigeon-chess/game-core';
import { MODIFIER_IDS } from '@pigeon-chess/game-core';
import { playCapture, playCastle, playMove } from '../../sound';
import { createMoveSoundTracker, moveSoundsForUpdate, type OwnMove } from '../../moveSounds';
import { BoardEffects } from '../ModifierEffects/ModifierEffects';
import { createHapticTracker, hapticFor, vibrate } from '../../haptics';
import { motionScale, prefersCalm } from '../../settings';
import { fakeDotBeatMs } from '../PhaserBoard/moveFeel';
import { startFakeBeat, type FakeBeat } from './fakeDotBeat';
import { SPRITES } from '../../characters';
import { getMarkerLegend, oldRuleCards, shouldForfeitTurnForGerald, viewerModifierIds, type MarkerLegendEntry } from './interaction';
import SquareComponent from '../Square/Square';
import { tapPick, type BoardPick } from './boardPick';
import { boardAxes, buildCues, buildSquareViews, type SquareBurst } from './boardView';
import { cellAt, passedThreshold, toScene } from './drag';
import { firstFocus, nextFocus, turnKey } from './keyboard';
import type { BoardScene } from '../PhaserBoard/BoardScene';
import type { Board3DProps, Picker3D } from '../Board3D/Board3D';
import { webglAvailable } from '../Board3D/webgl';
import { PlaceholderPieces } from './placeholderPieces';
import { spoilerShift, spoilerSpot, type SpoilerSpot } from './spoilerSpot';
import { board3dRequested, snapTilt, storedBoard3d, START_VIEW, tiltBoxRatio, tiltPresets, type View3D } from '../Board3D/board3dMath';

/** One square in the scene's own units (the scene is 8 squares of 80 on a standard board). Kept here so the board does not load Phaser early. */
const SCENE_CELL = 80;

// Phaser is large, so it loads in its own chunk once a game starts.
const PhaserBoard = lazy(() => import('../PhaserBoard/PhaserBoard'));
/** Longest the flat board's canvas stays hidden, and taps wait, for its first picture (#967). */
const BOARD_REVEAL_FALLBACK_MS = 1500;
/** Longest the placeholder pieces stay up if the picture never comes. */
const PLACEHOLDER_CAP_MS = 5000;
// 3D board (beta, Settings > Display): a tilted, turnable board. It and three.js
// load in their own chunk, only when the 3D board is on.
// If its code cannot load (offline before first use), the board falls back to the flat one.
const Board3D = lazy<ComponentType<Board3DProps>>(() =>
  import('../Board3D/Board3D').catch(() => ({
    default: function Board3DUnavailable({ onUnavailable }: Board3DProps) {
      useEffect(() => onUnavailable?.(), [onUnavailable]);
      return null;
    },
  })),
);
// Dev builds: ?board3d=1 turns it on for the tab without the setting.
const BOARD3D_DEV = import.meta.env.DEV && typeof window !== 'undefined' && board3dRequested(window.location.search, storedBoard3d());
import PromotionModal from '../PromotionModal/PromotionModal';
import BoardDecor from '../BoardDecor/BoardDecor';
import ClockFrame from '../ClockFrame/ClockFrame';
import GardenFrame from '../GardenFrame/GardenFrame';
import MirrorFrame from '../MirrorFrame/MirrorFrame';
import FlockFrame from '../FlockFrame/FlockFrame';
import { FRAME_COLOURS, type TowerFrameLook } from '../GardenFrame/frameLook';
import { boardTheme, boardThemeStyle, phosphorScreen, sideSkinFor, type BoardSkins } from '../../skins/packs';
import { useOwnBoardSkins } from '../../skins/choice';
import { cardLooks, type CardMastery, type CardStyles } from '../../skins/cardLooks';
import styles from './Board.module.css';
import { leavesAbilityRoom } from './abilityRoom';
import { ModifierIcon } from '../ModifierIcon/ModifierIcon';

const GERALD_ID = MODIFIER_IDS.gerald;
const WINTER_ID = MODIFIER_IDS.winterIsComing;
const FREAKY_FRIDAY_ID = MODIFIER_IDS.freakyFriday;
const BURST_KINDS: Partial<Record<string, SquareBurst['kind']>> = {
  [MODIFIER_IDS.floorIsLava]: 'lava',
  [MODIFIER_IDS.berserker]: 'berserker',
  [MODIFIER_IDS.stormClosesIn]: 'storm',
  [MODIFIER_IDS.cordycepticSpread]: 'infection',
  [MODIFIER_IDS.winterIsComing]: 'freeze',
  [MODIFIER_IDS.letItGo]: 'freeze',
  [MODIFIER_IDS.tideGoesIn]: 'splash',
  [MODIFIER_IDS.minesweeper]: 'blast',
  [MODIFIER_IDS.theBirds]: 'flock',
  [MODIFIER_IDS.smokeCloud]: 'smoke',
  [MODIFIER_IDS.shakeItOff]: 'quake',
  [MODIFIER_IDS.yeet]: 'yeet',
};

export { tapPick, type BoardPick } from './boardPick';

interface BoardProps {
  state: GameState;
  /** Local play: the board applies moves itself and reports the new state. */
  onStateChange?: (next: GameState) => void;
  /** The board only sends intents: online the server applies them, in bot games App applies and saves them. */
  onMove?: (move: Move) => void;
  onShooGerald?: () => void;
  /**
   * MOD-D007 Recalculating… (rules version 2): a fake dot was picked and it costs the turn.
   * Without it, the board applies the pass itself through onStateChange.
   */
  onFakeDot?: (from: Square, to: Square) => void;
  /** Online play: MOD-B015 sends the touched piece to the server. Local play applies it here. */
  onTouchPiece?: (square: Square) => void;
  /** MOD-C015: online and in bot games the undo is sent out. Local play applies it here. */
  onUndo?: () => void;
  /** The side this player controls. Clicks are ignored on the other side's turn. */
  controlColor?: Color;
  /** Which side sits at the bottom. Black players see the board flipped. */
  orientation?: Color;
  onInfo?: (message: string) => void;
  /** A short message shown over the top of the board (why a click did nothing, event banners). */
  notice?: string | null;
  /** The notice is a modifier event. On phones the ticker under the board already shows it, so
   *  the board does not repeat it over the top ranks (#1085). */
  noticeIsEvent?: boolean;
  showLegalMoves?: boolean;
  autoQueen?: boolean;
  showCoordinates?: boolean;
  /** 3D board (beta): draw this board tilted and turnable. */
  board3d?: boolean;
  /** 3D board: show these screen columns, from (inclusive) to (exclusive), instead of the whole board (2v1's half views on a phone). Columns as drawn, so on a flipped board column 0 is the h (or l) file. */
  focus3d?: { from: number; to: number };
  /** Told whether the 3D board really runs (the setting is on and WebGL works). */
  onBoard3d?: (on: boolean) => void;
  /** Numbered arrows over the board, e.g. the Archivist's Script (1, 2, 3). Dashed arrows are a prediction. */
  arrows?: readonly BoardArrow[];
  /** Told which square's piece is picked up (or null), with its legal moves. Story's Stage Whisper reads it. */
  onSelect?: (square: Square | null, moves: readonly Square[]) => void;
  /** Told when a popup on the board (promotion or drop choice) opens or closes. */
  onPopupChange?: (open: boolean) => void;
  /** Replays (#274): show only. Taps, drags and ability buttons do nothing. */
  readOnly?: boolean;
  /**
   * Leave room for the ability bar from the start, even while read-only, so the board does not jump
   * when the bar appears (#951): a lesson's talk before its tasks, a 2v1 board on a teammate's turn.
   */
  reserveAbilityRoom?: boolean;
  /**
   * No event or check sounds (replays). Not the same as readOnly: in 2v1 a
   * board is read-only while it is someone else's turn, and still sounds.
   */
  silent?: boolean;
  /**
   * Phone vibrations (haptics.ts). 'all' (default): the match rules. 'mine': only your own
   * moves buzz (a lesson, where the coach plays the other side). 'off': none (a lesson's Show me).
   */
  haptics?: 'all' | 'mine' | 'off';
  /** Replays (#274): after the game, draw every piece with no fog or hidden-piece view. */
  seeAll?: boolean;
  /** 2v1: whether this promotion may revive the out partner, so the picker offers it. */
  canRevive?: (from: Square, to: Square) => boolean;
  /** A Story Tower's frame look (Tower 2: the clock bezel, Tower 3: the garden rim). Decoration only, drawn outside the squares. */
  streakSlot?: HTMLElement | null;
  frameLook?: TowerFrameLook;
  /** Skin packs (#245): the board theme, and each side's piece set and move effect. Looks only. Defaults to the player's own choice on both sides. */
  skins?: BoardSkins;
  /** 2v1 (#313): this player's seat, so their pieces are marked as theirs. */
  mySeat?: 'A' | 'B' | null;
  /** Each side's card Styles (Mastery 2). Looks only: lava, mines, YEET, cloak and pigeons get the Style's look. */
  cardStyles?: CardStyles;
  /** Each side's Mastery per card: a Style at Mastery 5 gets its gold accent. */
  cardMastery?: CardMastery;
  /**
   * Story Napkins: a target pick. The board highlights `squares`, a tap on
   * one calls `onPick`, and nothing moves or drags until the pick ends.
   */
  pick?: BoardPick | null;
}

interface PendingPromotion {
  from: Square;
  to: Square;
}

/** The real dots for a piece. Shared with the server (game-core), so both work out the same Recalculating… fake dots. */
const getDisplayLegalMoves = displayLegalMoves;

/** Plain-chess refusals. Only a card's own reason is worth showing on select. */
const ENGINE_REASONS = new Set([
  'leaves king in check',
  'illegal move for piece type',
  'cannot castle while in check',
  'cannot castle through check',
  'blocked by modifier',
]);

function playSfxForMove(state: GameState, from: Square, to: Square, isCastle: boolean) {
  if (isCastle) {
    playCastle();
    return;
  }
  // A sideways pawn step (MOD-E014) onto the en passant square is not a capture.
  const enPassant = state.flags.enPassantSquare === to && from[1] !== to[1];
  if (state.pieces.has(to) || enPassant) {
    playCapture();
    return;
  }
  playMove();
}

/** One arrow drawn over the board. */
export interface BoardArrow {
  from: Square;
  to: Square;
  /** Shown in a disc at the arrow's head: "1", "2", "3". */
  label?: string;
  /** A prediction (the Prophecy): dashed and grey. */
  dashed?: boolean;
  /** Already played: drawn faint. */
  done?: boolean;
}

/** Arrows over an 8 by 8 board, in board squares. Drawn one by one unless Reduce Motion is on (CSS). */
function ArrowLayer({ arrows, files, ranks }: { arrows: readonly BoardArrow[]; files: readonly string[]; ranks: readonly string[] }) {
  const at = (sq: Square) => ({ x: files.indexOf(sq[0]) + 0.5, y: ranks.indexOf(sq.slice(1)) + 0.5 });
  return (
    <svg className={styles.arrows} viewBox={`0 0 ${files.length} ${ranks.length}`} aria-hidden="true">
      {arrows.map((arrow, i) => {
        const a = at(arrow.from);
        const b = at(arrow.to);
        if (a.x < 0.5 || a.y < 0.5 || b.x < 0.5 || b.y < 0.5) return null;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const len = Math.hypot(dx, dy) || 1;
        // Stop short of the centre so the head and label sit on the target square.
        const end = { x: b.x - (dx / len) * 0.25, y: b.y - (dy / len) * 0.25 };
        const cls = `${styles.arrow} ${arrow.dashed ? styles.arrowDashed : ''} ${arrow.done ? styles.arrowDone : ''}`;
        return (
          <g key={`${arrow.from}-${arrow.to}-${i}`} className={cls} style={{ animationDelay: `${i * 160 * motionScale()}ms` }}>
            <line x1={a.x} y1={a.y} x2={end.x} y2={end.y} pathLength={1} />
            {arrow.label && (
              <>
                <circle cx={b.x} cy={b.y} r={0.22} />
                <text x={b.x} y={b.y} dy="0.08">{arrow.label}</text>
              </>
            )}
          </g>
        );
      })}
    </svg>
  );
}

export default function Board({
  state,
  onStateChange,
  onMove,
  onShooGerald,
  onFakeDot,
  onTouchPiece,
  onUndo,
  controlColor,
  orientation = 'white',
  onInfo,
  pick = null,
  notice = null,
  noticeIsEvent = false,
  showLegalMoves = true,
  autoQueen = false,
  showCoordinates = true,
  board3d = false,
  focus3d,
  onBoard3d,
  arrows,
  onPopupChange,
  readOnly = false,
  reserveAbilityRoom = false,
  silent = false,
  haptics = 'all',
  frameLook,
  streakSlot,
  canRevive,
  seeAll = false,
  skins: skinsProp,
  mySeat = null,
  cardStyles,
  cardMastery,
  onSelect,
}: BoardProps) {
  const ownSkins = useOwnBoardSkins();
  const skins = skinsProp ?? ownSkins;
  const [selected, setSelected] = useState<Square | null>(null);
  const [legalMoves, setLegalMoves] = useState<Square[]>([]);
  /** MOD-D007: fake dots mixed into legalMoves. */
  const [fakeMoves, setFakeMoves] = useState<Square[]>([]);
  useEffect(() => {
    onSelect?.(selected, selected ? legalMoves.filter(sq => !fakeMoves.includes(sq)) : []);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected, legalMoves, fakeMoves]);
  /** Bumps on each fake dot picked, so the RECALCULATING banner replays. */
  const [recalcKey, setRecalcKey] = useState(0);
  useEffect(() => {
    if (recalcKey === 0) return;
    const timer = window.setTimeout(() => setRecalcKey(0), 1100);
    return () => window.clearTimeout(timer);
  }, [recalcKey]);
  /** A picked fake dot's beat (fizzle, "nope" shake) is playing: the board takes no input until the turn passes. */
  const fakeBeat = useRef<FakeBeat | null>(null);
  // Leaving mid-beat (Back, another screen) still spends the turn: a fake pick is never free.
  useEffect(() => () => fakeBeat.current?.flush(), []);
  /** The newest position, for the pass that lands after the beat. */
  const latestState = useRef(state);
  latestState.current = state;
  const [pendingPromotion, setPendingPromotion] = useState<PendingPromotion | null>(null);
  /** MOD-E008: an armed drop waiting for the player to pick which piece. */
  const [pendingDrop, setPendingDrop] = useState<{ move: Move; choices: PieceType[] } | null>(null);
  /** MOD-D019 Spoiler Alert: a chosen move waiting for the player to mark their next piece. */
  const [pendingSpoiler, setPendingSpoiler] = useState<{ move: Move; preview: GameState } | null>(null);
  // Where the Spoiler bar sits: measured when it opens and on resize, so it is on screen and off the board.
  const spoilerBarRef = useRef<HTMLDivElement>(null);
  /** The bar's height under the board, last measured there; each place is chosen from this same height. */
  const spoilerHeight = useRef(80);
  const [spoilerPlace, setSpoilerPlace] = useState<{ spot: SpoilerSpot; gaps: { below: number; left: number; right: number }; shift: number; maxW: number } | null>(null);
  useLayoutEffect(() => {
    // Each open starts from the default layout, so the first measure is of the bar under the board.
    if (!pendingSpoiler) {
      setSpoilerPlace(null);
      return;
    }
    const place = () => {
      const bar = spoilerBarRef.current;
      const board = bar?.parentElement;
      const frame = board?.closest<HTMLElement>('.pc-board');
      if (!bar || !board || !frame) return;
      const b = board.getBoundingClientRect();
      const f = frame.getBoundingClientRect();
      // On phones the drawer's bar is pinned to the bottom of the screen: the room ends at its top.
      const dock = document.querySelector<HTMLElement>('[data-match-drawer]');
      const floor = dock && getComputedStyle(dock).position === 'fixed' ? dock.getBoundingClientRect().top : window.innerHeight;
      // The part of the screen the board really shows: 2v1's zoomed half view clips its sides.
      let visL = 0;
      let visR = window.innerWidth;
      for (let el = frame.parentElement; el && el !== document.body; el = el.parentElement) {
        if (getComputedStyle(el).overflowX === 'visible') continue;
        // The inside of its border, so a scroll container's scrollbar is not counted as room.
        const left = el.getBoundingClientRect().left + el.clientLeft;
        visL = Math.max(visL, left);
        visR = Math.min(visR, left + el.clientWidth);
      }
      const room = { below: floor - f.bottom, left: f.left - visL, right: visR - f.right };
      // Under or over the board the bar is centred on the board; keep it inside the shown part.
      const maxW = Math.max(0, visR - visL - 32);
      const barW = Math.min(bar.offsetWidth, maxW);
      // 2v1's half view pans the board (a transform); the bar moves back by the same amount
      // (--pan-undo in the CSS), so it is placed against the board as it sits unpanned.
      const panUndo = parseFloat(getComputedStyle(bar).getPropertyValue('--pan-undo')) || 0;
      const centre = b.left + panUndo + b.width / 2;
      const shift = spoilerShift(centre, barW, visL, visR);
      // Its height under the board (the text wraps on a phone), measured when it sits there and kept,
      // so a move beside the board (a different height) never flips the choice back and forth.
      if (bar.dataset.place === 'below' || !bar.dataset.place) spoilerHeight.current = bar.offsetHeight;
      const height = spoilerHeight.current;
      setSpoilerPlace({ spot: spoilerSpot(room, Math.max(56, height)), gaps: { below: f.bottom - b.bottom + 6, left: b.left - f.left + 10, right: f.right - b.right + 10 }, shift, maxW });
    };
    place();
    window.addEventListener('resize', place);
    // The frame can change size without a window resize (a 3D tilt, a folding legend).
    const frame = spoilerBarRef.current?.parentElement?.closest<HTMLElement>('.pc-board');
    const watch = frame && typeof ResizeObserver !== 'undefined' ? new ResizeObserver(place) : null;
    if (frame) watch?.observe(frame);
    // And the bar itself: its width settles after the first measure caps it.
    if (spoilerBarRef.current) watch?.observe(spoilerBarRef.current);
    return () => {
      window.removeEventListener('resize', place);
      watch?.disconnect();
    };
  }, [pendingSpoiler]);
  // The Spoiler Alert step is not a popup: it must not pause the Speedrun clock.
  const boardPopupOpen = pendingPromotion !== null || pendingDrop !== null;
  useEffect(() => {
    onPopupChange?.(boardPopupOpen);
  }, [boardPopupOpen, onPopupChange]);
  /** The ability (modifier id) armed for the selected piece, if any. */
  const [abilityMode, setAbilityMode] = useState<string | null>(null);

  // A new selection (or none) always disarms the ability.
  // Keyed on the move count, not the state object: a touch (MOD-B015) makes a new state mid-turn.
  const movesPlayed = state.moveHistory.length;
  useEffect(() => setAbilityMode(null), [selected, movesPlayed, state.turn]);
  /** A board-wide Quirk choice (Flag It) armed from the ability bar, with the King square it starts from. */
  const [boardWideMode, setBoardWideMode] = useState<{ modifierId: string; from: Square } | null>(null);
  /** A Quirk choice waiting for Confirm or Cancel (docs/design/modifier-upgrades.md 6.3). */
  const [pendingQuirk, setPendingQuirk] = useState<{ move: Move; text: string; targets: Square[] } | null>(null);
  useEffect(() => {
    setBoardWideMode(null);
    setPendingQuirk(null);
  }, [movesPlayed, state.turn]);
  /** MOD-C007: the next normal move spends a tempo token and keeps the turn. */
  const [extraMode, setExtraMode] = useState(false);
  useEffect(() => setExtraMode(false), [movesPlayed, state.turn]);

  // MOD-B001: flash "A PIECE MOVED" when a piece moved on its own.
  const [pieceMovedFlash, setPieceMovedFlash] = useState(false);
  const plies = state.moveHistory.length;
  const pieceMovedNow = state.eventHistory.some(
    event => event.modifierId === MODIFIER_IDS.youDied && event.ply === plies,
  );
  useEffect(() => {
    if (!pieceMovedNow) return;
    setPieceMovedFlash(true);
    const timer = window.setTimeout(() => setPieceMovedFlash(false), 1400);
    return () => window.clearTimeout(timer);
  }, [plies, pieceMovedNow]);

  // Board sounds for moves that arrive from elsewhere: the opponent's, the bot's, a 2v1 friend's
  // (moveSounds.ts). This player's own move sounds at once when played; markOwnSound keeps it from
  // being heard a second time when it comes back in the state.
  const ownSound = useRef<(OwnMove & { gameId: string }) | null>(null);
  const pliesNow = useRef({ gameId: state.id, plies: state.moveHistory.length });
  pliesNow.current = { gameId: state.id, plies: state.moveHistory.length };
  const markOwnSound = (move: { from: Square; to: Square }) => {
    const { gameId, plies } = pliesNow.current;
    ownSound.current = { gameId, ply: plies + 1, from: move.from, to: move.to };
  };
  const moveSoundTracker = useRef(createMoveSoundTracker());
  const lastSeen = useRef<{ id: string; plies: number; turn: string } | null>(null);
  useEffect(() => {
    const viewer = controlColor ?? state.turn;
    const own = ownSound.current?.gameId === state.id ? ownSound.current : null;
    const sounds = moveSoundsForUpdate(moveSoundTracker.current, {
      gameId: state.id,
      history: state.moveHistory,
      silent,
      own,
      hidden: record => isMoveHidden(state, record, viewer),
    });
    sounds.forEach((sound, i) => window.setTimeout(() => (sound === 'castle' ? playCastle() : sound === 'capture' ? playCapture() : playMove()), i * 180));
    // The mark lasts until the board moves on: a move that never landed (turned down, a pending
    // Spoiler choice dropped by a skipped turn) must not silence a later move by someone else.
    const seen = { id: state.id, plies: state.moveHistory.length, turn: String(state.turn) };
    const last = lastSeen.current;
    if (last && (last.id !== seen.id || last.plies !== seen.plies || last.turn !== seen.turn)) ownSound.current = null;
    lastSeen.current = seen;
  }, [state, silent, controlColor]);

  // Light haptics on phones (haptics.ts): your move, a capture, check, the result. Never on replays.
  const hapticTracker = useRef(createHapticTracker());
  useEffect(() => {
    const last = state.moveHistory[state.moveHistory.length - 1];
    const haptic = hapticFor(hapticTracker.current, {
      gameId: state.id,
      plies,
      // Who moved, not whose piece: some cards move an enemy piece.
      lastMove: last ? { color: last.move?.playerColor ?? last.pieceMoved.color, seat: last.pieceMoved.seat, captured: Boolean(last.pieceCaptured) } : null,
      me: controlColor ?? null,
      mySeat,
      inCheck: chessEngine.isInCheck(state, 'white') || chessEngine.isInCheck(state, 'black'),
      winner: getWinner(state),
      silent: silent || haptics === 'off',
      onlyMine: haptics === 'mine',
    });
    if (haptic !== null) vibrate(haptic, prefersCalm());
  }, [state, plies, silent, controlColor, mySeat, haptics]);

  // GDD UI: flash the squares where a modifier just struck (lava burns, berserker chains, storm waves).
  const bursts = useMemo(() => {
    const map = new Map<Square, SquareBurst>();
    for (const event of state.eventHistory) {
      if (event.ply !== plies || !event.squares) continue;
      const kind = BURST_KINDS[event.modifierId] ?? 'event';
      const squares = event.squares;
      squares.forEach((sq, i) => {
        // YEET: the landing square (last) knows where the piece came from (the one before), for the Style's trail.
        const trail = kind === 'yeet' && i === squares.length - 1 && squares.length >= 2 ? { from: squares[i - 1], color: event.color ?? undefined } : {};
        map.set(sq, { key: event.id, kind, ...trail });
      });
    }
    return map;
  }, [state.eventHistory, plies]);

  const abilitySide = controlColor ?? state.turn;
  const tempoTokens = state.tempoTokens[abilitySide] ?? 0;
  // MOD-C015 Ctrl+Z: a once-per-match button, shown with the abilities.
  const ownsCtrlZ = state.activeModifiers.some(
    mod => mod.id === MODIFIER_IDS.ctrlZ && (mod.sourceColor == null || mod.sourceColor === abilitySide),
  );
  const ctrlZUsed = ownsCtrlZ && !!(state.modifierState[MODIFIER_IDS.ctrlZ] as Partial<Record<string, { used?: boolean }>> | undefined)?.[abilitySide]?.used;
  const ctrlZReady = ownsCtrlZ && state.turn === abilitySide && canCtrlZ(state);
  const [undoArmed, setUndoArmed] = useState(false);
  useEffect(() => setUndoArmed(false), [state]);
  // Quirk choices (Flag It, Carrier Pigeon) show only for the side that brought them.
  const boardWide = useMemo(() => (readOnly ? [] : getBoardWideAbilities(state, abilitySide)), [abilitySide, readOnly, state]);
  /** The Quirk choice a piece of this side can use now, for the hint (Carrier Pigeon). */
  const quirkPieceChoice = useMemo(() => {
    if (readOnly || state.status !== 'active') return null;
    const specs = state.activeModifiers
      .map(mod => ({ id: mod.id, spec: quirkAbilityFor(state, mod.id, abilitySide) }))
      .filter(entry => entry.spec && !entry.spec.boardWide);
    if (specs.length === 0) return null;
    for (const piece of state.pieces.values()) {
      if (piece.color !== abilitySide || !specs.some(entry => entry.spec!.pieceTypes.includes(piece.type))) continue;
      const option = getAbilityOptions(state, piece.square).find(o => specs.some(entry => entry.id === o.modifierId) && o.targets.length > 0);
      if (option) return option.label;
    }
    return null;
  }, [abilitySide, readOnly, state]);
  const hasPieceAbilities = quirkPieceChoice !== null || state.activeModifiers.some(
    mod => modifierRegistry.get(mod.id)?.ability && (mod.sourceColor == null || mod.sourceColor === abilitySide),
  );
  const hasAbilityCards = ownsCtrlZ || boardWide.length > 0 || hasPieceAbilities;
  // The board's size leaves room for the ability bar, and keeps it once taken, so the board does not
  // jump when the bar comes or goes (abilityRoom.ts, #951).
  const [abilityRoomTaken, setAbilityRoomTaken] = useState(false);
  const abilityRoom = leavesAbilityRoom(hasAbilityCards, readOnly, reserveAbilityRoom, abilityRoomTaken);
  useEffect(() => {
    if (abilityRoom) setAbilityRoomTaken(true);
  }, [abilityRoom]);
  const abilityOptions = selected && state.pieces.get(selected)?.color === abilitySide
    ? getAbilityOptions(state, selected)
    : [];

  // MOD-B003: the cursed side clicks the square across the board's centre.
  const flip = state.status === 'active' && flippedMovesLeft(state, state.turn) > 0;
  const onScreen = useCallback(
    (squares: Square[]) => (flip ? squares.map(flipSquare) : squares),
    [flip],
  );

  const showMovesFor = useCallback(
    (square: Square, explain = true) => {
      const real = getDisplayLegalMoves(state, square);
      const fakes = getFakeMoveHints(state, square, real);
      // A card can leave a piece with no moves (such as Peer Pressure). Say why,
      // unless Recalculating is drawing fake dots that the message would give away.
      if (explain && real.length === 0 && fakes.length === 0) {
        const blocked = chessEngine.getLegalMoves(state, square)
          .map(to => chessEngine.validateMove(state, buildMove(state, square, to)).reason)
          .find(reason => reason && !ENGINE_REASONS.has(reason));
        if (blocked) onInfo?.(blocked);
      }
      setFakeMoves(onScreen(fakes));
      setLegalMoves(onScreen([...real, ...fakes]));
    },
    [onInfo, onScreen, state],
  );

  const toggleAbility = useCallback(
    (modifierId: string) => {
      if (!selected) return;
      if (abilityMode === modifierId) {
        setAbilityMode(null);
        showMovesFor(selected, false);
        return;
      }
      const option = getAbilityOptions(state, selected).find(o => o.modifierId === modifierId);
      if (!option || option.targets.length === 0) return;
      setAbilityMode(modifierId);
      setFakeMoves([]);
      setLegalMoves(onScreen(option.targets));
    },
    [abilityMode, onScreen, selected, showMovesFor, state],
  );
  // The confirm bar takes focus when it opens, and Escape cancels it.
  const confirmRef = useRef<HTMLButtonElement>(null);
  const confirmOpen = pendingQuirk !== null;
  const choosing = confirmOpen || boardWideMode !== null;
  const wasConfirmOpen = useRef(false);
  useEffect(() => {
    if (confirmOpen) confirmRef.current?.focus({ preventScroll: true });
    // Confirmed, cancelled or Escaped: the bar is gone, so focus goes back to the board
    // (not lost to the page), unless the player has already put it somewhere else.
    else if (wasConfirmOpen.current && (document.activeElement === document.body || !document.activeElement)) {
      boardRef.current?.querySelector<HTMLElement>('[data-square][tabindex="0"]')?.focus({ preventScroll: true });
    }
    wasConfirmOpen.current = confirmOpen;
  }, [confirmOpen]);
  useEffect(() => {
    if (!choosing) return;
    const onKey = (event: KeyboardEvent) => {
      // Escape meant for a dialog or drawer is theirs.
      if (event.key !== 'Escape' || event.defaultPrevented || document.querySelector('[role="dialog"][aria-modal="true"]')) return;
      cancelQuirkRef.current();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [choosing]);
  /** Leaves a Quirk choice (design 6.3) without playing it. */
  const cancelQuirk = useCallback(() => {
    setPendingQuirk(null);
    setBoardWideMode(null);
    setAbilityMode(null);
    setSelected(null);
    setLegalMoves([]);
    setFakeMoves([]);
  }, []);
  const cancelQuirkRef = useRef(cancelQuirk);
  cancelQuirkRef.current = cancelQuirk;
  const toggleBoardWide = useCallback(
    (modifierId: string, from: Square) => {
      if (boardWideMode?.modifierId === modifierId) {
        cancelQuirk();
        return;
      }
      const option = getAbilityOptions(state, from).find(o => o.modifierId === modifierId);
      if (!option || option.targets.length === 0) return;
      setSelected(null);
      setPendingQuirk(null);
      setBoardWideMode({ modifierId, from });
      setFakeMoves([]);
      setLegalMoves(onScreen(option.targets));
    },
    [boardWideMode, cancelQuirk, onScreen, state],
  );
  const withTempo = useCallback(
    (move: Move): Move => (extraMode ? { ...move, extraTurn: true } : move),
    [extraMode],
  );
  /** Set when a move goes out, so a drag knows its drop was taken. */
  const sentRef = useRef(false);
  const sendMove = useCallback(
    (move: Move) => {
      sentRef.current = true;
      if (onMove) onMove(move);
      else onStateChange?.(chessEngine.applyMove(state, move));
    },
    [onMove, onStateChange, state],
  );
  const commitMove = useCallback(
    (move: Move) => {
      // MOD-D019: first mark the piece you will move next. The preview only moves the
      // chosen piece, so it never shows a hidden or random result (mines, bumps).
      if (move.spoiler === undefined && needsSpoilerMark(state, move)) {
        const pieces = new Map(state.pieces);
        const mover = pieces.get(move.from);
        const entersTarget = !move.ability || getActiveAbility(state, move.ability, move.playerColor)?.entersTarget !== false;
        if (mover && entersTarget && move.from !== move.to) {
          pieces.delete(move.from);
          pieces.set(move.to, { ...mover, square: move.to });
        }
        const marks = { ...(state.modifierState[MODIFIER_IDS.spoilerAlert] as Record<string, string> | undefined) };
        delete marks[move.playerColor];
        setPendingSpoiler({ move, preview: { ...state, pieces, modifierState: { ...state.modifierState, [MODIFIER_IDS.spoilerAlert]: marks } } });
        return;
      }
      sendMove(move);
    },
    [sendMove, state],
  );
  useEffect(() => setPendingSpoiler(null), [movesPlayed, state.turn]);
  /** Only pieces already on the board can be marked (not a piece the move places). */
  const spoilerIds = useMemo(() => new Set([...state.pieces.values()].map(p => p.id)), [state.pieces]);

  // MOD-B005: during a blackout the cursed side does not see the last move either.
  const forgetsLastMove = !seeAll && isHistoryBlackout(state, controlColor ?? state.turn);
  const latest = state.moveHistory[state.moveHistory.length - 1];
  // Hidden pieces: a move by a piece the viewer cannot see leaves no highlight.
  const lastMove = forgetsLastMove || (latest && !seeAll && isHiddenPieceMove(state, latest, controlColor ?? state.turn)) ? undefined : latest;
  const lastFrom = lastMove?.move.from;
  const lastTo   = lastMove?.move.to;

  // Find king square in check
  const whiteInCheck = chessEngine.isInCheck(state, 'white');
  const blackInCheck = chessEngine.isInCheck(state, 'black');
  let checkSquare: Square | null = null;
  if (whiteInCheck || blackInCheck) {
    const checkColor = whiteInCheck ? 'white' : 'black';
    for (const piece of state.pieces.values()) {
      if (piece.type === 'king' && piece.color === checkColor) {
        checkSquare = piece.square;
        break;
      }
    }
  }

  // Check, mate, promotion, castling and en passant each get a short motion on the board.
  const cueViewer = seeAll ? undefined : controlColor ?? state.turn;
  const cues = useMemo(() => buildCues(state, lastMove, checkSquare, cueViewer), [state, lastMove, checkSquare, cueViewer]);

  // Called when user picks a piece in the PromotionModal
  const handlePromotionChoice = useCallback(
    (type: PieceType, revive = false) => {
      if (!pendingPromotion) return;
      const move = withTempo(buildMove(state, pendingPromotion.from, pendingPromotion.to));
      move.promotion = type;
      if (revive) move.revive = true;
      const validation = chessEngine.validateMove(state, move);
      if (validation.valid) {
        markOwnSound(move);
        playSfxForMove(state, pendingPromotion.from, pendingPromotion.to, false);
        commitMove(move);
      }
      setPendingPromotion(null);
      setSelected(null);
      setLegalMoves([]);
    },
    [commitMove, pendingPromotion, state, withTempo],
  );

  const handleDropChoice = useCallback(
    (type: PieceType | null) => {
      if (pendingDrop && type) {
        const move = { ...pendingDrop.move, dropType: type };
        if (chessEngine.validateMove(state, move).valid) {
          markOwnSound(move);
          playMove();
          commitMove(move);
        }
      }
      setPendingDrop(null);
      setSelected(null);
      setLegalMoves([]);
    },
    [commitMove, pendingDrop, state],
  );

  const shooGeraldOrWarn = useCallback(() => {
    setSelected(null);
    setLegalMoves([]);
    if (!chessEngine.canShooGerald(state)) {
      onInfo?.(getShooBlocker(state) ?? 'Gerald stays put.');
      return;
    }
    if (onShooGerald) onShooGerald();
    else onStateChange?.(chessEngine.shooGerald(state));
    onInfo?.('Gerald chased off. Turn forfeited.');
  }, [state, onStateChange, onShooGerald, onInfo]);

  // MOD-B015 Commitment Issues: a tap on an own piece touches it, and a touched piece must move.
  const touchMove = state.status === 'active' && hasTouchMove(state, state.turn) && (!controlColor || controlColor === state.turn);
  const touched = touchMove ? getTouchedPiece(state, state.turn) : null;
  const touchedSquare = touched?.square ?? null;
  const touch = useCallback(
    (square: Square) => {
      if (!touchMove || touchedSquare) return;
      if (onTouchPiece) {
        onTouchPiece(square);
        return;
      }
      const next = touchPiece(state, square);
      if (next !== state) onStateChange?.(next);
    },
    [onStateChange, onTouchPiece, state, touchMove, touchedSquare],
  );
  // Keep the touched piece selected, also after a reload or a refused move.
  useEffect(() => {
    if (readOnly || !touchedSquare || selected === touchedSquare) return;
    setSelected(touchedSquare);
    showMovesFor(touchedSquare, false);
  }, [readOnly, touchedSquare, selected, showMovesFor]);

  // A Napkin pick starts: drop any half-made move, Quirk choice, armed ability or Spoiler mark, so the two never mix.
  const picking = pick !== null;
  useEffect(() => {
    if (!picking) return;
    cancelQuirk();
    setPendingSpoiler(null);
  }, [picking, cancelQuirk]);

  const handleSquareClick = useCallback(
    (square: Square) => {
      if (readOnly || state.status !== 'active' || fakeBeat.current?.active) return;
      if (controlColor && state.turn !== controlColor) return; // opponent's turn
      // A Napkin target pick: only its highlighted squares answer.
      if (pick) {
        tapPick(pick, square, onInfo);
        return;
      }
      if (pendingSpoiler) {
        const marked = pendingSpoiler.preview.pieces.get(square);
        if (marked && marked.color === pendingSpoiler.move.playerColor && spoilerIds.has(marked.id)) {
          // The mark is sent as the piece's square before the move, which a replay can rebuild.
          const before = [...state.pieces.values()].find(p => p.id === marked.id);
          setPendingSpoiler(null);
          if (before) sendMove({ ...pendingSpoiler.move, spoiler: before.square });
        }
        return;
      }
      if (pendingPromotion || pendingDrop) return; // modal is open — ignore board clicks
      if (pendingQuirk) {
        // Waiting for Confirm: only the chosen square stays marked. Another target changes the choice; anything else cancels it.
        if (pendingQuirk.targets.includes(square)) {
          const next: Move = { ...pendingQuirk.move, to: flip ? flipSquare(square) : square };
          setPendingQuirk({ ...pendingQuirk, move: next, text: quirkConfirmText(state, next) ?? '' });
          setLegalMoves([square]);
          return;
        }
        cancelQuirk();
        return;
      }
      if (boardWideMode) {
        if (legalMoves.includes(square)) {
          const move: Move = { from: boardWideMode.from, to: flip ? flipSquare(square) : square, playerColor: state.turn, ability: boardWideMode.modifierId };
          setPendingQuirk({ move, text: quirkConfirmText(state, move) ?? '', targets: legalMoves });
          setLegalMoves([square]);
          return;
        }
        setBoardWideMode(null);
        setLegalMoves([]);
        return;
      }

      const clickedPiece = state.pieces.get(square);

      // MOD-B015: once a piece is touched, only its own moves (or abilities) go through.
      if (touched && !(selected === touched.square && legalMoves.includes(square))) {
        if (square !== touched.square && clickedPiece?.color === state.turn) onInfo?.(touchedReason(touched));
        return;
      }

      // Nothing selected yet
      if (!selected) {
        if (clickedPiece && clickedPiece.color === state.turn) {
          if (shouldForfeitTurnForGerald(clickedPiece, state.turn)) {
            shooGeraldOrWarn();
            return;
          }
          const frozen = (clickedPiece.cooldowns[WINTER_ID] ?? 0) > 0;
          if (frozen) {
            onInfo?.('That piece is frozen this turn.');
            sceneRef.current?.refuse(square);
          }
          if (clickedPiece.isPacifist) {
            onInfo?.('This piece refuses to capture.');
          }
          setSelected(square);
          showMovesFor(square, !frozen && !clickedPiece.isPacifist);
          touch(square);
        }
        return;
      }

      // MOD-B003: a highlighted square stands for the square across the centre.
      const isTarget = legalMoves.includes(square);
      const to = flip ? flipSquare(square) : square;

      // Attempt an armed ability (it may target an own piece, so check first)
      if (abilityMode && isTarget) {
        const move: Move = { from: selected, to, playerColor: state.turn, ability: abilityMode };
        const choices = getAbilityChoices(state, selected, to, abilityMode);
        if (choices && choices.length > 1) {
          setPendingDrop({ move, choices });
          return;
        }
        if (choices?.length === 1) move.dropType = choices[0];
        const validation = chessEngine.validateMove(state, move);
        const confirmText = validation.valid ? quirkConfirmText(state, move) : null;
        if (confirmText !== null) {
          // A Quirk choice waits for Confirm (design 6.3); the piece stays selected.
          setPendingQuirk({ move, text: confirmText, targets: legalMoves });
          setLegalMoves([square]);
          return;
        }
        if (validation.valid) {
          // A swap (MOD-C012) targets an own piece and captures nothing.
          // An ability on the piece's own square (MOD-C017) captures nothing either.
          markOwnSound(move);
          if (state.pieces.has(to) && to !== selected && abilityMode !== FREAKY_FRIDAY_ID) playCapture();
          else playMove();
          commitMove(move);
        } else if (validation.reason) {
          onInfo?.(validation.reason);
          sceneRef.current?.refuse(selected, to);
        }
        setSelected(null);
        setLegalMoves([]);
        return;
      }

      // Re-select own piece
      if (clickedPiece && clickedPiece.color === state.turn && square !== selected && !(flip && isTarget)) {
        if (shouldForfeitTurnForGerald(clickedPiece, state.turn)) {
          shooGeraldOrWarn();
          return;
        }
        if (clickedPiece.isPacifist) {
          onInfo?.('This piece refuses to capture.');
        }
        setSelected(square);
        showMovesFor(square, !clickedPiece.isPacifist);
        touch(square);
        return;
      }

      // Deselect same square
      if (square === selected && !(flip && isTarget)) {
        setSelected(null);
        setLegalMoves([]);
        return;
      }

      // MOD-D007: a fake dot. Rules version 2 spends the turn; when a pass is not allowed, in 2v1
      // or under the old rules the player picks again, no move lost. The pass's own event line
      // says "Turn lost" once it is accepted (online the server can still refuse).
      if (fakeMoves.includes(square)) {
        if (canPickFakeHint(state, selected, to) && (onFakeDot || onStateChange)) {
          const from = selected;
          setSelected(null);
          setFakeMoves([]);
          setLegalMoves([]);
          const pass = () => {
            if (onFakeDot) onFakeDot(from, to);
            else onStateChange?.(pickFakeHint(latestState.current, from, to));
          };
          // Reduce Motion: no beat and no banner; the turn passes now and the "Turn lost" line says it.
          if (prefersCalm()) {
            pass();
            return;
          }
          // A short, readable beat: the dot fizzles, the piece shakes "nope", then the turn passes.
          setRecalcKey(key => key + 1);
          // The dot is drawn on the screen square (MOD-B003 flips it), so it fizzles there.
          sceneRef.current?.fizzle(from, square);
          fakeBeat.current = startFakeBeat(state, () => latestState.current, now => canPickFakeHint(now, from, to), pass, fakeDotBeatMs(motionScale()));
          return;
        }
        setRecalcKey(key => key + 1);
        setFakeMoves(fakes => fakes.filter(sq => sq !== square));
        setLegalMoves(moves => moves.filter(sq => sq !== square));
        if (recalculatingCostsTurn(state) && getShooBlocker(state)) {
          onInfo?.(chessEngine.isInCheck(state, state.turn) ? 'RECALCULATING… In check, so choose again.' : 'RECALCULATING… You can\'t pass now, so choose again.');
        }
        return;
      }

      // Attempt move
      if (isTarget) {
        // Promotion
        if (chessEngine.isPromotionMove(state, selected, to)) {
          // 2v1: with a revive on offer, always ask.
          if (autoQueen && !canRevive?.(selected, to)) {
            // Skip modal: promote to the best piece the modifiers allow
            const move = withTempo(buildMove(state, selected, to));
            move.promotion = getValidPromotionTypes(state, selected, to)[0] ?? 'queen';
            const validation = chessEngine.validateMove(state, move);
            if (validation.valid) {
              markOwnSound(move);
              playSfxForMove(state, selected, to, false);
              commitMove(move);
            } else if (validation.reason) {
              onInfo?.(validation.reason);
              sceneRef.current?.refuse(selected, to);
            }
            setSelected(null);
            setLegalMoves([]);
          } else {
            setPendingPromotion({ from: selected, to });
          }
          return;
        }

        const move = withTempo(buildMove(state, selected, to));
        const validation = chessEngine.validateMove(state, move);
        if (validation.valid) {
          markOwnSound(move);
          playSfxForMove(state, selected, to, !!move.isCastle);
          commitMove(move);
        } else if (validation.reason) {
          onInfo?.(validation.reason);
          sceneRef.current?.refuse(selected, to);
        }
        setSelected(null);
        setLegalMoves([]);
        return;
      }

      // Clicked non-legal square — deselect
      setSelected(null);
      setLegalMoves([]);
    },
    [abilityMode, autoQueen, boardWideMode, cancelQuirk, pendingQuirk, canRevive, readOnly, commitMove, controlColor, pendingSpoiler, pick, sendMove, spoilerIds, fakeMoves, flip, legalMoves, onInfo, onFakeDot, onStateChange, pendingDrop, pendingPromotion, selected, shooGeraldOrWarn, showMovesFor, state, touch, touched, withTempo],
  );

  // Wider boards (2v1) have more files; a standard board is 8 by 8.
  const { files: FILES, ranks: RANKS } = boardAxes(state);
  const columns = FILES.length;
  const rows = RANKS.length;
  const rankOrder = orientation === 'white' ? [...RANKS].reverse() : [...RANKS];
  const fileOrder = orientation === 'white' ? [...FILES] : [...FILES].reverse();
  const spoilerChoices = pendingSpoiler
    ? [...pendingSpoiler.preview.pieces.values()].filter(p => p.color === pendingSpoiler.move.playerColor && spoilerIds.has(p.id)).map(p => p.square)
    : null;
  const looksViewer = seeAll ? null : controlColor ?? state.turn;
  const looks = useMemo(() => cardLooks(state, cardStyles, looksViewer, cardMastery), [state, cardStyles, looksViewer, cardMastery]);
  const squareViews = buildSquareViews({
    state: pendingSpoiler?.preview ?? state,
    orientation,
    selected: pendingSpoiler || pick ? null : selected,
    legalMoves: pick ? [...pick.squares] : spoilerChoices ?? legalMoves,
    showLegalMoves: showLegalMoves || spoilerChoices !== null || pick !== null,
    checkSquare,
    lastFrom,
    lastTo,
    bursts,
    cues,
    viewer: seeAll ? undefined : controlColor ?? state.turn,
    mySeat,
  });
  // Infer passive moves only when this viewer can actually identify the piece.
  const effectMove = lastMove && !isMoveHidden(state, lastMove, controlColor ?? state.turn) &&
    (lastMove.move.ability || squareViews.some(v => v.square === lastTo && !v.isHidden && v.piece?.type === lastMove.pieceMoved.type))
    ? lastMove : undefined;
  // Drag to move. A press on a piece you can move that travels a little becomes
  // a drag; a press that stays put is a tap, so tap-tap still works. The drag
  // only picks the same squares a tap would, through handleSquareClick, so
  // local, bot and online games all take the same path.
  const boardRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<BoardScene | null>(null);
  // 3D prototype: the 3D view turns screen points into cells; the flat board uses the rect.
  // The screen asks for it (the setting); a dev ?board3d=1 turns on every board a player moves on.
  // Not tied to readOnly, which some screens flip every turn (2v1): the 3D view would rebuild each time.
  // No WebGL, or the 3D code would not load: the flat board for the rest of this board's life.
  const [no3d, setNo3d] = useState(false);
  // No WebGL: the flat board, without loading three.js at all (#936).
  const use3d = !no3d && (board3d || (BOARD3D_DEV && !readOnly)) && webglAvailable();
  useEffect(() => onBoard3d?.(use3d), [use3d, onBoard3d]);
  /** 3D board: the square held (touch) or hovered (mouse), whose tooltip shows. */
  const [held3d, setHeld3d] = useState<number | null>(null);
  const [view3d, setView3d] = useState<View3D>(() => typeof window !== "undefined" && window.innerWidth >= 980 ? { ...START_VIEW, tilt: 55 } : START_VIEW);
  // 3D presets follow the board's width: a phone's steep angle is 45°, not 55° (#935).
  const cameraRoom = useRef<HTMLSpanElement>(null);
  const [room, setRoom] = useState({ width: 0, height: 0 });
  useEffect(() => {
    const el = cameraRoom.current;
    if (!use3d || !el) return;
    const measure = () => setRoom({ width: el.clientWidth, height: el.clientHeight });
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [use3d]);
  const visibleColumns = focus3d ? focus3d.to - focus3d.from : columns;
  const tilts3d = useMemo(() => tiltPresets(room.width, visibleColumns, room.height), [room, visibleColumns]);
  // A view resting on a preset this width no longer has (a rotated phone) moves to the matching
  // one: the steep preset stays the steep preset, else the nearest.
  const lastTilts = useRef(tilts3d);
  useEffect(() => {
    const before = lastTilts.current;
    lastTilts.current = tilts3d;
    if (tilts3d.includes(view3d.tilt)) return;
    const wasSteep = view3d.tilt === Math.max(...before) && before.length > 2;
    setView3d(v => ({ ...v, tilt: wasSteep ? Math.max(...tilts3d) : snapTilt(v.tilt, tilts3d) }));
  }, [tilts3d, view3d.tilt]);
  const picker3d = useRef<Picker3D | null>(null);
  const pickCell = (el: HTMLElement, x: number, y: number, cols: number, rowCount: number) =>
    picker3d.current ? picker3d.current.cellAt(x, y) : cellAt(el.getBoundingClientRect(), x, y, cols, rowCount);
  const pickScene = (el: HTMLElement, x: number, y: number, cols: number, rowCount: number) =>
    picker3d.current ? picker3d.current.toScene(x, y) : toScene(el.getBoundingClientRect(), x, y, cols * SCENE_CELL, rowCount * SCENE_CELL);
  const handleScene = useCallback((scene: BoardScene | null) => {
    sceneRef.current = scene;
  }, []);
  // A new flat board shows its starting pieces as plain images (PlaceholderPieces) until its Phaser
  // picture has drawn them, then swaps (#967). Each new Phaser board (first mount, a new board
  // shape, 3D turning flat) starts over. If the picture is slow, the canvas and taps come back after
  // BOARD_REVEAL_FALLBACK_MS, but the placeholder stays until the picture is really there (or
  // PLACEHOLDER_CAP_MS, so it can never hide a board that broke).
  const flatKey = use3d ? null : `${columns}x${rows}`;
  const [drawn, setDrawn] = useState<{ key: string | null; real: boolean; shown: boolean; gone: boolean }>({ key: flatKey, real: false, shown: false, gone: false });
  const current = drawn.key === flatKey ? drawn : { key: flatKey, real: false, shown: false, gone: false };
  if (current !== drawn) setDrawn(current);
  const piecesDrawn = current.shown;
  const placeholderGone = current.gone;
  const handlePiecesReady = useCallback(() => setDrawn(d => ({ ...d, real: true, shown: true })), []);
  useEffect(() => {
    if (!flatKey) return;
    const reveal = window.setTimeout(() => setDrawn(d => (d.key === flatKey ? { ...d, shown: true } : d)), BOARD_REVEAL_FALLBACK_MS);
    const cap = window.setTimeout(() => setDrawn(d => (d.key === flatKey ? { ...d, shown: true, gone: true } : d)), PLACEHOLDER_CAP_MS);
    return () => {
      window.clearTimeout(reveal);
      window.clearTimeout(cap);
    };
  }, [flatKey]);
  // The placeholder goes two frames after the real picture shows: the browser needs a frame to put a
  // canvas that was hidden back on screen, and the two pictures match while both are up.
  useEffect(() => {
    if (!current.real || current.gone) return;
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => setDrawn(d => (d.key === flatKey ? { ...d, gone: true } : d)));
    });
    return () => cancelAnimationFrame(frame);
  }, [current.real, current.gone, flatKey]);
  // Keyboard play (keyboard.ts): one square is the tab stop, the arrows move it.
  const [focusSquare, setFocusSquare] = useState<Square | null>(null);
  /** The square the keyboard is on right now (focus shown), or null: the 3D view draws its ring on the table. */
  const [keyFocus, setKeyFocus] = useState<Square | null>(null);
  const keyFocusIndex = keyFocus ? squareViews.findIndex(v => v.square === keyFocus) : -1;
  const keyFocusCell = keyFocusIndex >= 0 ? keyFocusIndex : null;
  const tabStop = focusSquare && squareViews.some(v => v.square === focusSquare) ? focusSquare : firstFocus(squareViews, controlColor ?? state.turn, fileOrder, rankOrder);
  const focusOn = (square: Square) => {
    setFocusSquare(square);
    boardRef.current?.querySelector<HTMLElement>(`[data-square="${square}"]`)?.focus();
  };
  const handleBoardKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (readOnly || event.altKey || event.ctrlKey || event.metaKey) return;
    const from = (event.target as HTMLElement).closest<HTMLElement>('[data-square]')?.dataset.square as Square | undefined;
    if (!from) return;
    // 3D: a key on a square after a tap brings its ring back (the flat board's :focus-visible does the same).
    if (use3d && keyFocus !== from) setKeyFocus(from);
    // A turned 3D board: the arrows still go the way they point on screen.
    const next = nextFocus(from, use3d ? turnKey(event.key, view3d.azimuth) : event.key, fileOrder, rankOrder);
    if (next) {
      event.preventDefault();
      focusOn(next);
      return;
    }
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      // A held key repeats: one press is one tap. Otherwise the repeats would land on the
      // Confirm button or promotion choice the tap just opened, and choose for the player.
      if (event.repeat) return;
      // The same as a tap: pick up, move, capture, or use an armed ability.
      handleSquareClick(from);
      return;
    }
    if (event.key === 'Escape' && !choosing && (selected || legalMoves.length > 0)) {
      // A Quirk choice has its own Escape (cancelQuirk); this drops a picked-up piece,
      // and nothing else (an open match drawer stays open).
      event.preventDefault();
      event.stopPropagation();
      setSelected(null);
      setLegalMoves([]);
      setFakeMoves([]);
    }
  };
  const suppressClickUntil = useRef(0);
  const dragCleanup = useRef<(() => void) | null>(null);
  useEffect(() => () => dragCleanup.current?.(), []);
  const canDragFrom = (square: Square): boolean => {
    if (readOnly || state.status !== 'active' || pick || fakeBeat.current?.active) return false;
    if (controlColor && state.turn !== controlColor) return false;
    // A Quirk choice waits for a tap on a target, then Confirm: a drag would cancel it without a word.
    if (pendingSpoiler || pendingPromotion || pendingDrop || pendingQuirk || boardWideMode) return false;
    const piece = state.pieces.get(square);
    if (!piece || piece.color !== state.turn) return false;
    // A tap on Gerald's piece shoos him and costs the turn: never by accident.
    if (shouldForfeitTurnForGerald(piece, state.turn)) return false;
    if (touched && square !== touched.square) return false;
    // A highlighted own piece (a swap, or a flipped target) is a target, not a piece to lift.
    if (legalMoves.includes(square) && (square !== selected || flip)) return false;
    return true;
  };
  // An ability that does not enter its target (a throw, a pull) leaves the piece where it is.
  const stays = (!!abilityMode && getActiveAbility(state, abilityMode, state.turn)?.entersTarget === false) || boardWideMode !== null || pendingQuirk !== null;
  const dragCtx = useRef({ handleSquareClick, selected, legalMoves, squareViews, canDragFrom, flip, touchMove, stays, columns, rows });
  dragCtx.current = { handleSquareClick, selected, legalMoves, squareViews, canDragFrom, flip, touchMove, stays, columns, rows };

  const handleBoardPointerDown = useCallback((event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    if (dragCleanup.current) return; // one drag at a time; a second finger does nothing
    suppressClickUntil.current = 0;
    const el = boardRef.current;
    if (!el) return;
    // 3D: what the press picks up, pieces' pictures first (a tap picks the same); then the table, as the piece moves.
    const cell = picker3d.current ? picker3d.current.pickAt(event.clientX, event.clientY) : pickCell(el, event.clientX, event.clientY, dragCtx.current.columns, dragCtx.current.rows);
    const from = cell === null ? undefined : dragCtx.current.squareViews[cell]?.square;
    if (!from || !dragCtx.current.canDragFrom(from)) return;
    const drag = { id: event.pointerId, type: event.pointerType, x: event.clientX, y: event.clientY, at: Date.now(), active: false, startCell: cell };

    const onMove = (e: PointerEvent) => {
      if (e.pointerId !== drag.id) return;
      // A mouse let go outside the window sends no pointerup: end the drag here.
      if (drag.type === 'mouse' && e.buttons === 0) {
        finish(e, true);
        return;
      }
      if (!drag.active) {
        if (!passedThreshold(e.clientX - drag.x, e.clientY - drag.y, drag.type)) return;
        // MOD-B015: a finger held to read a piece and then slid off never touches it.
        if (drag.type !== 'mouse' && dragCtx.current.touchMove && Date.now() - drag.at >= 400) {
          stop();
          return;
        }
        drag.active = true;
        try {
          el.setPointerCapture(drag.id);
        } catch {
          // The pointer is already gone; pointerup or cancel ends the drag.
        }
        el.classList.add(styles.dragging);
        if (dragCtx.current.selected !== from) dragCtx.current.handleSquareClick(from);
      }
      e.preventDefault();
      const { columns: cols, rows: rowCount } = dragCtx.current;
      const at = pickScene(el, e.clientX, e.clientY, cols, rowCount);
      sceneRef.current?.dragPiece(from, at.x, at.y, pickCell(el, e.clientX, e.clientY, cols, rowCount));
    };
    // Belt and braces with touch-action: no page scroll or pull-to-refresh mid-drag.
    const onTouchMove = (e: TouchEvent) => {
      if (drag.active && e.cancelable) e.preventDefault();
    };
    const finish = (e: PointerEvent, cancelled: boolean) => {
      if (e.pointerId !== drag.id) return;
      stop();
      if (!drag.active) return;
      el.classList.remove(styles.dragging);
      const dropCell = cancelled ? null : pickCell(el, e.clientX, e.clientY, dragCtx.current.columns, dragCtx.current.rows);
      // Let go on the square it started from: the browser sends a click there,
      // which must not deselect the piece. Elsewhere no Square gets a click.
      if (dropCell !== null && dropCell === drag.startCell) suppressClickUntil.current = Date.now() + 350;
      drop(dropCell, true);
    };
    const drop = (dropCell: number | null, retry: boolean) => {
      const { selected: picked, legalMoves: targets, squareViews: views, handleSquareClick: click, flip: flipped, stays } = dragCtx.current;
      const to = dropCell === null ? undefined : views[dropCell]?.square;
      if (dropCell === null || !to || to === from) {
        sceneRef.current?.dropPiece(null);
        return;
      }
      // A quick flick can end before React has drawn the selection: try once more next frame.
      if (picked !== from && retry) {
        requestAnimationFrame(() => drop(dropCell, false));
        return;
      }
      if (picked === from && targets.includes(to)) {
        sentRef.current = false;
        click(to);
        // Only a move that went out, onto the drop square, stays there; anything
        // else (a fake dot, a refused move, a promotion choice) goes back home.
        sceneRef.current?.dropPiece(sentRef.current && !flipped && !stays ? dropCell : null);
      } else {
        sceneRef.current?.dropPiece(null);
        // Dropped on a square it cannot reach: it goes home with a small shake.
        // A piece with no moves (frozen) already shook when it was picked up.
        if (picked === from && targets.length > 0) sceneRef.current?.refuse(from, to);
      }
    };
    const onUp = (e: PointerEvent) => finish(e, false);
    const onCancel = (e: PointerEvent) => finish(e, true);
    const stop = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onCancel);
      window.removeEventListener('touchmove', onTouchMove);
      el.classList.remove(styles.dragging);
      dragCleanup.current = null;
    };
    window.addEventListener('pointermove', onMove, { passive: false });
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onCancel);
    window.addEventListener('touchmove', onTouchMove, { passive: false });
    dragCleanup.current = stop;
  }, []);
  const handleBoardClickCapture = useCallback((event: { stopPropagation: () => void; preventDefault: () => void }) => {
    if (Date.now() < suppressClickUntil.current) {
      suppressClickUntil.current = 0;
      event.stopPropagation();
      event.preventDefault();
    }
  }, []);

  const activeIds = state.activeModifiers.map(mod => mod.id);
  // Only what this player can see, so fog never gives away a hidden Egg.
  const legendViewer = {
    touchScreen: typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches === true,
    viewerModifierIds: viewerModifierIds(state, controlColor ?? state.turn),
    oldRules: oldRuleCards(state, activeIds),
    // Counted for the room too: the curse's opponent never sees that row, and its text
    // ("5 flipped moves left") is the one that has to fit.
    flippedMovesLeft: flippedMovesLeft(state, controlColor ?? state.turn),
  };
  const markerLegend = getMarkerLegend(activeIds, {
    ...legendViewer,
    eggOnBoard: squareViews.some(view => view.piece?.type === 'egg'),
    ventOpen: squareViews.some(view => view.ventOpen === true),
  });
  // Every row that can show in this match, whatever is on the board now (the legend's room).
  const legendRoom = getMarkerLegend(activeIds, legendViewer);
  // The layout follows the cards in play, not the rows showing now, so the
  // board keeps one size for the whole match.
  const hasLegend = getMarkerLegend(activeIds).length > 0;
  // Phones: a legend of more than two lines folds behind a "Key" button (first-time player audit, 8).
  const legendMeasure = useRef<HTMLDivElement>(null);
  const [legendTall, setLegendTall] = useState(false);
  const [legendOpen, setLegendOpen] = useState(false);
  const [compactKey, setCompactKey] = useState(false);
  // Before paint, so the legend never shows unfolded for a frame and then jumps to the Key button.
  // Runs after every render too: new legend rows are measured before paint, not a frame later by the observer.
  const checkLegend = () => {
    const el = legendMeasure.current;
    if (!el) return;
    const item = el.firstElementChild as HTMLElement | null;
    const measureStyle = getComputedStyle(el);
    setCompactKey(measureStyle.getPropertyValue('--compact-key').trim() === '1');
    const gap = parseFloat(measureStyle.rowGap) || 0;
    const phone = window.matchMedia?.(LEGEND_FOLD_QUERY)?.matches === true;
    setLegendTall(legendFolds(el.offsetHeight, item?.offsetHeight ?? 0, gap, phone));
  };
  useLayoutEffect(checkLegend);
  useLayoutEffect(() => {
    const el = legendMeasure.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const phone = window.matchMedia?.(LEGEND_FOLD_QUERY);
    const check = () => checkLegend();
    const ro = new ResizeObserver(check);
    ro.observe(el);
    phone?.addEventListener?.('change', check);
    return () => {
      ro.disconnect();
      phone?.removeEventListener?.('change', check);
    };
  }, [hasLegend]);
  const legendFolded = (legendTall || compactKey) && !legendOpen;
  const legendButton = hasLegend && (legendTall || compactKey) && (
    <button
      type="button"
      className={styles.legendToggle}
      aria-label={compactKey ? (legendOpen ? 'Hide key' : 'Key to board markers') : undefined}
      aria-expanded={legendOpen}
      onClick={() => setLegendOpen(open => !open)}
    >
      {compactKey ? (legendOpen ? 'Hide' : 'Key') : legendOpen
        ? 'Hide key'
        : markerLegend.length > 0
          ? `Key · ${markerLegend.length} marker${markerLegend.length === 1 ? '' : 's'}`
          : 'Key'}
    </button>
  );
  // Mythic boards: a decoration in a strip outside the frame. A Tower frame (bezel or garden rim) wins.
  const decor = frameLook ? undefined : boardTheme(skins.board).decor;

  return (
    <>
      <div
        className={['pc-board', 'on-dark', styles.frame, hasLegend ? styles.withLegend : '', abilityRoom ? styles.withAbilities : '', pendingQuirk && !readOnly ? styles.confirming : '', columns !== rows ? styles.wide : '', frameLook ? styles.clockFramed : '', frameLook === 'garden' || frameLook === 'gardenBoss' || frameLook === 'mirror' || frameLook === 'mirrorBoss' || frameLook === 'flock' ? styles.gardenFramed : '', frameLook === 'flockBoss' ? styles.perchFramed : '', decor === 'gerald' ? styles.decorGerald : '', decor === 'moon' ? styles.decorMoon : ''].filter(Boolean).join(' ')}
        style={{
          ...boardThemeStyle(skins.board),
          // Tower frames: dark walnut under the brass bezel (Tower 2), mossy green or her wooden bed (Tower 3), violet slate or the treaty baize (Tower 4), slate or Sanctum stone (Tower 5). Labels stay light on dark.
          ...(frameLook ? FRAME_COLOURS[frameLook === 'clock' || frameLook === 'clockBoss' ? 'clock' : frameLook] : {}),
          ...(use3d ? { '--board3d-hf': tiltBoxRatio(view3d.tilt) } : {}),
          ...(columns !== 8 || rows !== 8 ? { '--board-files': columns, '--board-ranks': rows } : {}),
        } as CSSProperties}
        data-board-shape={`${columns}x${rows}`}
      >
        {(frameLook === 'clock' || frameLook === 'clockBoss') && <ClockFrame look={frameLook} round={state.flags.fullMoveNumber} />}
        {(frameLook === 'garden' || frameLook === 'gardenBoss') && <GardenFrame look={frameLook} />}
        {(frameLook === 'mirror' || frameLook === 'mirrorBoss') && <MirrorFrame look={frameLook} />}
        {(frameLook === 'flock' || frameLook === 'flockBoss') && <FlockFrame look={frameLook} />}
        {decor && <BoardDecor decor={decor} />}
        {/* Top file labels */}
        {showCoordinates && !use3d && (
          <div className={styles.coordRowTop}>
            <div className={styles.coordCorner} />
            {fileOrder.map(f => (
              <div key={f} className={styles.coordLabel}>{f}</div>
            ))}
            <div className={styles.coordCorner} />
          </div>
        )}

        <div className={styles.middleRow}>
          {/* Left rank labels */}
          {showCoordinates && !use3d && (
            <div className={styles.coordCol}>
              {rankOrder.map(r => (
                <div key={r} className={styles.coordLabel}>{r}</div>
              ))}
            </div>
          )}

          {/* Board grid */}
          <div
            ref={boardRef}
            className={styles.board}
            data-board-grid
            data-board-waiting={(!use3d && !piecesDrawn) || undefined}
            data-board3d={use3d || undefined}
            data-board3d-tilted={(use3d && view3d.tilt > 0) || undefined}
            data-steep={(use3d && view3d.tilt >= 50) || undefined}
            data-board3d-focus={(use3d && focus3d !== undefined) || undefined}
            style={use3d && focus3d ? ({ '--board3d-files': focus3d.to - focus3d.from } as CSSProperties) : undefined}
            onPointerDown={event => {
              // A tap or click: the keyboard's ring goes, as the flat board's does (focus-visible).
              if (keyFocus) setKeyFocus(null);
              handleBoardPointerDown(event);
            }}
            onClickCapture={handleBoardClickCapture}
            onKeyDown={handleBoardKeyDown}
            // Keyboard focus landing on a square (Tab, or back from a dialog) becomes the tab stop.
            // A tap focuses its square too, but changes nothing here: the arrows start from the
            // focused square anyway, and a re-render of the whole board on every tap is wasted.
            onFocus={event => {
              const target = event.target as HTMLElement;
              const square = target.dataset?.square as Square | undefined;
              const shown = !!square && target.matches(':focus-visible');
              if (shown && square !== focusSquare) setFocusSquare(square);
              if (use3d) setKeyFocus(shown ? square : null);
            }}
            // Focus leaving the squares (to a button, or off the board): no ring on the 3D table.
            onBlur={event => {
              if (!keyFocus) return;
              const next = event.relatedTarget as HTMLElement | null;
              if (!next?.dataset?.square || !boardRef.current?.contains(next)) setKeyFocus(null);
            }}
            // An application: screen readers (NVDA, JAWS) hand the arrow keys to the board.
            role={readOnly ? undefined : 'application'}
            aria-label={readOnly ? undefined : 'Board. Arrow keys move between squares, Enter or Space picks up or moves, Escape puts back.'}
          >
            <BoardEffects board={boardRef} update={{
              gameId: state.id,
              plies,
              events: state.eventHistory,
              cards: activeIds,
              last: effectMove,
              active: state.status === 'active',
              inCheck: whiteInCheck || blackInCheck,
              silent,
              hidden: event => isHistoryBlackout(state, controlColor ?? state.turn) && event.modifierId !== MODIFIER_IDS.fiftyFirstMoves,
              visible: square => squareViews.some(v => v.square === square && !v.isHidden && (!state.pieces.has(square) || !!v.piece)),
            }} />
            {notice && (
              <div key={notice} className={styles.notice} data-event={noticeIsEvent ? '' : undefined} role="status">{notice}</div>
            )}
            {recalcKey > 0 && (
              <div key={recalcKey} className={styles.recalcFlash} role="status">RECALCULATING…</div>
            )}
            {use3d && (
              <span aria-hidden="true" className={styles.cameraRoom}>
                <span ref={cameraRoom} />
              </span>
            )}
            {pendingSpoiler && (
              <div
                ref={spoilerBarRef}
                className={styles.spoilerBar}
                role="status"
                data-place={spoilerPlace?.spot.place ?? 'below'}
                style={spoilerPlace ? ({
                  '--spoiler-below': `${spoilerPlace.gaps.below}px`,
                  '--spoiler-left': `${spoilerPlace.gaps.left}px`,
                  '--spoiler-right': `${spoilerPlace.gaps.right}px`,
                  '--spoiler-width': `${spoilerPlace.spot.width ?? 220}px`,
                  '--spoiler-shift': `${Math.round(spoilerPlace.shift)}px`,
                  '--spoiler-max': `${Math.round(spoilerPlace.maxW)}px`,
                } as CSSProperties) : undefined}
              >
                <span>Spoiler Alert: tap the piece you will move next.</span>
                <button type="button" className={styles.spoilerCancel} onClick={() => setPendingSpoiler(null)}>Cancel</button>
              </div>
            )}
            {pieceMovedFlash && (
              <div className={styles.pieceMovedFlash} role="status">A PIECE MOVED</div>
            )}
            <Suspense fallback={null}>
              {use3d ? (
                <Board3D
                  showCoordinates={showCoordinates}
                  key={`3d-${columns}x${rows}`}
                  views={squareViews}
                  keyFocus={keyFocusCell}
                  files={columns}
                  ranks={rows}
                  onScene={handleScene}
                  skins={skins}
                  looks={looks}
                  view={view3d}
                  tilts={tilts3d}
                  onViewChange={setView3d}
                  orientation={orientation}
                  gameId={state.id}
                  ply={state.turnNumber}
                  picker={picker3d}
                  arrows={arrows}
                  onHold={setHeld3d}
                  holdable={cell => {
                    // As on the flat board: a square with something to read (its label lists it), or an own piece under touch-move.
                    const sq = dragCtx.current.squareViews[cell]?.square;
                    if (!sq) return false;
                    const label = boardRef.current?.querySelector(`[data-square="${sq}"]`)?.getAttribute('aria-label') ?? '';
                    return label.includes(',') || (touchMove && state.pieces.get(sq)?.color === state.turn);
                  }}
                  onUnavailable={() => setNo3d(true)}
                  focus={focus3d}
                  onTap={cell => {
                    const sq = dragCtx.current.squareViews[cell]?.square;
                    if (sq) dragCtx.current.handleSquareClick(sq);
                  }}
                />
              ) : (
                <PhaserBoard key={`${columns}x${rows}`} views={squareViews} files={columns} ranks={rows} onScene={handleScene} skins={skins} looks={looks} onReady={handlePiecesReady} />
              )}
            </Suspense>
            {!use3d && !placeholderGone && <PlaceholderPieces views={squareViews} skins={skins} />}
            {phosphorScreen(skins) && <i className={styles.scanlines} aria-hidden="true" />}
            {squareViews.map((view, index) => (
              <SquareComponent
                key={view.square}
                {...view}
                tooltipOpen={use3d ? held3d === index : undefined}
                holdNeverTaps={touchMove && state.pieces.get(view.square)?.color === state.turn}
                readOnly={readOnly}
                grab={canDragFrom(view.square)}
                tabStop={view.square === tabStop}
                me={controlColor ?? state.turn}
                onClick={handleSquareClick}
              />
            ))}
            {!use3d && arrows && arrows.length > 0 && columns === 8 && rows === 8 && <ArrowLayer arrows={arrows} files={fileOrder} ranks={rankOrder} />}
          </div>

          {/* Right rank labels */}
          {showCoordinates && !use3d && (
            <div className={styles.coordCol}>
              {rankOrder.map(r => (
                <div key={r} className={styles.coordLabel}>{r}</div>
              ))}
            </div>
          )}
        </div>

        {/* Bottom file labels */}
        {showCoordinates && !use3d && (
          <div className={styles.coordRowBottom}>
            <div className={styles.coordCorner} />
            {fileOrder.map(f => (
              <div key={f} className={styles.coordLabel}>{f}</div>
            ))}
            <div className={styles.coordCorner} />
          </div>
        )}

        {use3d && (
          <div className={styles.view3dBar} role="group" aria-label="3D board view">
            {tilts3d.map(t => (
              <button key={t} type="button" aria-pressed={view3d.tilt === t} onClick={() => { if (view3d.tilt !== t) playChime('tilt'); setView3d(v => ({ ...v, tilt: t })); }}>
                {t === 0 ? 'Flat' : `${t}°`}
              </button>
            ))}
            {legendButton}
            <span className={styles.view3dHint}>Drag around the board to turn it</span>
          </div>
        )}
        {state.streak && (
          <StreakHud
            slot={streakSlot}
            key={state.id}
            state={state}
            viewerKey={mySeat ?? controlColor ?? null}
            viewerColor={controlColor ?? state.turn}
            actorKey={mySeat ?? controlColor ?? moverKey(state)}
            readOnly={readOnly}
            silent={silent}
            onPayoff={() => {
              // The payoff is played from your own King; game-core checks the rest.
              const king = [...state.pieces.values()].find(p => p.color === state.turn && (p.type === 'king' || p.isRealKing) && (!mySeat || p.seat === mySeat));
              if (!king) return;
              markOwnSound({ from: king.square, to: king.square });
              sendMove({ from: king.square, to: king.square, playerColor: state.turn, nuke: true });
            }}
          />
        )}

        {hasAbilityCards && !readOnly && !pick && pendingQuirk && (
          <div className={`${styles.abilityBar} ${styles.confirmBar}`} role="group" aria-label="Confirm your choice">
            <span className={styles.confirmText} aria-live="polite">{pendingQuirk.text}</span>
            <button
              type="button"
              ref={confirmRef}
              className={`${styles.abilityButton} ${styles.confirmButton} ${styles.confirmPrimary}`}
              onClick={() => {
                const { move } = pendingQuirk;
                cancelQuirk();
                markOwnSound(move);
                playMove();
                commitMove(move);
              }}
            >
              Confirm
            </button>
            <button type="button" className={`${styles.abilityButton} ${styles.confirmButton}`} onClick={cancelQuirk}>
              Cancel
            </button>
          </div>
        )}

        {hasAbilityCards && !readOnly && !pick && !pendingQuirk && (
          <div className={styles.abilityBar} aria-label="Abilities">
            {boardWide.map(({ modifierId, from }) => {
              const option = getAbilityOptions(state, from).find(o => o.modifierId === modifierId);
              if (!option) return null;
              const ready = option.targets.length > 0;
              const armed = boardWideMode?.modifierId === modifierId;
              return (
                <button
                  key={`wide-${modifierId}`}
                  type="button"
                  className={`${styles.abilityButton} ${armed ? styles.abilityArmed : ''}`}
                  disabled={!ready}
                  aria-pressed={armed}
                  title={option.hint}
                  onClick={() => toggleBoardWide(modifierId, from)}
                >
                  <ModifierIcon id={modifierId} size={20} className={styles.abilityIcon} />
                  {armed ? `Cancel ${option.label}` : option.label}
                  <span className={styles.abilityState}>
                    {armed ? 'pick a square' : ready ? option.status ?? 'ready' : state.turn === abilitySide ? option.status ?? 'no target' : 'on your turn'}
                  </span>
                </button>
              );
            })}
            {tempoTokens > 0 && (
              <button
                type="button"
                className={`${styles.abilityButton} ${extraMode ? styles.abilityArmed : ''}`}
                disabled={state.turn !== abilitySide}
                aria-pressed={extraMode}
                title="Spend a tempo token: your next move does not end your turn. It cannot give check."
                onClick={() => setExtraMode(on => !on)}
              >
                {extraMode ? 'Cancel extra move' : 'Extra move'}
                <span className={styles.abilityState}>
                  {extraMode ? 'make your move' : `${tempoTokens} token${tempoTokens === 1 ? '' : 's'}`}
                </span>
              </button>
            )}
            {ownsCtrlZ && (
              <button
                type="button"
                className={`${styles.abilityButton} ${undoArmed ? styles.abilityArmed : ''}`}
                disabled={!ctrlZReady}
                aria-pressed={undoArmed}
                title="Once per match: undo the last round (your last move and the reply), then move again."
                onClick={() => {
                  if (!undoArmed) {
                    setUndoArmed(true);
                    return;
                  }
                  setUndoArmed(false);
                  if (onUndo) onUndo();
                  else onStateChange?.(ctrlZ(state));
                }}
              >
                <ModifierIcon id={MODIFIER_IDS.ctrlZ} size={20} className={styles.abilityIcon} />
                {undoArmed ? 'Tap again to undo' : 'Ctrl+Z'}
                <span className={styles.abilityState}>
                  {ctrlZUsed
                    ? 'used'
                    : ctrlZReady
                      ? undoArmed ? 'last round goes back' : 'once per match'
                      : state.turn === abilitySide ? (ctrlZBlocker(state) ?? '').replace(/^Nothing to undo yet: /, '') : 'on your turn'}
                </span>
              </button>
            )}
            {abilityOptions.length === 0 ? (!hasPieceAbilities && !tempoTokens ? null : (
              <span className={styles.abilityHint}>
                {selected ? 'This piece has no ability.' : quirkPieceChoice ? `${quirkPieceChoice}: select a piece to use it.` : 'Select a piece to see its ability.'}
              </span>
            )) : (
              abilityOptions.map(option => {
                const ready = option.cooldownLeft === 0 && option.targets.length > 0;
                const armed = abilityMode === option.modifierId;
                return (
                  <button
                    key={option.modifierId}
                    type="button"
                    className={`${styles.abilityButton} ${armed ? styles.abilityArmed : ''}`}
                    disabled={!ready}
                    aria-pressed={armed}
                    title={option.hint}
                    onClick={() => toggleAbility(option.modifierId)}
                  >
                    <ModifierIcon id={option.modifierId} size={20} className={styles.abilityIcon} />
                    {armed ? `Cancel ${option.label}` : option.label}
                    <span className={styles.abilityState}>
                      {option.cooldownLeft > 0
                        ? `ready in ${option.cooldownLeft}`
                        : option.targets.length === 0
                          ? option.status ?? 'no target'
                          : armed
                            ? 'pick a target'
                            : option.status ?? 'ready'}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        )}

        {hasLegend && (
          <div className={styles.legend} aria-label="Board markers" data-board-legend data-legend-folded={legendFolded ? '' : undefined}>
            {!use3d && legendButton}
            {!legendFolded && (
              <>
                <div className={styles.legendRows}>
                  {markerLegend.map(entry => <LegendItem key={entry.label} entry={entry} />)}
                </div>
                {/* Every row this match can show, invisible in the same cell, so the legend is as
                    tall as it will ever get and a row that appears later (an open vent) moves nothing. */}
                {legendRoom.length > markerLegend.length && (
                  <div className={styles.legendGhost} aria-hidden="true" data-legend-ghost>
                    {legendRoom.map(entry => <LegendItem key={entry.label} entry={entry} />)}
                  </div>
                )}
              </>
            )}
            {/* Measures the full legend at this width, folded or not, to decide whether it folds. */}
            <div ref={legendMeasure} className={styles.legendMeasure} aria-hidden="true">
              {legendRoom.map(entry => <LegendItem key={entry.label} entry={entry} />)}
            </div>
          </div>
        )}
      </div>

      {/* Promotion modal — rendered outside the board frame so it overlays everything */}
      {pendingDrop && (
        <PromotionModal
          color={state.turn}
          pieceSet={sideSkinFor(skins, state.turn, mySeat ?? undefined).pieces}
          setFor={type => pieceSetFor(sideSkinFor(skins, state.turn, mySeat ?? undefined), type)}
          heading="Buy Back"
          allowed={pendingDrop.choices}
          onChoose={handleDropChoice}
          onCancel={() => handleDropChoice(null)}
        />
      )}

      {pendingPromotion && (
        <PromotionModal
          color={state.turn}
          pieceSet={sideSkinFor(skins, state.turn, mySeat ?? undefined).pieces}
          setFor={type => pieceSetFor(sideSkinFor(skins, state.turn, mySeat ?? undefined), type)}
          allowed={getValidPromotionTypes(state, pendingPromotion.from, pendingPromotion.to)}
          onChoose={handlePromotionChoice}
          reviveOffer={canRevive?.(pendingPromotion.from, pendingPromotion.to) ?? false}
        />
      )}
    </>
  );
}

function LegendItem({ entry }: { entry: MarkerLegendEntry }) {
  return (
    <span className={styles.legendItem}>
      {entry.mark === 'G' ? (
        <img src={SPRITES.gerald} alt="" className={styles.legendSprite} />
      ) : (
        <span className={styles.legendMark}>{entry.mark}</span>
      )}
      {entry.label}
    </span>
  );
}
