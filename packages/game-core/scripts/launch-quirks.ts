import type { ModifierDefinition } from '../src/modifiers/types';
import type { Color, GameState, Move, Piece, Square } from '../src/engine/types';
import { modifierRegistry } from '../src/modifiers/registry';
import { appendGameEvent, cloneState, revealHiddenPieces } from '../src/engine/gameLoop';
import { isInCheck, isSquareAttacked, pieceAttackSquares } from '../src/engine/moveGenerator';
import { prngPickIndex } from '../src/engine/prng';
import { pieceValue } from '../src/engine/bot';
import { ALL_DIRECTIONS, canMovePieceTo, offset, ORTHOGONAL_DIRECTIONS, shiftPiece } from '../src/engine/push';
import { affectsColor, getModifierOwner, ownMoveNumber } from '../src/modifiers/owner';
import { allValidMoves } from '../src/modifiers/definitions/you-died';
import { safeHops } from '../src/modifiers/definitions/hatoful-gambit';

/**
 * Harness-only Quirk variants for the launch set (docs/design/modifier-upgrades.md 5).
 * Each one swaps the card's registered definition for a modified copy. Nothing
 * here is used by the game. Simplifications are listed in docs/balance-report.md.
 */

const FILES = 'abcdefgh';
const ALL_SQUARES: Square[] = [...FILES].flatMap(f => [1, 2, 3, 4, 5, 6, 7, 8].map(r => `${f}${r}` as Square));
const rank = (sq: Square) => Number(sq[1]);
const other = (c: Color): Color => (c === 'white' ? 'black' : 'white');

function base(id: string): ModifierDefinition {
  const def = modifierRegistry.get(id);
  if (!def) throw new Error(`Unknown card ${id}`);
  return def;
}

// ---------- The Floor Is Lava (MOD-A002) ----------

interface LavaOptions {
  count: (turnNumber: number) => number;
  interval: number;
  coolShoes?: boolean;
}

