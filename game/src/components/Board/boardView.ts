import type { Color, GameState, Piece, PieceType, Square, TileEffectType } from '@pigeon-chess/game-core';
import { getBlindSpot, getConfession, getLavaPreview, getRespawnPreview, getTaxDayPawn, sneezeIn, isBandersnatchActive, getCrownOrders, getShownType, getSusPieces, getSmokeSquares, getSurveillanceSquare, getPigeonHops, getVisibleSquares, getFootprints, getFlashlightSquares, getForecast, getHiddenPieceIds, getOwnCups, isCup, getTells, getInfectedReach, getNoFlySquares, getQuietZoneSquares, isFrozenZoneSquare, getFlowArrows, getRoomba, getQuakeArrows, getMineClues, isLightsOut, getSpoilerMarks, isMasked, isMasqueradeOn, isFrozen, getGroundskeeperView, houseRuleViews, houseSide, MODIFIER_IDS, boardShape, FILE_LETTERS, rulesVersion, type Flow } from '@pigeon-chess/game-core';

/**
 * A House Rule's mark on a square or piece (story-run-shop.md section 2.3):
 * which rule, so the board draws that rule's own telegraph, and the enemy's
 * colour, so the mark is drawn in it. `rounds`: an announced effect's rounds to go.
 */
export interface HouseMark {
  rule: string;
  enemy: Color;
  rounds?: number;
}

/** The board's files and ranks as letters and numbers, a and 1 first. */
export function boardAxes(state: GameState): { files: string[]; ranks: string[] } {
  const shape = boardShape(state);
  return {
    files: FILE_LETTERS.slice(0, shape.files).split(''),
    ranks: Array.from({ length: shape.ranks }, (_, r) => String(r + 1)),
  };
}

/** A one-off flash on a square where a modifier just struck. */
export interface SquareBurst {
  /** Changes for each new event, so the animation replays. */
  key: string;
  kind: 'lava' | 'berserker' | 'storm' | 'infection' | 'freeze' | 'splash' | 'blast' | 'flock' | 'smoke' | 'quake' | 'yeet' | 'event';
  /** YEET: on the landing square, the square the piece was shoved from, and the side that shoved it. */
  from?: Square;
  color?: Color;
}

/**
 * A one-off motion for a chess moment on this square: check or mate on the
 * King, a promotion, the rook of a castle, or the pawn taken en passant.
 * The key changes each move, so a redraw never replays it.
 */
export interface SquareCue {
  key: string;
  kind: 'check' | 'mate' | 'promote' | 'castle' | 'enPassant';
  /** En passant: the square the capturing pawn landed on, so the board can link the two. */
  link?: Square;
}

/**
 * Everything the board needs to draw one square. The Phaser board draws from
 * this and the click squares read it, so game rules never live in a renderer.
 */
