import { useLayoutEffect, useRef, useState, type TouchEvent } from 'react';
import { squareLabel } from '../Board/keyboard';
import type { Color, Piece as PieceType, Square as SquareType, TileEffectType } from '@pigeon-chess/game-core';
import { HOUSE_RULE_INFO, MODIFIER_IDS, type HouseRuleId } from '@pigeon-chess/game-core';
import type { SquareView } from '../Board/boardView';
import styles from './Square.module.css';
import { tooltipShiftFor } from './tooltipShift';

const houseRuleName = (id: string) => HOUSE_RULE_INFO[id as HouseRuleId]?.name ?? 'A House Rule';

/**
 * The Phaser board draws every square. This transparent square sits on top of
 * it and handles clicks, tooltips, accessibility and test hooks.
 */
/** Story Napkin badges, read by hold to read (boardView.ts NAPKIN_MARK). */
const NAPKIN_MARK_TEXT: Record<string, string> = {
  T: 'Shoelace Tie (T): this piece cannot move on its next move.',
  C: 'Umbrella (C): this piece cannot be captured on the enemy\'s next move.',
  '+': 'Pep Talk (+): this pawn may move one extra square forward on its next move.',
};

interface SquareProps extends SquareView {
  onClick: (square: SquareType) => void;
  /** 3D board: the 3D view says when this square is held or hovered (it gets no pointer events itself). */
  tooltipOpen?: boolean;
  /** MOD-B015: a hold on this square must never count as a tap, even with nothing to read. */
  holdNeverTaps?: boolean;
  /** Replays: the square only shows, so it is not announced as a button. */
  readOnly?: boolean;
  /** Drag to move: a piece here can be picked up. */
  grab?: boolean;
  /** Keyboard play: the board's one tab stop (Board/keyboard.ts). */
  tabStop?: boolean;
  /** The side this player plays, so a target on their own piece is not read as a capture. */
  me?: Color;
}

const GERALD_ID = MODIFIER_IDS.gerald;
const WINTER_ID = MODIFIER_IDS.winterIsComing;
const SWAMP_ID = MODIFIER_IDS.thisIsMySwamp;