function lavaVariant(opts: LavaOptions): ModifierDefinition {
  const ID = 'MOD-A002';
  type LavaState = { next: Square[]; shoes?: Partial<Record<Color, true>> };
  const ls = (s: GameState) => (s.modifierState[ID] as LavaState | undefined) ?? { next: [] };
  const isLava = (s: GameState, sq: Square) => s.tiles.get(sq)?.effects.some(e => e.type === 'lava') ?? false;
  const isOpen = (s: GameState, sq: Square) => !s.pieces.has(sq) && !s.tiles.get(sq)?.isVoid;
  function pickSquares(s: GameState, count: number, wanted: Square[], avoid: Square[]): [Square[], number] {
    const picked = wanted.filter(sq => isOpen(s, sq)).slice(0, count);
    const blocked = new Set(avoid);
    const open = ALL_SQUARES.filter(sq => isOpen(s, sq) && !picked.includes(sq));
    let prng = s.prngState;
    for (const pool of [open.filter(sq => !blocked.has(sq)), open.filter(sq => blocked.has(sq))]) {
      while (picked.length < count && pool.length > 0) {
        const [idx, n] = prngPickIndex(prng, pool.length);
        prng = n;
        picked.push(pool.splice(idx, 1)[0]);
      }
    }
    return [picked, prng];
  }
  function place(s: GameState, squares: Square[]): GameState {
    const next = cloneState(s);
    for (const sq of squares) {
      const t = next.tiles.get(sq);
      next.tiles.set(sq, t ? { ...t, effects: [...t.effects, { type: 'lava', turnsRemaining: -1 }] } : { square: sq, effects: [{ type: 'lava', turnsRemaining: -1 }] });
    }
    return next;
  }
  function clear(s: GameState, only?: Square): GameState {
    const next = cloneState(s);
    for (const [sq, tile] of next.tiles) {
      if (only && sq !== only) continue;
      const effects = tile.effects.filter(e => e.type !== 'lava');
      const { square: _a, effects: _b, ...flags } = tile;
      if (effects.length === 0 && !Object.values(flags).some(Boolean)) next.tiles.delete(sq);
      else next.tiles.set(sq, { ...tile, effects });
    }
    return next;
  }
  function preview(s: GameState, turnNumber: number): GameState {
    const current = ALL_SQUARES.filter(sq => isLava(s, sq));
    const next = cloneState(s);
    const nextTurn = (Math.floor(turnNumber / opts.interval) + 1) * opts.interval;
    const [squares, prng] = pickSquares(s, opts.count(nextTurn), [], current);
    next.prngState = prng;
    next.modifierState = { ...next.modifierState, [ID]: { ...ls(s), next: squares } satisfies LavaState };
    return next;
  }
  return {
    ...base(ID),
    onActivate(state) {
      const [squares, prng] = pickSquares(state, opts.count(state.turnNumber), [], []);
      return preview(place({ ...state, prngState: prng }, squares), state.turnNumber);
    },
    onTurnStart(state) {
      if (!(state.turnNumber > 1 && state.turnNumber % opts.interval === 0)) return state;
      const previous = ALL_SQUARES.filter(sq => isLava(state, sq));
      const cleared = clear(state);
      const [squares, prng] = pickSquares(cleared, opts.count(state.turnNumber), ls(state).next, previous);
      return preview(place({ ...cleared, prngState: prng }, squares), state.turnNumber);
    },
    onPostMove(state, move) {
      let next = cloneState(state);
      const burned: Square[] = [];
      for (const [sq, tile] of [...next.tiles]) {
        if (!tile.effects.some(e => e.type === 'lava')) continue;
        const piece = next.pieces.get(sq);
        if (!piece || piece.type === 'king') continue;
        // Cool Shoes: the first piece of each side to land on lava survives; the tile goes out.
        const shoes = ls(next).shoes ?? {};
        if (opts.coolShoes && sq === move.to && !shoes[piece.color]) {
          next = clear(next, sq);
          next.modifierState = { ...next.modifierState, [ID]: { ...ls(next), shoes: { ...shoes, [piece.color]: true } } satisfies LavaState };
          continue;
        }
        burned.push(sq);
        next.pieces.delete(sq);
      }
      if (burned.length === 0) return next;
      return appendGameEvent(next, { ply: state.moveHistory.length + 1, type: 'modifier', modifierId: ID, title: 'Lava', squares: burned, message: `Burned on ${burned.join(', ')}.` });
    },
  };
}

// ---------- Minesweeper (MOD-A014) ----------

function minesVariant(opts: { perHalf: number; placeAfterPly?: number }): ModifierDefinition {
  const ID = 'MOD-A014';
  const def = base(ID);
  const touchesKing = (s: GameState, sq: Square) =>
    [...s.pieces.values()].some(p => p.type === 'king' && (p.square === sq || ALL_DIRECTIONS.some(([df, dr]) => offset(p.square, df, dr) === sq)));
  function pick(prng: number, squares: Square[], count: number): [Square[], number] {
    const pool = [...squares];
    const out: Square[] = [];
    while (out.length < count && pool.length > 0) {
      const [idx, n] = prngPickIndex(prng, pool.length);
      prng = n;
      out.push(pool.splice(idx, 1)[0]);
    }
    return [out, prng];
  }
  function lay(state: GameState): GameState {
    const open = (ranks: string[]) => [...FILES].flatMap(f => ranks.map(r => `${f}${r}` as Square)).filter(sq => !state.pieces.has(sq) && !state.tiles.get(sq)?.isVoid && !touchesKing(state, sq));
    const [low, p1] = pick(state.prngState, open(['3', '4']), opts.perHalf);
    const [high, p2] = pick(p1, open(['5', '6']), opts.perHalf);
    return { ...state, prngState: p2, modifierState: { ...state.modifierState, [ID]: { mines: [...low, ...high], clues: [] } } };
  }
  const late = opts.placeAfterPly;
  return {
    ...def,
    onActivate(state) {
      // The pending flag lives under its own key: the base onPostMove rebuilds the card's state.
      if (late) return { ...state, modifierState: { ...state.modifierState, [ID]: { mines: [], clues: [] }, [`${ID}:late`]: { pending: true } } };
      return lay(state);
    },
    onTurnStart(state) {
      const ms = state.modifierState[`${ID}:late`] as { pending?: boolean } | undefined;
      if (!late || !ms?.pending || state.moveHistory.length < late) return def.onTurnStart ? def.onTurnStart(state) : state;
      const laid = lay(state);
      return { ...laid, modifierState: { ...laid.modifierState, [`${ID}:late`]: { pending: false } } };
    },
  };
}