export interface SquareView {
  square: Square;
  isLight: boolean;
  piece: Piece | undefined;
  isSelected: boolean;
  isLegalTarget: boolean;
  /** The selected piece here has no legal square to go to (whether or not the dots are shown). */
  isStuck?: boolean;
  isInCheck: boolean;
  isLastMove: boolean;
  tileEffects: TileEffectType[];
  isFrozenZone: boolean;
  /** 2v1: the piece here is frozen (its friend is out). */
  frozenPiece?: boolean;
  isSwamp: boolean;
  /** MOD-A001: how far the slowed piece here may still move. */
  infectedReach?: number;
  /** MOD-B004: the side whose heavy King is ordered to this square. */
  crownOrder?: 'white' | 'black';
  /** MOD-E001: the side whose Pigeon will hop to this square. */
  pigeonHop?: 'white' | 'black';
  /** MOD-E001 is in play for this Pigeon's side, so it hops on its own every few rounds. */
  pigeonsHop?: boolean;
  /**
   * MOD-E004/E009/E010 on rules version 1 (an old replay): this Chancellor,
   * Amazon or Archbishop's knight jump still captures. Unset: it lands only on an empty square.
   */
  capturingJump?: boolean;
  isShaft: boolean;
  /** MOD-A003: a used vent, open to both sides. Landing here vents the piece to the opposite square. */
  ventOpen?: boolean;
  /** MOD-A016: Gerald's statue stands here. */
  statue?: boolean;
  /** Not part of this board's shape (puzzles). */
  isClosed: boolean;
  storm?: 'warning' | 'active';
  quietZone?: 'white' | 'black';
  noFlyZone?: 'white' | 'black';
  burst?: SquareBurst;
  cue?: SquareCue;
  /** Fog of war: the viewer cannot see this square, so enemy pieces here are not shown. */
  isHidden?: boolean;
  /** Known Unknowns: this square is in the viewer's own Blind Spot. */
  blindSpot?: boolean;
  /** Big Beak Is Watching: the Surveillance Square. */
  surveillance?: boolean;
  /** What's In The Cloud, Bro: smoke here, made by this side. */
  smoke?: 'white' | 'black';
  /** Sus: the viewer's own disguised piece, and what the opponent sees. */
  susAs?: PieceType;
  /** Masquerade: this piece is drawn as a mask (both sides, all but the Kings). */
  masked?: boolean;
  /** Shell Game: 'enemy' when the viewer sees this piece as a cup, 'own' on the viewer's own cups. */
  cup?: 'enemy' | 'own';
  /** Invisibility Cloak, Camouflage: the viewer's own piece that the opponent cannot see. */
  unseen?: boolean;
  /** I'm Literally Right Here: the viewer's own Ghost, drawn faded. */
  ghost?: boolean;
  /** Forgive Me: 'piece' on the confessing piece, 'target' on its declared square. */
  confession?: 'piece' | 'target';
  /** The Floor Is Lava: lava moves here at the next rotation. */
  lavaNext?: boolean;
  /** Footprints: an enemy piece left this square into the fog. */
  footprint?: boolean;
  /** Flashlight: the viewer is lighting this square. */
  lit?: boolean;
  /** Crystal Ball: a timed event lands here within 2 rounds. */
  forecast?: { title: string; rounds: number };
  /** Tells: this enemy piece's ability is ready (0) or this many turns away. */
  tell?: number;
  /** Death And Taxes: the tax office takes this pawn after this move. */
  taxed?: boolean;
  /** Story Napkins: T tied (Shoelace Tie), C covered (Umbrella), + pepped (Pep Talk). */
  napkinMark?: string;
  /** Story House Rules: Crayon Wall's crayon squares, Imaginary Friend's ghost pawn (void squares for both sides). */
  houseBarrier?: 'crayon' | 'ghost';
  /** Story House Rules: a square marked by an announced or running House Rule (its own telegraph). */
  houseSquare?: HouseMark;
  /** Story House Rules: the piece here is marked by a House Rule (its own telegraph: a sash, a frost ring...). */
  housePiece?: HouseMark;
  /** Respawn: a pawn comes back here at the start of next round. */
  respawnNext?: boolean;
  /** The Birds: a flock sits here, or lands here next round. */
  flock?: 'warning' | 'active';
  /** Thinking With Portals: a portal sits here. */
  portal?: 'blue' | 'orange';
  /** Tide Goes In: water here now, or next round. */
  tide?: 'warning' | 'active';
  /** Bless You: this slider's side sneezes after this many more rook, bishop or queen moves (1 = the next one). */
  sneezeIn?: number;
  /** Crop Circles: a circle here now, or next round. */
  cropCircle?: 'warning' | 'active';
  /** Shake It Off: the next quake moves this piece this way, on screen (dx right, dy down). */
  quake?: { dx: number; dy: number };
  /** Minesweeper: how many mines touch this square. */
  mineClue?: number;
  /** Let It Go: ice. */
  ice?: boolean;
  /** Dirt Hut: a wall built by this side stands here. */
  wall?: 'white' | 'black';
  /** The Groundskeeper (Tower 3): a hedge stands here; it wilts in this many rounds. */
  hedge?: number;
  /** The Groundskeeper: a Fairy Ring here now, or coming in this many rounds. */
  fairyRing?: { active: boolean; rounds: number };
  /** The Groundskeeper: a seedling here grows in this many rounds; 'planned' before it is planted. */
  seedling?: number | 'planned';
  /** The Groundskeeper: compost here (a piece that enters must stop; a knight misses a move). */
  compost?: boolean;
  /** Conveyor belts and other one-way squares: the way pieces go here, on screen. */
  flow?: ScreenFlow[];
  /** The Roomba is here, heading this way on screen. */
  roomba?: ScreenFlow;
  /** Spoiler Alert: this side marked this piece to move next. */
  spoiler?: 'white' | 'black';
  /** Bandersnatch Protocol: the mirror axis runs along this edge of a d-file square. */
  mirrorEdge?: 'left' | 'right';
  /** 2v1 (#313): whose piece this is, A or B, and whether it is the viewer's own. */
  seatBadge?: { seat: 'A' | 'B'; mine: boolean };
}