function getPieceTooltipLines(
  piece: PieceType | undefined,
  infectedReach: number | undefined,
  pigeonsHop = false,
  capturingJump = false,
): string[] {
  if (!piece) return [];

  const lines: string[] = [];

  if (infectedReach !== undefined) {
    lines.push(`Cordyceptic Spread: Slowed by infection. Can move ${infectedReach} square${infectedReach === 1 ? '' : 's'}.`);
  }

  if ((piece.cooldowns[GERALD_ID] ?? 0) > 0) {
    lines.push('Gerald: This piece is blocked and clearing it costs the turn.');
  }
  if ((piece.cooldowns[WINTER_ID] ?? 0) > 0) {
    lines.push('Winter Is Coming: This piece is frozen for one turn.');
  }
  if ((piece.cooldowns[SWAMP_ID] ?? 0) > 0) {
    lines.push('This Is My Swamp: This piece is stuck in the Swamp.');
  }
  if (piece.isPacifist) {
    lines.push('Conscientious Objector: This piece refuses to capture.');
  }
  if (piece.type === 'pigeon') {
    // Only Hatoful Gambit makes Pigeons hop on their own; a hatched Pigeon (Hatchery) does not.
    lines.push(pigeonsHop
      ? 'Pigeon: Moves like a knight. With Hatoful Gambit, every 5 rounds it picks a square and hops there on its own.'
      : 'Pigeon: Moves like a knight.');
  }
  if (piece.type === 'chancellor') {
    lines.push(capturingJump ? 'Chancellor: Moves like a rook or a knight.' : 'Chancellor: Moves like a rook, or jumps like a knight to empty squares only.');
  }
  if (piece.isTouched) {
    lines.push('Commitment Issues: This piece was touched. It must move this turn.');
  }
  if (piece.isDoubting && piece.type === 'queen') {
    lines.push('Imposter Syndrome: This Queen doubts herself. Her next move is only one square.');
  }
  if (piece.isShielded) {
    lines.push('Wonderbread: This piece is guarded. It cannot be captured this move.');
  }
  if (piece.type === 'archbishop') {
    lines.push(capturingJump ? 'Archbishop: Moves like a bishop or a knight.' : 'Archbishop: Moves like a bishop, or jumps like a knight to empty squares only.');
  }
  if (piece.type === 'elephant') {
    lines.push('Elephant: Moves 1 or 2 squares diagonally, jumping on 2.');
  }
  if (piece.type === 'camel') {
    lines.push('Camel: Leaps 3 squares one way and 1 the other.');
  }
  if (piece.type === 'egg') {
    const left = piece.cooldowns[MODIFIER_IDS.hatchery];
    lines.push(left === undefined
      ? 'Egg: Cannot move. Blocks like a piece and can be captured.'
      : `Egg: Cannot move. Hatches into a Pigeon after ${left} more of its side's moves.`);
  }
  if (piece.type === 'cannon') {
    lines.push('Cannon: Slides like a rook. Captures only by jumping exactly one piece to take the next one.');
  }
  if (piece.type === 'bodyguard') {
    lines.push('Bodyguard: Steps one square like a King. As its move, it can swap places with its King next to it.');
  }
  if (piece.type === 'grasshopper') {
    lines.push('Grasshopper: Moves like a rook. It can also hop the first piece on any queen line and land right behind it.');
  }
  if (piece.type === 'nightrider') {
    lines.push('Nightrider: Repeats one knight jump in a straight line over empty landing squares.');
  }
  if (piece.type === 'queen' && piece.isAmazon) {
    lines.push(capturingJump ? 'Slay Queen: This Queen also moves like a knight.' : 'Slay Queen: This Queen also jumps like a knight, to empty squares only.');
  }
  if (piece.type === 'royal_guard') {
    lines.push('Royal Guard: Steps one square like a king. Losing it does not lose the game.');
  }
  if (piece.isTraitor) {
    lines.push('They Were The Traitor: This piece defects at the start of its owner\'s next turn.');
  }
  if (piece.hasPromotionChain) {
    lines.push('Reject Queen: This piece chains one extra capture on its next capture.');
  }
  if (piece.isBerserker) {
    lines.push('Berserker: This piece chain-captures when another capture exists.');
  }

  return lines;
}

function getTileTooltipLines(
  tileEffects: TileEffectType[],
  isFrozenZone: boolean,
  isSwamp: boolean,
  isShaft: boolean,
  ventOpen: boolean,
  storm: 'warning' | 'active' | undefined,
  quietZone: 'white' | 'black' | undefined,
  noFlyZone: 'white' | 'black' | undefined,
): string[] {
  const lines: string[] = [];

  if (tileEffects.includes('infected')) {
    lines.push('Cordyceptic Spread: Infected. Pieces standing still here lose reach each round. A bishop or queen crossing clears it.');
  }
  if (tileEffects.includes('lava')) {
    lines.push('Floor Is Lava: Non-king pieces landing here are destroyed.');
  }
  if (isFrozenZone) {
    lines.push('Winter Is Coming: Pieces entering this zone must thaw before moving again.');
  }
  if (isShaft) {
    lines.push('Vent Tiles: An empty shaft. No piece can enter or cross it.');
  }
  if (ventOpen) {
    lines.push('Vent Tiles: An open vent. Pieces may cross it. Any piece but a King that lands here jumps to the opposite square.');
  }
  if (storm === 'warning') {
    lines.push('The Storm Closes In: The storm takes this square soon. Pieces left here are lost.');
  }
  if (storm === 'active') {
    lines.push('The Storm Closes In: Lost to the storm. No piece can enter or cross it.');
  }
  if (isSwamp) {
    lines.push('This Is My Swamp: Pieces here move only 1 square. Knights landing here are stuck for 2 turns.');
  }

  if (noFlyZone) {
    lines.push(`I Hereby Declare: The ${noFlyZone} king closed this line. Enemy pieces cannot land on or cross it.`);
  }
  if (quietZone) {
    lines.push(`Quiet Quitting: The ${quietZone} queen's zone. Enemy pieces cannot enter.`);
  }

  return lines;
}