// ---------- YOU DIED (MOD-B001) ----------

/** After a plain from-to move, does the mover leave one of its pieces to be taken for free? */
function hangsPiece(state: GameState, move: Move): boolean {
  const next = cloneState(state);
  const piece = next.pieces.get(move.from);
  if (!piece) return false;
  next.pieces.delete(move.from);
  next.pieces.set(move.to, { ...piece, square: move.to });
  const me = piece.color;
  for (const enemy of next.pieces.values()) {
    if (enemy.color === me) continue;
    for (const sq of pieceAttackSquares(next, enemy)) {
      const target = next.pieces.get(sq);
      if (!target || target.color !== me || target.type === 'king') continue;
      // Free: undefended, or the attacker is worth less.
      if (pieceValue(enemy) < pieceValue(target)) return true;
      const probe = cloneState(next);
      probe.pieces.delete(sq);
      if (!isSquareAttacked(probe, sq, me)) return true;
    }
  }
  return false;
}

function youDiedVariant(opts: { interval: number; choose: (state: GameState, moves: Move[]) => Move[] }): ModifierDefinition {
  const ID = 'MOD-B001';
  return {
    ...base(ID),
    takeOverTurn(state) {
      if (!affectsColor(state, ID, state.turn)) return null;
      if (ownMoveNumber(state) % opts.interval !== 0) return null;
      const all = allValidMoves(state);
      if (all.length === 0) return null;
      const work = { ...state };
      const pool = opts.choose(work, all);
      const moves = pool.length ? pool : all;
      const [idx, prng] = prngPickIndex(work.prngState, moves.length);
      const move = moves[idx];
      const next = appendGameEvent({ ...state, prngState: prng }, { ply: state.moveHistory.length + 1, type: 'modifier', modifierId: ID, title: 'A PIECE MOVED', message: `${move.from}-${move.to}` });
      return { state: next, move };
    },
  };
}

/** Marked Hollow: one piece is picked, then one of its moves (piece-weighted, not move-weighted). */
function markedHollowPick(state: GameState, moves: Move[]): Move[] {
  const froms = [...new Set(moves.map(m => m.from))].sort();
  const [idx, prng] = prngPickIndex(state.prngState, froms.length);
  // `state` is takeOverTurn's working copy: this keeps the seeded stream moving.
  state.prngState = prng;
  return moves.filter(m => m.from === froms[idx]);
}

// ---------- YEET (MOD-C009) ----------

type Shove = { from: Square; to: Square; rookTo?: Square };

function yeetVariant(opts: { cooldown: number; shoves: (state: GameState, rook: Piece) => Shove[] }): ModifierDefinition {
  const ID = 'MOD-C009';
  const def = base(ID);
  return {
    ...def,
    ability: {
      ...def.ability!,
      cooldown: opts.cooldown,
      getTargets: (state, rook) => opts.shoves(state, rook).map(s => s.from),
      apply(state, move) {
        const rook = state.pieces.get(move.from)!;
        const shove = opts.shoves(state, rook).find(s => s.from === move.to)!;
        const next = cloneState(state);
        shiftPiece(next, shove.from, shove.to);
        if (shove.rookTo) {
          const r = next.pieces.get(move.from)!;
          next.pieces.delete(move.from);
          next.pieces.set(shove.rookTo, { ...r, square: shove.rookTo });
        }
        next.flags.enPassantSquare = null;
        next.flags.halfMoveClock++;
        return { state: appendGameEvent(next, { ply: state.moveHistory.length + 1, type: 'modifier', modifierId: ID, title: 'YEET', message: `${shove.from}>${shove.to}`, squares: [shove.from, shove.to] }) };
      },
    },
  };
}