export type ScreenFlow = 'up' | 'down' | 'left' | 'right';

const SCREEN_FLOW: Record<'white' | 'black', Record<Flow, ScreenFlow>> = {
  white: { north: 'up', south: 'down', east: 'right', west: 'left' },
  black: { north: 'down', south: 'up', east: 'left', west: 'right' },
};

export interface BoardViewInput {
  state: GameState;
  orientation: 'white' | 'black';
  selected: Square | null;
  legalMoves: Square[];
  showLegalMoves: boolean;
  checkSquare: Square | null;
  lastFrom?: Square;
  lastTo?: Square;
  bursts: Map<Square, SquareBurst>;
  /** Chess moments to animate (check, mate, promotion, castling, en passant). */
  cues?: Map<Square, SquareCue>;
  /** Whose eyes the board is drawn through, for fog cards. */
  viewer?: Color;
  /** 2v1 (#313): the viewer's seat, so each friend's pieces wear their letter. */
  mySeat?: 'A' | 'B' | null;
}

/** MOD-E009: a Sus piece shown as a queen wears the Amazon badge (♞) when its side has an Amazon, so the badge never gives the disguise away. */
function hasAmazon(state: GameState, color: Color): boolean {
  for (const piece of state.pieces.values()) {
    if (piece.color === color && piece.type === 'queen' && piece.isAmazon) return true;
  }
  return false;
}

/**
 * What the viewer sees on a square: a mask, a cup, or the piece's (shown) type.
 * Sus already swaps the type in buildSquareViews.
 */
export function shownLook(view: Pick<SquareView, 'piece' | 'masked' | 'cup'>): PieceType | 'mask' | 'cup' | null {
  if (!view.piece) return null;
  return view.masked ? 'mask' : view.cup === 'enemy' ? 'cup' : view.piece.type;
}

/**
 * A piece hops only when the viewer sees a Pigeon. A cup or mask that is really a
 * Pigeon slides like what it looks like, so the hop never gives it away.
 */
export function movesWithHop(view: Pick<SquareView, 'piece' | 'masked' | 'cup'>): boolean {
  return shownLook(view) === 'pigeon';
}

/** Story Napkin badges by Napkin id (same marks as the Napkin tray's key). */
export const NAPKIN_MARK: Record<string, string> = { 'napkin:shoelace-tie': 'T', 'napkin:umbrella': 'C', 'napkin:pep-talk': '+' };