export default function Square({
  square,
  piece,
  isLegalTarget,
  isSelected,
  isInCheck,
  masked,
  tileEffects,
  isFrozenZone,
  frozenPiece,
  isSwamp,
  infectedReach,
  crownOrder,
  pigeonHop,
  pigeonsHop,
  capturingJump,
  isHidden,
  blindSpot,
  surveillance,
  smoke,
  lavaNext,
  footprint,
  lit,
  forecast,
  tell,
  taxed,
  napkinMark,
  houseBarrier,
  houseSquare,
  housePiece,
  respawnNext,
  susAs,
  unseen,
  cup,
  ghost,
  confession,
  mirrorEdge,
  isShaft,
  ventOpen = false,
  statue,
  wall,
  hedge,
  fairyRing,
  seedling,
  compost,
  flock,
  portal,
  tide,
  cropCircle,
  sneezeIn,
  storm,
  quietZone,
  noFlyZone,
  onClick,
  tooltipOpen,
  holdNeverTaps = false,
  readOnly = false,
  grab = false,
  tabStop = false,
  me,
}: SquareProps) {
  const [ownTooltip, setShowTooltip] = useState(false);
  const showTooltip = tooltipOpen ?? ownTooltip;
  const tooltipRef = useRef<HTMLDivElement | null>(null);
  const [tooltipShift, setTooltipShift] = useState(0);

  const touchTimerRef = useRef<number | null>(null);
  const longPressTriggeredRef = useRef(false);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  const pieceTooltipLines = getPieceTooltipLines(piece, infectedReach, pigeonsHop, capturingJump);
  const tileTooltipLines = getTileTooltipLines(tileEffects, isFrozenZone, isSwamp, isShaft, ventOpen, storm, quietZone, noFlyZone);
  const tooltipLines = [
    ...(frozenPiece ? ['Frozen: this friend is out. It cannot move or give check. Promote a pawn to revive them.'] : []),
    ...pieceTooltipLines,
    ...tileTooltipLines,
    ...(blindSpot ? ['Known Unknowns: your Blind Spot. You cannot see enemy pieces here.'] : isHidden ? ['Dark: you cannot see this square.'] : []),
    ...(statue ? ['Monument To Gerald: a statue. Nothing can land on it or cross it, and it blocks check. Step into it from next door to push it one square.'] : []),
    ...(flock === 'active' ? ['The Birds: a flock sits here. Nothing can land on it or cross it, and it blocks check. It flies off after 2 rounds.'] : []),
    ...(flock === 'warning' ? ['The Birds: a flock lands here next round. If a piece is here, it lands somewhere else.'] : []),
    ...(portal ? [`Thinking With Portals: the ${portal} portal. A piece (not a King) that stops here steps out of the ${portal === 'blue' ? 'orange portal on f5' : 'blue portal on c4'}, if that square is empty.`] : []),
    ...(tide === 'active' ? ['Tide: water. Only knights and Kings can stop here. Other pieces can cross it, and a piece caught here must move off.'] : []),
    ...(tide === 'warning' ? ['Tide: this square floods next round.'] : []),
    ...(sneezeIn === 1 ? ['Bless You: the next rook, bishop or queen move of this side sneezes and stops one square short.'] : sneezeIn ? [`Bless You: this side sneezes in ${sneezeIn} rook, bishop or queen moves. The piece stops one square short.`] : []),
    ...(cropCircle === 'active' ? ['Crop Circles: a piece here cannot be captured. It can still move and capture out. A King here can still be checked.'] : []),
    ...(cropCircle === 'warning' ? ['Crop Circles: a crop circle appears here next round.'] : []),
    ...(hedge !== undefined ? [`Hedge: nothing can land on it or cross it, either side. It wilts ${hedge <= 1 ? 'next round' : `in ${hedge} rounds`}.`] : []),
    ...(fairyRing?.active ? [`Fairy Ring: a piece here cannot be captured. It can still move and capture out. It fades ${fairyRing.rounds <= 1 ? 'next round' : `in ${fairyRing.rounds} rounds`}.`] : []),
    ...(fairyRing && !fairyRing.active ? [`Fairy Ring: mushrooms come up here ${fairyRing.rounds <= 1 ? 'next round' : `in ${fairyRing.rounds} rounds`}.`] : []),
    ...(seedling === 'planned' ? ['The Groundskeeper plans to plant a seedling here.'] : []),
    ...(typeof seedling === 'number' ? [`Seedling: grows into a hedge ${seedling <= 1 ? 'next round' : `in ${seedling} rounds`}. Land on it to trample it.`] : []),
    ...(compost ? ['Compost: a piece that enters must stop here, and a knight here misses its next move. Kings are never slowed.'] : []),
    ...(wall ? [`Dirt Hut: a ${wall} wall. Nothing can land on it or cross it, and it blocks check. It crumbles after 4 rounds.`] : []),
    ...(napkinMark ? [NAPKIN_MARK_TEXT[napkinMark] ?? ''] : []),
    ...(houseBarrier === 'crayon' ? ['Crayon Wall (House Rule): nobody may move onto or through this square for now.'] : []),
    ...(houseBarrier === 'ghost' ? ['Imaginary Friend (House Rule): a ghost pawn blocks this square. It cannot move, take or be taken.'] : []),
    ...(houseSquare ? [`${houseRuleName(houseSquare.rule)} (House Rule) marks this square. Check the House Rules chips for when it happens.`] : []),
    ...(housePiece ? [`${houseRuleName(housePiece.rule)} (House Rule) marks this piece. Check the House Rules chips for what it does.`] : []),
    ...(taxed ? ['Death And Taxes: the tax office takes this pawn after this move (the rearmost pawn at that time).'] : []),
    ...(respawnNext ? ['Respawn: a lost pawn comes back here at the start of next round. If the square is taken, it uses the next free one.'] : []),
    ...(lavaNext ? ['Floor Is Lava: lava moves here next. A piece standing here when it moves pushes that spot elsewhere.'] : []),
    ...(footprint ? ['Footprints: an enemy piece left this square into the fog.'] : []),
    ...(lit ? ['Flashlight: you see through the fog here until your next move.'] : []),
    ...(forecast ? [`Crystal Ball: ${forecast.title} here within ${forecast.rounds} round${forecast.rounds === 1 ? '' : 's'}.`] : []),
    ...(tell !== undefined ? [tell === 0 ? 'Tells: this piece\'s ability is ready.' : `Tells: this piece's ability is ready in ${tell} turn${tell === 1 ? '' : 's'}.`] : []),
    ...(smoke ? [`What's In The Cloud, Bro: smoke. Only the ${smoke} side sees inside.`] : []),
    ...(mirrorEdge ? ['Bandersnatch Protocol: the mirror line. A move on one side is copied by the twin piece on the other side.'] : []),
    ...(confession === 'piece' ? ['Forgive Me: this piece is confessing. Its next move is declared first, then made a turn later.'] : []),
    ...(confession === 'target' ? ['Forgive Me: the confessing piece declared it will move here.'] : []),
    ...(ghost ? ['I\'m Literally Right Here: your Ghost. It looks real to your opponent, but it cannot capture or give check.'] : []),
    ...(susAs ? [`Sus: your opponent sees this piece as a ${susAs}.`] : []),
    ...(cup === 'enemy' ? ['Shell Game: a cup. It hides the Queen or another piece until it moves or is attacked.'] : []),
    ...(cup === 'own' ? ['Shell Game: your opponent sees this piece as a cup.'] : []),
    ...(unseen ? ['Hidden: your opponent cannot see this piece. An enemy move that runs into it shows it.'] : []),
    ...(surveillance ? ['Big Beak Is Watching: a piece that moves here or next to here is shown to both players for 3 rounds.'] : []),
    ...(pigeonHop ? [`Hatoful Gambit: the ${pigeonHop} pigeon hops here on the next move.`] : []),
    ...(crownOrder ? [`Heavy Is The Crown: the ${crownOrder} king is ordered here. It can move here on its next turn.`] : []),
  ];
  const hasTooltip = tooltipLines.length > 0;
  // Measure again when the text changes while the tooltip is open.
  const tooltipKey = tooltipLines.join('\n');

  // Keep the tooltip on screen: on a phone, one over the a- or h-file
  // would otherwise hang off the edge.
  useLayoutEffect(() => {
    if (!showTooltip || !hasTooltip) {
      setTooltipShift(0);
      return;
    }
    const el = tooltipRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    setTooltipShift(shift => tooltipShiftFor(rect.left - shift, rect.right - shift, document.documentElement.clientWidth));
  }, [showTooltip, hasTooltip, tooltipKey]);

  function clearTouchTimer() {
    if (touchTimerRef.current !== null) {
      window.clearTimeout(touchTimerRef.current);
      touchTimerRef.current = null;
    }
  }

  // Touch: hold to read a square, let go to close it. A hold never counts as a tap.
  // A hold on a square with something to read never counts as a tap. Under
  // MOD-B015 the same holds for your own pieces, so only a tap touches one.
  function handleTouchStart(event: TouchEvent) {
    longPressTriggeredRef.current = false;
    const t = event.touches[0];
    touchStartRef.current = t ? { x: t.clientX, y: t.clientY } : null;
    if (!hasTooltip && !holdNeverTaps) return;
    clearTouchTimer();
    touchTimerRef.current = window.setTimeout(() => {
      longPressTriggeredRef.current = true;
      if (hasTooltip) setShowTooltip(true);
    }, 400);
  }

  // A finger that slides off is dragging a piece, not holding to read.
  function handleTouchMove(event: TouchEvent) {
    const start = touchStartRef.current;
    const t = event.touches[0];
    if (!start || !t || Math.hypot(t.clientX - start.x, t.clientY - start.y) < 10) return;
    clearTouchTimer();
    setShowTooltip(false);
  }

  function handleTouchEnd(event: TouchEvent) {
    clearTouchTimer();
    if (longPressTriggeredRef.current) {
      // Stop the browser turning the hold into a tap that selects or moves.
      event.preventDefault();
      setShowTooltip(false);
    }
  }

  function handleClick() {
    if (longPressTriggeredRef.current) {
      longPressTriggeredRef.current = false;
      return;
    }
    onClick(square);
  }

  const tooltip = hasTooltip && showTooltip && (
    <div
      ref={tooltipRef}
      className={styles.tooltip}
      role="tooltip"
      style={tooltipShift ? { transform: `translateX(calc(-50% + ${tooltipShift}px))` } : undefined}
    >
      {tooltipLines.map(line => (
        <div key={line} className={styles.tooltipLine}>
          {line}
        </div>
      ))}
    </div>
  );

  return (
    <div
      className={grab ? `${styles.square} ${styles.grab}` : styles.square}
      onClick={handleClick}
      // Hover is for a mouse only. Phones fake a hover on every tap, which
      // used to leave a box open after selecting a piece.
      onPointerEnter={event => event.pointerType === 'mouse' && hasTooltip && setShowTooltip(true)}
      onPointerLeave={event => event.pointerType === 'mouse' && setShowTooltip(false)}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={() => {
        clearTouchTimer();
        setShowTooltip(false);
      }}
      onContextMenu={event => event.preventDefault()}
      data-square={square}
      data-piece={piece ? `${piece.color}-${piece.type}` : undefined}
      data-legal={isLegalTarget || undefined}
      role={readOnly ? undefined : 'button'}
      // What is here as this player sees it, then the square's notes.
      aria-label={`${squareLabel({ square, piece, masked, cup, isSelected, isLegalTarget, isInCheck }, me)}${tooltipLines.length ? `. ${tooltipLines.join(' ')}` : ''}`}
      // One square is the board's tab stop; arrow keys move it (Board/keyboard.ts).
      tabIndex={readOnly ? -1 : tabStop ? 0 : -1}
    >
      {tooltip}
    </div>
  );
}