function yeetShoves(state: GameState, rook: Piece, mode: 'long' | 'follow' | 'side'): Shove[] {
  const out: Shove[] = [];
  for (const [df, dr] of ORTHOGONAL_DIRECTIONS) {
    const sq = offset(rook.square, df, dr);
    const piece = sq ? state.pieces.get(sq) : undefined;
    if (!sq || !piece || piece.color === rook.color || piece.type === 'king') continue;
    if (mode === 'side') {
      // Sideways: either side of the line. Never onto lava.
      for (const [sf, sr] of [[dr, df], [-dr, -df]] as [number, number][]) {
        const to = offset(sq, sf, sr);
        if (to && canMovePieceTo(state, piece, to, { allowLava: false })) out.push({ from: sq, to });
      }
      continue;
    }
    const one = offset(sq, df, dr);
    if (!canMovePieceTo(state, piece, one, { allowLava: true })) continue;
    if (mode === 'long') {
      const two = one ? offset(one, df, dr) : null;
      // Both squares must be empty. Lava on the first square stops it there (it burns).
      const lavaFirst = state.tiles.get(one!)?.effects.some(e => e.type === 'lava');
      if (!lavaFirst && two && canMovePieceTo(state, piece, two, { allowLava: true })) out.push({ from: sq, to: two });
      else out.push({ from: sq, to: one! });
      continue;
    }
    // Follow Through: the rook steps into the square the piece left; no shove if it may not.
    const probe = cloneState(state);
    shiftPiece(probe, sq, one!);
    const r = probe.pieces.get(rook.square)!;
    probe.pieces.delete(rook.square);
    probe.pieces.set(sq, { ...r, square: sq });
    const lava = state.tiles.get(sq)?.effects.some(e => e.type === 'lava');
    if (!lava && !isInCheck(probe, rook.color)) out.push({ from: sq, to: one!, rookTo: sq });
  }
  return out;
}

// ---------- Invisibility Cloak (MOD-D009) ----------

function cloakRounds(rounds: number): ModifierDefinition {
  const ID = 'MOD-D009';
  const def = base(ID);
  return {
    ...def,
    onActivate(state) {
      const next = def.onActivate!(state);
      const cloaks = { ...(next.modifierState[ID] as Record<string, { pieceId: string; until?: number }>) };
      for (const k of Object.keys(cloaks)) if (cloaks[k]?.until !== undefined) cloaks[k] = { ...cloaks[k], until: cloaks[k].until! - (10 - rounds) * 2 };
      return { ...next, modifierState: { ...next.modifierState, [ID]: cloaks } };
    },
  };
}

function twoCloaks(): ModifierDefinition {
  const ID = 'MOD-D009';
  const def = base(ID);
  const CLOAKABLE = new Set(['knight', 'bishop', 'rook']);
  type C = { pieceId: string; until: number }[];
  const get = (s: GameState) => (s.modifierState[ID] as C | undefined) ?? [];
  const drop = (s: GameState, ids: string[]) => {
    const left = get(s).filter(c => !ids.includes(c.pieceId));
    if (left.length === get(s).length) return s;
    const next = cloneState(s);
    next.modifierState = { ...next.modifierState, [ID]: left };
    return next;
  };
  return {
    ...def,
    onActivate(state) {
      const owner = getModifierOwner(state, ID);
      const next = cloneState(state);
      const list: C = [];
      for (const color of owner ? [owner] : (['white', 'black'] as Color[])) {
        const pool = [...next.pieces.values()].filter(p => p.color === color && CLOAKABLE.has(p.type)).sort((a, b) => a.square.localeCompare(b.square));
        for (let i = 0; i < 2 && pool.length; i++) {
          const [idx, prng] = prngPickIndex(next.prngState, pool.length);
          next.prngState = prng;
          list.push({ pieceId: pool.splice(idx, 1)[0].id, until: next.turnNumber + 10 });
        }
      }
      next.modifierState = { ...next.modifierState, [ID]: list };
      return next;
    },
    redactState: undefined,
    getHiddenPieces: s => get(s).map(c => c.pieceId),
    revealPieces: (s, ids) => drop(s, ids),
    onTurnStart(state) {
      const expired = get(state).filter(c => state.turnNumber >= c.until).map(c => c.pieceId);
      if (!expired.length) return state;
      const onBoard = expired.filter(id => [...state.pieces.values()].some(p => p.id === id));
      return drop(revealHiddenPieces(state, onBoard, 'The cloak wears off.'), expired);
    },
    onPostMove(state, move) {
      // The cloak breaks on any move of the cloaked piece.
      const piece = state.pieces.get(move.to);
      if (!piece || !get(state).some(c => c.pieceId === piece.id)) return state;
      return drop(revealHiddenPieces(state, [piece.id], 'It moves.'), [piece.id]);
    },
    onCapture(state, move, captured) {
      let next = drop(state, [captured.id]);
      const capturer = next.pieces.get(move.to);
      if (capturer && get(next).some(c => c.pieceId === capturer.id)) next = drop(revealHiddenPieces(next, [capturer.id], 'It captures.'), [capturer.id]);
      return next;
    },
    onPromotion: undefined,
  };
}