/** Every square in screen order: top-left first, row by row (64 on a standard board). */
export function buildSquareViews(input: BoardViewInput): SquareView[] {
  const { state, orientation, selected, legalMoves, showLegalMoves, checkSquare, lastFrom, lastTo, bursts, cues, viewer, mySeat } = input;
  const visible = viewer ? getVisibleSquares(state, viewer) : null;
  const flows = getFlowArrows(state);
  const toScreen = (flow: Flow): ScreenFlow => SCREEN_FLOW[orientation][flow];
  const roomba = getRoomba(state);
  // The Groundskeeper's row: planned, seedlings, hedges or compost.
  const keeperRow = getGroundskeeperView(state)?.row ?? null;
  const keeperSquares = new Set<string>(keeperRow?.squares ?? []);
  const keeperRing = getGroundskeeperView(state)?.ring ?? null;
  const mineClues = new Map(getMineClues(state, viewer ?? null).map(c => [c.square, c.count]));
  const sign = orientation === 'white' ? 1 : -1;
  const quakes = new Map(getQuakeArrows(state, viewer ?? null).map(a => [a.square, { dx: a.df * sign, dy: -a.dr * sign }]));
  const winterActive = state.activeModifiers.some(mod => mod.id === MODIFIER_IDS.winterIsComing);
  const quietZones = getQuietZoneSquares(state);
  const noFlySquares = getNoFlySquares(state);
  const crownOrders = getCrownOrders(state);
  const pigeonHops = getPigeonHops(state, viewer ?? undefined);
  // Hatoful Gambit only moves the Pigeons of the side it belongs to (or both, if shared).
  const pigeonsHopFor = (color: Color) =>
    state.activeModifiers.some(
      mod => mod.id === MODIFIER_IDS.hatofulGambit && (mod.sourceColor == null || mod.sourceColor === color),
    );
  // Rules version 1 (old replays): the knight jump of these pieces still captures.
  const capturingJump = (shown: Piece | undefined) => {
    if (!shown) return false;
    if (shown.type === 'chancellor') return rulesVersion(state, MODIFIER_IDS.chancellor) < 2;
    if (shown.type === 'archbishop') return rulesVersion(state, MODIFIER_IDS.holyKnight) < 2;
    if (shown.type === 'queen' && shown.isAmazon) return rulesVersion(state, MODIFIER_IDS.slayQueen) < 2;
    return false;
  };
  const blindSpot = new Set(viewer ? getBlindSpot(state, viewer) : []);
  const eye = getSurveillanceSquare(state);
  const smoke = getSmokeSquares(state);
  const lavaNext = new Set(getLavaPreview(state));
  const footprints = new Set(viewer ? getFootprints(state, viewer) : []);
  const lit = new Set(viewer ? getFlashlightSquares(state, viewer) : []);
  const forecast = viewer ? getForecast(state, viewer) : new Map();
  const tells = viewer ? getTells(state, viewer) : new Map<Square, number>();
  const taxed = getTaxDayPawn(state);
  const houseMarks = houseRuleViews(state).filter(v => v.status === 'announced' || v.status === 'active' || v.status === 'passive');
  const houseSquares = new Map<string, HouseMark>();
  const housePieces = new Map<string, HouseMark>();
  for (const v of houseMarks) {
    // The rule rides on the enemy's side: its marks take the enemy's colour.
    const enemy: Color = houseSide(state, v.id);
    const mark: HouseMark = { rule: v.id, enemy, ...(v.status === 'announced' && v.inRounds ? { rounds: v.inRounds } : {}) };
    for (const sq of v.squares ?? []) if (!houseSquares.has(sq)) houseSquares.set(sq, mark);
    for (const id of v.pieceIds ?? []) if (!housePieces.has(id)) housePieces.set(id, mark);
  }
  const napkinMarks = new Map((state.napkins?.effects ?? []).filter(e => e.pieceId && NAPKIN_MARK[e.id]).map(e => [e.pieceId!, NAPKIN_MARK[e.id]]));
  const respawnNext = new Set(getRespawnPreview(state));
  const sneezes = { white: sneezeIn(state, 'white'), black: sneezeIn(state, 'black') };
  const ownSus = new Map((viewer ? getSusPieces(state, viewer) : []).map(d => [d.pieceId, d.shownAs]));
  // Hidden pieces: enemy pieces the viewer cannot see, and the viewer's own the opponent cannot.
  const hiddenEnemies = viewer ? getHiddenPieceIds(state, viewer) : new Set<string>();
  const rawConfession = getConfession(state);
  // A confessing piece the viewer cannot see shows no confession.
  const confession = rawConfession && viewer && [...state.pieces.values()].some(p => p.square === rawConfession.square && hiddenEnemies.has(p.id)) ? null : rawConfession;
  const ownCups = new Set(viewer ? getOwnCups(state, viewer) : []);
  const ownUnseen = viewer ? getHiddenPieceIds(state, viewer === 'white' ? 'black' : 'white') : new Set<string>();
  // Jump Scare: in the dark round the viewer's own pieces are hidden too, all but the King (tapping still works).
  const lightsOut = viewer ? isLightsOut(state) : false;
  const spoilers = new Map(getSpoilerMarks(state, viewer ?? null).map(mark => [mark.square, mark.color]));
  const mirrorEdge = isBandersnatchActive(state) ? (orientation === 'white' ? 'right' : 'left') : null;
  const { files: FILES, ranks: RANKS } = boardAxes(state);
  const rankOrder = orientation === 'white' ? [...RANKS].reverse() : [...RANKS];
  const fileOrder = orientation === 'white' ? [...FILES] : [...FILES].reverse();

  const views: SquareView[] = [];
  for (const rank of rankOrder) {
    for (const file of fileOrder) {
      const square = `${file}${rank}` as Square;
      const tile = state.tiles.get(square);
      const storm = tile?.storm;
      const hidden = visible !== null && !visible.has(square);
      const onSquare = state.pieces.get(square);
      const ownInDark = lightsOut && !!onSquare && onSquare.color === viewer && onSquare.type !== 'king' && !onSquare.isRealKing;
      const real = hidden || ownInDark || (onSquare && hiddenEnemies.has(onSquare.id)) ? undefined : onSquare;
      // Sus: the opponent's disguised piece is drawn as its fake type.
      const shownType = real && viewer ? getShownType(state, real, viewer) : real?.type;
      const piece = real && shownType !== real.type
        ? { ...real, type: shownType!, isAmazon: shownType === 'queen' && hasAmazon(state, real.color), isDoubting: false }
        : real;
      views.push({
        square,
        isLight: (FILES.indexOf(file) + RANKS.indexOf(rank)) % 2 !== 0,
        piece,
        isSelected: selected === square,
        ...(selected === square && legalMoves.length === 0 ? { isStuck: true } : {}),
        isLegalTarget: showLegalMoves && legalMoves.includes(square),
        isInCheck: checkSquare === square,
        isLastMove: !hidden && (square === lastFrom || square === lastTo),
        tileEffects: tile?.effects.map(effect => effect.type) ?? [],
        isFrozenZone: winterActive && isFrozenZoneSquare(square),
        frozenPiece: real ? isFrozen(state, real) : false,
        isSwamp: tile?.isSwamp === true,
        // Badges that belong to a piece show only with the piece: not under fog, not on a piece the
        // dark round (Jump Scare) or a Hidden card keeps out of sight.
        // The reach reads the type the viewer is shown (a Sus disguise), and a cup or a mask, which
        // could be anything, shows none, so the badge never gives a disguise away.
        infectedReach: real && !(viewer && isCup(state, real, viewer)) && !(isMasked(state, real) && (!viewer || real.color !== viewer))
          ? getInfectedReach(state, square, shownType) ?? undefined
          : undefined,
        crownOrder: crownOrders.get(square),
        pigeonHop: pigeonHops.get(square),
        ...(piece?.type === 'pigeon' && pigeonsHopFor(piece.color) ? { pigeonsHop: true } : {}),
        ...(capturingJump(piece) ? { capturingJump: true } : {}),
        isShaft: tile?.isVoid === true && !storm && !tile.isClosed && !tile.statue && !tile.barrier,
        ...(tile?.ventOpen ? { ventOpen: true } : {}),
        ...(tile?.barrier?.kind === 'wall' && tile.barrier.owner ? { wall: tile.barrier.owner } : {}),
        ...(tile?.barrier?.kind === 'flock' ? { flock: 'active' as const } : tile?.flockWarning ? { flock: 'warning' as const } : {}),
        ...(tile?.barrier?.kind === 'hedge' ? { hedge: keeperRow?.stage === 'hedge' ? keeperRow.roundsLeft : 1 } : {}),
        ...(keeperRow && keeperSquares.has(square) && keeperRow.stage === 'seedling' ? { seedling: keeperRow.roundsLeft } : {}),
        ...(keeperRow && keeperSquares.has(square) && keeperRow.stage === 'planned' ? { seedling: 'planned' as const } : {}),
        ...(keeperRow && keeperSquares.has(square) && keeperRow.stage === 'compost' ? { compost: true } : {}),
        ...(tile?.statue ? { statue: true } : {}),
        ...(tile?.portal ? { portal: tile.portal } : {}),
        ...(tile?.tide ? { tide: tile.tide } : {}),
        ...(keeperRing?.squares.includes(square)
          ? { fairyRing: { active: keeperRing.stage === 'active', rounds: keeperRing.roundsLeft } }
          : tile?.cropCircle ? { cropCircle: tile.cropCircle } : {}),
        ...(tile?.ice ? { ice: true } : {}),
        ...(mineClues.has(square) ? { mineClue: mineClues.get(square)! } : {}),
        ...(quakes.has(square) ? { quake: quakes.get(square)! } : {}),
        ...(roomba?.square === square ? { roomba: toScreen(roomba.heading) } : {}),
        ...(flows.has(square) ? { flow: flows.get(square)!.map(toScreen) } : {}),
        // Bless You: badges go on the pieces as the viewer sees them (Sus). The count itself follows real
        // moves, which Sus already says can show a disguise through how the piece moves.
        ...(piece && ['rook', 'bishop', 'queen'].includes(piece.type) && sneezes[piece.color] != null ? { sneezeIn: sneezes[piece.color]! } : {}),
        isClosed: tile?.isClosed === true,
        storm,
        quietZone: quietZones.get(square),
        noFlyZone: noFlySquares.get(square),
        burst: hidden ? undefined : bursts.get(square),
        ...(!hidden && cues?.has(square) ? { cue: cues.get(square)! } : {}),
        ...(hidden ? { isHidden: true } : {}),
        ...(blindSpot.has(square) ? { blindSpot: true } : {}),
        ...(eye === square ? { surveillance: true } : {}),
        ...(smoke.has(square) ? { smoke: smoke.get(square) } : {}),
        ...(lavaNext.has(square) ? { lavaNext: true } : {}),
        ...(footprints.has(square) ? { footprint: true } : {}),
        ...(lit.has(square) ? { lit: true } : {}),
        ...(forecast.has(square) ? { forecast: forecast.get(square) } : {}),
        ...(tells.has(square) ? { tell: tells.get(square) } : {}),
        ...(real && taxed === square ? { taxed: true } : {}),
        ...(real && !hidden && napkinMarks.has(real.id) ? { napkinMark: napkinMarks.get(real.id) } : {}),
        ...(tile?.barrier?.kind === 'crayon' ? { houseBarrier: 'crayon' as const } : tile?.barrier?.kind === 'ghost' ? { houseBarrier: 'ghost' as const } : {}),
        ...(!hidden && houseSquares.has(square) ? { houseSquare: houseSquares.get(square) } : {}),
        ...(real && !hidden && housePieces.has(real.id) ? { housePiece: housePieces.get(real.id) } : {}),
        ...(!hidden && respawnNext.has(square) ? { respawnNext: true } : {}),
        ...(real && ownSus.has(real.id) ? { susAs: ownSus.get(real.id) } : {}),
        ...(real && ownUnseen.has(real.id) ? { unseen: true } : {}),
        ...(real && viewer && isCup(state, real, viewer) ? { cup: 'enemy' as const } : real && ownCups.has(square) ? { cup: 'own' as const } : {}),
        ...(mirrorEdge && file === 'd' ? { mirrorEdge } : {}),
        ...(real && isMasked(state, real) ? { masked: true } : {}),
        ...(!ownInDark && spoilers.has(square) ? { spoiler: spoilers.get(square)! } : {}),
        ...(confession?.square === square ? (real ? { confession: 'piece' as const } : {}) : confession?.declared === square ? { confession: 'target' as const } : {}),
        // The opponent sees a Ghost as a normal piece.
        ...(real?.isGhost && (!viewer || real.color === viewer) ? { ghost: true } : {}),
        // 2v1: each friend's pieces carry their seat letter, so mixed pieces stay readable.
        ...(state.seats && real && (real.seat === 'A' || real.seat === 'B') ? { seatBadge: { seat: real.seat, mine: real.seat === mySeat } } : {}),
      });
    }
  }
  return views;
}

/**
 * The chess moments of the latest move, by square: check or mate on the King,
 * the promoted piece, the rook of a castle, and the pawn taken en passant.
 * `last` is the move the viewer may see (fog and blackouts leave it out).
 * `viewer` is whose eyes the board is drawn through; unset shows everything (replays after the game).
 */
export function buildCues(
  state: GameState,
  last: { move: { from: Square; to: Square; promotion?: PieceType; isCastle?: 'kingside' | 'queenside'; isEnPassant?: boolean }; pieceMoved?: Pick<Piece, 'color' | 'type' | 'isRealKing'> } | undefined,
  checkSquare: Square | null,
  viewer?: Color,
): Map<Square, SquareCue> {
  const cues = new Map<Square, SquareCue>();
  // The move is part of the key: after an undo (Ctrl+Z) the history is as long as before, but the move is new.
  const key = `${state.id}:${state.moveHistory.length}:${last ? `${last.move.from}${last.move.to}` : ''}`;
  if (last) {
    const { from, to } = last.move;
    // Masquerade: an enemy's masked move never shows what the piece is (as online, net/redact.ts).
    const mover = last.pieceMoved;
    const masked = !!viewer && !!mover && mover.color !== viewer && mover.type !== 'king' && !mover.isRealKing && isMasqueradeOn(state);
    if (last.move.promotion && !masked) cues.set(to, { key, kind: 'promote' });
    if (last.move.isCastle) {
      // The rook lands next to the King, on the side it came from.
      const file = FILE_LETTERS.indexOf(to[0]) + (last.move.isCastle === 'kingside' ? -1 : 1);
      if (file >= 0) cues.set(`${FILE_LETTERS[file]}${to.slice(1)}` as Square, { key, kind: 'castle' });
    }
    // The pawn taken en passant stood beside the one that took it.
    if (last.move.isEnPassant && !masked) cues.set(`${to[0]}${from.slice(1)}` as Square, { key, kind: 'enPassant', link: to });
  }
  if (checkSquare) cues.set(checkSquare, { key, kind: state.status === 'checkmate' ? 'mate' : 'check' });
  return cues;
}