// ---------- Hatoful Gambit (MOD-E001) ----------

function hatofulVariant(opts: { every: number; lone?: boolean; filter?: (pigeon: Piece, to: Square, state: GameState) => boolean; choose?: 'best' }): ModifierDefinition {
  const ID = 'MOD-E001';
  const def = base(ID);
  type Flock = { plans: Record<string, Square> };
  const plansOf = (s: GameState) => ((s.modifierState[ID] as Flock | undefined) ?? { plans: {} }).plans;
  const setPlans = (s: GameState, plans: Record<string, Square>) => {
    s.modifierState = { ...s.modifierState, [ID]: { plans } };
    return s;
  };
  const hops = (s: GameState, p: Piece, mover: Color) => safeHops(s, p, mover).filter(to => !opts.filter || opts.filter(p, to, s));
  return {
    ...def,
    onActivate(state) {
      const owner = getModifierOwner(state, ID);
      const next = cloneState(state);
      // Lone Bird: only the queen-side knight (lowest file) becomes a Pigeon.
      const knights = [...next.pieces.values()].filter(p => p.type === 'knight' && (!owner || p.color === owner)).sort((a, b) => a.square.localeCompare(b.square));
      for (const color of ['white', 'black'] as Color[]) {
        const mine = knights.filter(k => k.color === color);
        for (const k of opts.lone ? mine.slice(0, 1) : mine) next.pieces.set(k.square, { ...k, type: 'pigeon' });
      }
      return next;
    },
    onPostMove(state) {
      const plies = state.moveHistory.length + 1;
      const mover = state.turn;
      const phase = plies % opts.every;
      if (phase === opts.every - 2) {
        const next = cloneState(state);
        const planned: Record<string, Square> = {};
        for (const piece of next.pieces.values()) {
          if (piece.type !== 'pigeon' || !affectsColor(next, ID, piece.color)) continue;
          const options = hops(next, piece, mover);
          if (!options.length) continue;
          if (opts.choose === 'best') {
            // Carrier Pigeon: the owner picks. Proxy: the quiet hop that leaves the Pigeon least exposed, nearest the centre.
            const score = (to: Square) => (isSquareAttacked(next, to, other(piece.color)) ? -10 : 0) - Math.abs(FILES.indexOf(to[0]) - 3.5) - Math.abs(rank(to) - 4.5);
            planned[piece.id] = [...options].sort((a, b) => score(b) - score(a) || a.localeCompare(b))[0];
          } else {
            const [idx, prng] = prngPickIndex(next.prngState, options.length);
            next.prngState = prng;
            planned[piece.id] = options[idx];
          }
        }
        setPlans(next, planned);
        if (!Object.keys(planned).length) return next;
        return appendGameEvent(next, { ply: plies, type: 'modifier', modifierId: ID, title: 'Hatoful Gambit', color: null, squares: Object.values(planned), message: 'The pigeons eye a square.' });
      }
      if (phase !== 0) return state;
      const planned = plansOf(state);
      if (!Object.keys(planned).length) return state;
      let next = setPlans(cloneState(state), {});
      const landed: Square[] = [];
      for (const piece of [...next.pieces.values()]) {
        const to = planned[piece.id];
        if (!to || piece.type !== 'pigeon' || !hops(next, piece, mover).includes(to)) continue;
        next.pieces.delete(piece.square);
        next.pieces.set(to, { ...piece, square: to });
        landed.push(to);
      }
      if (!landed.length) return next;
      return appendGameEvent(next, { ply: plies, type: 'modifier', modifierId: ID, title: 'Hatoful Gambit', color: null, squares: landed, message: `Hop to ${landed.join(', ')}.` });
    },
  };
}

/** Rank distance from a colour's own back rank. */
const depthFor = (color: Color, sq: Square) => (color === 'white' ? rank(sq) - 1 : 8 - rank(sq));

export const QUIRK_VARIANTS: Record<string, Record<string, () => ModifierDefinition>> = {
  'MOD-A002': {
    slow_burn: () => lavaVariant({ count: () => 5, interval: 4 }),
    rising_heat: () => lavaVariant({ count: t => (t >= 30 ? 5 : 3), interval: 3 }),
    rising_heat_4: () => lavaVariant({ count: t => (t >= 30 ? 4 : 3), interval: 3 }),
    cool_shoes: () => lavaVariant({ count: () => 4, interval: 3, coolShoes: true }),
    copy: () => lavaVariant({ count: () => 4, interval: 3 }),
  },
  'MOD-A014': {
    big_board: () => minesVariant({ perHalf: 3 }),
    late_bloom: () => minesVariant({ perHalf: 2, placeAfterPly: 12 }),
  },
  'MOD-B001': {
    interval_5: () => youDiedVariant({ interval: 5, choose: (_s, m) => m }),
    second_bonfire: () => youDiedVariant({ interval: 5, choose: (s, m) => m.filter(mv => !hangsPiece(s, mv)) }),
    marked_hollow: () => youDiedVariant({ interval: 7, choose: markedHollowPick }),
    pawn_hollow: () => youDiedVariant({ interval: 5, choose: (s, m) => m.filter(mv => s.pieces.get(mv.from)?.type === 'pawn') }),
    // Base-card fixes (not Quirks): every 7th move, but the random move never hangs a piece; or a longer interval.
    fix_safe_7: () => youDiedVariant({ interval: 7, choose: (s, m) => m.filter(mv => !hangsPiece(s, mv)) }),
    fix_interval_10: () => youDiedVariant({ interval: 10, choose: (_s, m) => m }),
    fix_safe_10: () => youDiedVariant({ interval: 10, choose: (s, m) => m.filter(mv => !hangsPiece(s, mv)) }),
    fix_safe_14: () => youDiedVariant({ interval: 14, choose: (s, m) => m.filter(mv => !hangsPiece(s, mv)) }),
  },
  'MOD-C009': {
    long_throw: () => yeetVariant({ cooldown: 7, shoves: (s, r) => yeetShoves(s, r, 'long') }),
    follow_through: () => yeetVariant({ cooldown: 6, shoves: (s, r) => yeetShoves(s, r, 'follow') }),
    side_arm: () => yeetVariant({ cooldown: 6, shoves: (s, r) => yeetShoves(s, r, 'side') }),
  },
  'MOD-D009': {
    cloak_8_rounds: () => cloakRounds(8),
    two_cloaks: () => twoCloaks(),
  },
  'MOD-E001': {
    carrier_pigeon: () => hatofulVariant({ every: 10, filter: (_p, to, s) => !s.pieces.has(to), choose: 'best' }),
    homing: () => hatofulVariant({ every: 8, filter: (p, to) => depthFor(p.color, to) <= depthFor(p.color, p.square) }),
    lone_bird: () => hatofulVariant({ every: 6, lone: true }),
    carrier_pigeon_6: () => hatofulVariant({ every: 12, filter: (_p, to, s) => !s.pieces.has(to), choose: 'best' }),
    lone_bird_4: () => hatofulVariant({ every: 8, lone: true }),
    copy: () => hatofulVariant({ every: 10 }),
  },
};

export function installVariant(card: string, variant: string): void {
  modifierRegistry.register(QUIRK_VARIANTS[card][variant]());
}
