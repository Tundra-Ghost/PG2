import { describe, expect, it } from 'vitest';
import { chessEngine, createTwoVsOneState, isMasqueradeOn, MODIFIER_IDS, getHouseState, saveHouseState, startReplayState } from '@pigeon-chess/game-core';
import { buildCues, buildSquareViews } from './boardView';
import { getMarkerLegend, oldRuleCards } from './interaction';
import { getPieceMarkers } from '../Piece/pieceMarkers';

const base = {
  selected: null,
  legalMoves: [],
  showLegalMoves: true,
  checkSquare: null,
  bursts: new Map(),
};

describe('buildSquareViews', () => {
  it('tags each friend\'s pieces with their seat in 2v1 (#313)', () => {
    const state = createTwoVsOneState(1);
    const views = buildSquareViews({ ...base, state, orientation: 'white', viewer: 'white', mySeat: 'B' });
    const a = views.find(v => v.piece?.seat === 'A');
    const b = views.find(v => v.piece?.seat === 'B');
    expect(a?.seatBadge).toEqual({ seat: 'A', mine: false });
    expect(b?.seatBadge).toEqual({ seat: 'B', mine: true });
    expect(views.some(v => v.piece?.color === 'black' && v.seatBadge)).toBe(false);
    // Normal games carry no seat tags.
    const normal = buildSquareViews({ ...base, state: chessEngine.getInitialState(), orientation: 'white' });
    expect(normal.some(v => v.seatBadge)).toBe(false);
  });

  it('lists squares top-left first for each orientation', () => {
    const state = chessEngine.getInitialState();
    const white = buildSquareViews({ ...base, state, orientation: 'white' });
    const black = buildSquareViews({ ...base, state, orientation: 'black' });
    expect(white).toHaveLength(64);
    expect(white[0].square).toBe('a8');
    expect(white[63].square).toBe('h1');
    expect(black[0].square).toBe('h1');
    expect(white[0].piece?.type).toBe('rook');
    // a1 is a dark square.
    expect(white.find(v => v.square === 'a1')?.isLight).toBe(false);
  });

  it('lists all 96 squares of a 12x8 board in screen order', () => {
    const state = { ...chessEngine.getInitialState(), board: { files: 12, ranks: 8 } };
    const white = buildSquareViews({ ...base, state, orientation: 'white' });
    const black = buildSquareViews({ ...base, state, orientation: 'black' });
    expect(white).toHaveLength(96);
    expect(white[0].square).toBe('a8');
    expect(white[11].square).toBe('l8');
    expect(white[95].square).toBe('l1');
    expect(black[0].square).toBe('l1');
    expect(white.find(v => v.square === 'a1')?.isLight).toBe(false);
    expect(white.find(v => v.square === 'l1')?.isLight).toBe(true);
  });

  it('marks selection, legal targets and the last move', () => {
    const state = chessEngine.getInitialState();
    const views = buildSquareViews({
      ...base,
      state,
      orientation: 'white',
      selected: 'e2',
      legalMoves: ['e3', 'e4'],
      lastFrom: 'g1',
      lastTo: 'f3',
    });
    const at = (sq: string) => views.find(v => v.square === sq)!;
    expect(at('e2').isSelected).toBe(true);
    expect(at('e4').isLegalTarget).toBe(true);
    expect(at('f3').isLastMove).toBe(true);
    expect(buildSquareViews({ ...base, state, orientation: 'white', legalMoves: ['e4'], showLegalMoves: false })
      .find(v => v.square === 'e4')!.isLegalTarget).toBe(false);
  });

  it('draws a Sus piece as its disguise for the opponent only', () => {
    const state = chessEngine.getInitialState();
    const knight = state.pieces.get('g1')!;
    state.modifierState[MODIFIER_IDS.sus] = { white: { pieceId: knight.id, shownAs: 'queen' } };
    const at = (viewer: 'white' | 'black') => buildSquareViews({ ...base, state, orientation: 'white', viewer }).find(v => v.square === 'g1')!;
    expect(at('black').piece?.type).toBe('queen');
    expect(at('black').susAs).toBeUndefined();
    expect(at('white').piece?.type).toBe('knight');
    expect(at('white').susAs).toBe('queen');
  });

  it('gives a Sus queen the Amazon badge when its side has an Amazon', () => {
    const state = chessEngine.activateDraftModifiers(chessEngine.getInitialState(), [
      { id: MODIFIER_IDS.slayQueen, sourceColor: 'white' },
    ]);
    const knight = state.pieces.get('g1')!;
    state.modifierState[MODIFIER_IDS.sus] = { white: { pieceId: knight.id, shownAs: 'queen' } };
    const views = buildSquareViews({ ...base, state, orientation: 'white', viewer: 'black' });
    const fake = views.find(v => v.square === 'g1')!.piece!;
    const real = views.find(v => v.square === 'd1')!.piece!;
    expect(getPieceMarkers(fake).marks).toEqual(getPieceMarkers(real).marks);
    expect(getPieceMarkers(real).marks).toContain('♞');
  });

  it('marks a piece guarded by Wonderbread', () => {
    const bishop = { id: 'b', type: 'bishop' as const, color: 'white' as const, square: 'e5' as const, cooldowns: {}, isShielded: true };
    expect(getPieceMarkers(bishop).marks).toContain('◇');
    expect(getPieceMarkers(bishop).label).toContain('guarded');
    expect(getPieceMarkers({ ...bishop, isShielded: false }).marks).not.toContain('◇');
  });

  it('marks a doubting Queen for Imposter Syndrome', () => {
    const queen = { id: 'q', type: 'queen' as const, color: 'white' as const, square: 'd1' as const, cooldowns: {}, isDoubting: true };
    expect(getPieceMarkers(queen).marks).toContain('…');
    expect(getPieceMarkers(queen).label).toContain('doubting');
  });

  it('marks only an Amazon queen, with a knight so it never clashes with the Archbishop A', () => {
    const queen = { id: 'q', type: 'queen' as const, color: 'white' as const, square: 'd1' as const, cooldowns: {}, isAmazon: true };
    expect(getPieceMarkers(queen).marks).toContain('♞');
    expect(getPieceMarkers(queen).label).toContain('amazon');
    expect(getPieceMarkers({ ...queen, type: 'royal_guard' }).marks).not.toContain('♞');
    expect(getMarkerLegend([MODIFIER_IDS.slayQueen])).toEqual([
      { mark: '♞', label: 'Amazon: this Queen also jumps like a knight, to empty squares only' },
    ]);
  });

  it('gives every legend row in play its own mark', () => {
    const all = Object.values(MODIFIER_IDS);
    const marks = getMarkerLegend(all, { eggOnBoard: true }).map(row => row.mark);
    const dupes = marks.filter((mark, i) => marks.indexOf(mark) !== i);
    // Lava and Lava next share a modifier but use ▲ and △, so every mark is unique.
    expect(dupes).toEqual([]);
  });

  it('fades a Ghost for its owner only', () => {
    const state = chessEngine.getInitialState();
    state.pieces.set('c3', { id: 'g', type: 'bishop', color: 'white', square: 'c3', isGhost: true, cooldowns: {} });
    const at = (viewer: 'white' | 'black') => buildSquareViews({ ...base, state, orientation: 'white', viewer }).find(v => v.square === 'c3')!;
    expect(at('white').ghost).toBe(true);
    expect(at('black').ghost).toBeUndefined();
    expect(at('black').piece?.type).toBe('bishop');
  });

  it('says a Pigeon hops on its own only when Hatoful Gambit is in play', () => {
    const pigeon = { id: 'p', type: 'pigeon' as const, color: 'white' as const, square: 'd3' as const, cooldowns: {} };
    const hatched = chessEngine.getInitialState();
    hatched.pieces.set('d3', pigeon);
    const at = (state: typeof hatched) =>
      buildSquareViews({ ...base, state, orientation: 'white' }).find(v => v.square === 'd3')!;
    expect(at(hatched).pigeonsHop).toBeUndefined();

    const gambit = chessEngine.activateDraftModifiers(chessEngine.getInitialState(), [
      { id: MODIFIER_IDS.hatofulGambit, sourceColor: 'white' },
    ]);
    gambit.pieces.set('d3', pigeon);
    expect(at(gambit).pigeonsHop).toBe(true);

    // White's Hatoful Gambit does not move Black's (hatched) Pigeon.
    gambit.pieces.set('d3', { ...pigeon, color: 'black' });
    expect(at(gambit).pigeonsHop).toBeUndefined();
  });
});

describe('stuck piece (Pigeon Set blocked loop)', () => {
  it('marks the selected piece stuck only when it has no legal square, dots on or off', () => {
    const state = chessEngine.getInitialState();
    for (const showLegalMoves of [true, false]) {
      const views = (legalMoves: string[]) => buildSquareViews({ ...base, state, orientation: 'white', selected: 'a1', legalMoves, showLegalMoves } as Parameters<typeof buildSquareViews>[0]);
      expect(views([]).find(v => v.square === 'a1')!.isStuck).toBe(true);
      expect(views(['a3']).find(v => v.square === 'a1')!.isStuck).toBeFalsy();
      expect(views([]).filter(v => v.isStuck).length).toBe(1);
    }
    expect(buildSquareViews({ ...base, state, orientation: 'white' }).some(v => v.isStuck)).toBe(false);
  });
});

describe('buildCues', () => {
  const state = { ...chessEngine.getInitialState(), id: 'g1' };
  const last = (move: Record<string, unknown>) => ({ move: { from: 'e1', to: 'g1', ...move } as never });

  it('marks the rook of a castle where it lands', () => {
    expect(buildCues(state, last({ isCastle: 'kingside' }), null).get('f1')?.kind).toBe('castle');
    expect(buildCues(state, last({ to: 'c1', isCastle: 'queenside' }), null).get('d1')?.kind).toBe('castle');
  });

  it('marks the pawn taken en passant, linked to the pawn that took it', () => {
    const cue = buildCues(state, last({ from: 'e5', to: 'd6', isEnPassant: true }), null).get('d5');
    expect(cue).toMatchObject({ kind: 'enPassant', link: 'd6' });
  });

  it('marks a promotion, and check or mate on the King', () => {
    const cues = buildCues(state, last({ from: 'a7', to: 'a8', promotion: 'queen' }), 'e8');
    expect(cues.get('a8')?.kind).toBe('promote');
    expect(cues.get('e8')?.kind).toBe('check');
    expect(buildCues({ ...state, status: 'checkmate' }, undefined, 'e8').get('e8')?.kind).toBe('mate');
  });

  it('changes its key each move, so a cue never replays', () => {
    const a = buildCues(state, undefined, 'e1').get('e1')!.key;
    const b = buildCues({ ...state, moveHistory: [{} as never] }, undefined, 'e1').get('e1')!.key;
    expect(a).not.toBe(b);
    // After an undo the history is as long again, but a different move is a new cue.
    const c = buildCues(state, last({ to: 'f1' }), 'e8').get('e8')!.key;
    const d = buildCues(state, last({ to: 'h1' }), 'e8').get('e8')!.key;
    expect(c).not.toBe(d);
  });

  it('keeps an enemy masked move secret while Masquerade is on', () => {
    const masked = { ...state, activeModifiers: [{ id: MODIFIER_IDS.masquerade, name: 'Masquerade', activeFor: 'both' as const }] };
    const pawn = { color: 'black' as const, type: 'pawn' as const };
    const move = { move: { from: 'e4', to: 'd3', isEnPassant: true } as never, pieceMoved: pawn };
    const mine = buildCues(masked, move, null, 'black');
    const theirs = buildCues(masked, move, null, 'white');
    expect(mine.get('d4')?.kind).toBe('enPassant');
    expect(isMasqueradeOn(masked)).toBe(true);
    expect(theirs.size).toBe(0);
  });
});

describe('House Rule marks', () => {
  it('name the rule and carry the enemy colour, so the board draws its own telegraph', () => {
    for (const enemy of ['black', 'white'] as const) {
      const ids = ['house:diplomatic-immunity'];
      const state = enemy === 'black' ? startReplayState('h', 3, [], ids) : startReplayState('h', 3, ids, []);
      const views = buildSquareViews({ ...base, state, orientation: 'white', viewer: enemy === 'black' ? 'white' : 'black' });
      const marked = views.filter(v => v.housePiece);
      expect(marked).toHaveLength(1);
      expect(marked[0].housePiece).toEqual({ rule: 'house:diplomatic-immunity', enemy });
      expect(state.pieces.get(marked[0].square)?.color).toBe(enemy);
    }
  });
});

describe('House Rule square marks', () => {
  const at = (state: ReturnType<typeof startReplayState>, sq: string) =>
    buildSquareViews({ ...base, state, orientation: 'white' }).find(v => v.square === sq)?.houseSquare;

  it('carry the rounds to go only while announced, so the sign is drawn only before it happens', () => {
    const id = 'house:imaginary-friend';
    const state = startReplayState('h', 3, [], [id]);
    const s = getHouseState(state, id)!;
    saveHouseState(state, id, { ...s, plan: { announcedAt: 0, startsAt: 2, squares: ['f6'], pieceIds: [] } } as never);
    expect(at(state, 'f6')).toEqual({ rule: id, enemy: 'black', rounds: 1 });
    saveHouseState(state, id, { ...s, uses: 1, active: { announcedAt: 0, startsAt: 0, endsAt: 99, squares: ['f6'], pieceIds: [] } } as never);
    expect(at(state, 'f6')).toEqual({ rule: id, enemy: 'black' });
  });

  it('take the side that owns the rule, with no viewer (replays)', () => {
    const id = 'house:imaginary-friend';
    const state = startReplayState('h', 3, [id], []);
    const s = getHouseState(state, id)!;
    saveHouseState(state, id, { ...s, plan: { announcedAt: 0, startsAt: 2, squares: ['f3'], pieceIds: [] } } as never);
    expect(at(state, 'f3')?.enemy).toBe('white');
  });
  it('says a Chancellor jumps only to empty squares, and keeps the old text in a rules version 1 replay', () => {
    const chancellor = { id: 'c', type: 'chancellor' as const, color: 'white' as const, square: 'd3' as const, cooldowns: {} };
    const now = chessEngine.getInitialState();
    now.pieces.set('d3', chancellor);
    const at = (state: typeof now) =>
      buildSquareViews({ ...base, state, orientation: 'white' }).find(v => v.square === 'd3')!;
    expect(at(now).capturingJump).toBeUndefined();
    const old = { ...now, rules: { [MODIFIER_IDS.chancellor]: 1 } };
    expect(at(old).capturingJump).toBe(true);

    const ids = [MODIFIER_IDS.chancellor];
    expect(oldRuleCards(now, ids)).toEqual([]);
    expect(oldRuleCards(old, ids)).toEqual(ids);
    expect(getMarkerLegend(ids, { oldRules: oldRuleCards(now, ids) })[0].label).toContain('empty square');
    expect(getMarkerLegend(ids, { oldRules: oldRuleCards(old, ids) })[0].label).toBe('Chancellor in the move list (rook + knight)');
  });
});

describe('Jump Scare: badges on pieces hidden in the dark round', () => {
  /** White's a1 rook stands on infection, slowed, with the lights out (round 11) or on (round 9). */
  function infectedRook(round: number) {
    const start = chessEngine.getInitialState();
    const rook = start.pieces.get('a1')!;
    const pieces = new Map(start.pieces);
    // Room in front of the rook, so "slowed" has a meaning.
    pieces.delete('a2');
    const tiles = new Map(start.tiles);
    tiles.set('a1', { square: 'a1', effects: [{ type: 'infected', turnsRemaining: 5 }] });
    return {
      ...start,
      pieces,
      tiles,
      flags: { ...start.flags, fullMoveNumber: round },
      activeModifiers: [
        { id: MODIFIER_IDS.jumpScare, name: 'Jump Scare', activeFor: 'both' as const },
        { id: MODIFIER_IDS.cordycepticSpread, name: 'The Cordyceptic Spread', activeFor: 'both' as const },
      ],
      modifierState: { ...start.modifierState, [MODIFIER_IDS.cordycepticSpread]: { rot: { [rook.id]: 2 } } },
    };
  }

  it('shows the infected reach while the lights are on', () => {
    const view = buildSquareViews({ ...base, state: infectedRook(9), orientation: 'white', viewer: 'white' }).find(v => v.square === 'a1')!;
    expect(view.piece?.type).toBe('rook');
    expect(view.infectedReach).toBe(5);
  });

  it('in the dark round the hidden rook carries no badge, as under fog', () => {
    const view = buildSquareViews({ ...base, state: infectedRook(11), orientation: 'white', viewer: 'white' }).find(v => v.square === 'a1')!;
    expect(view.piece).toBeUndefined();
    expect(view.infectedReach).toBeUndefined();
  });

  it('a Forgive Me confession on a piece hidden in the dark round: no mark on the piece, the declared square still shows', () => {
    const state = infectedRook(11);
    const rook = state.pieces.get('a1')!;
    const confessing = {
      ...state,
      activeModifiers: [...state.activeModifiers, { id: MODIFIER_IDS.forgiveMe, name: 'Forgive Me, For I Have Moved', activeFor: 'both' as const }],
      modifierState: { ...state.modifierState, [MODIFIER_IDS.forgiveMe]: { pieceId: rook.id, color: 'white', until: 99, declared: 'a5' } },
    };
    const views = buildSquareViews({ ...base, state: confessing, orientation: 'white', viewer: 'white' });
    expect(views.find(v => v.square === 'a1')!.confession).toBeUndefined();
    expect(views.find(v => v.square === 'a5')!.confession).toBe('target');
    // With the lights on, the piece carries its mark again.
    const lit = { ...confessing, flags: { ...confessing.flags, fullMoveNumber: 9 } };
    expect(buildSquareViews({ ...base, state: lit, orientation: 'white', viewer: 'white' }).find(v => v.square === 'a1')!.confession).toBe('piece');
  });

  it('a Spoiler Alert ring on the own piece hidden in the dark round does not show', () => {
    const state = infectedRook(11);
    const rook = state.pieces.get('a1')!;
    const marked = {
      ...state,
      activeModifiers: [...state.activeModifiers, { id: MODIFIER_IDS.spoilerAlert, name: 'Spoiler Alert', activeFor: 'both' as const }],
      modifierState: { ...state.modifierState, [MODIFIER_IDS.spoilerAlert]: { white: rook.id } },
    };
    expect(buildSquareViews({ ...base, state: marked, orientation: 'white', viewer: 'white' }).find(v => v.square === 'a1')!.spoiler).toBeUndefined();
    const lit = { ...marked, flags: { ...marked.flags, fullMoveNumber: 9 } };
    expect(buildSquareViews({ ...base, state: lit, orientation: 'white', viewer: 'white' }).find(v => v.square === 'a1')!.spoiler).toBe('white');
  });

  it('the enemy rook hidden in the dark round shows no badge to the opponent', () => {
    const view = buildSquareViews({ ...base, state: infectedRook(11), orientation: 'black', viewer: 'black' }).find(v => v.square === 'a1')!;
    expect(view.infectedReach).toBeUndefined();
  });
});

describe('Cordyceptic Spread: the infected reach never gives a disguise away', () => {
  /** White's a1 piece stands on infection, slowed (rot 2). */
  function infected(extra: { id: string; name: string }[], modifierState: (rookId: string) => Record<string, unknown> = () => ({}), round = 9) {
    const start = chessEngine.getInitialState();
    const pieces = new Map(start.pieces);
    pieces.delete('a2');
    const tiles = new Map(start.tiles);
    tiles.set('a1', { square: 'a1', effects: [{ type: 'infected', turnsRemaining: 5 }] });
    const rook = pieces.get('a1')!;
    return {
      ...start,
      pieces,
      tiles,
      flags: { ...start.flags, fullMoveNumber: round },
      activeModifiers: [
        { id: MODIFIER_IDS.cordycepticSpread, name: 'The Cordyceptic Spread', activeFor: 'both' as const },
        ...extra.map(mod => ({ ...mod, activeFor: 'both' as const })),
      ],
      modifierState: { ...start.modifierState, [MODIFIER_IDS.cordycepticSpread]: { rot: { [rook.id]: 2 } }, ...modifierState(rook.id) },
    };
  }
  const reach = (state: ReturnType<typeof infected>, viewer: 'white' | 'black') =>
    buildSquareViews({ ...base, state, orientation: 'white', viewer }).find(v => v.square === 'a1')!.infectedReach;

  it('Sus: the opponent sees the reach of the shown type', () => {
    const asKnight = infected([{ id: MODIFIER_IDS.sus, name: 'Sus' }], id => ({ [MODIFIER_IDS.sus]: { white: { pieceId: id, shownAs: 'knight' } } }));
    expect(reach(asKnight, 'black')).toBeUndefined();
    expect(reach(asKnight, 'white')).toBe(5);
    const asPawn = infected([{ id: MODIFIER_IDS.sus, name: 'Sus' }], id => ({ [MODIFIER_IDS.sus]: { white: { pieceId: id, shownAs: 'pawn' } } }));
    expect(reach(asPawn, 'black')).toBe(1);
    const asBishop = infected([{ id: MODIFIER_IDS.sus, name: 'Sus' }], id => ({ [MODIFIER_IDS.sus]: { white: { pieceId: id, shownAs: 'bishop' } } }));
    expect(reach(asBishop, 'black')).toBe(5);
  });

  it('Shell Game: a cup shows no reach to the opponent', () => {
    const cup = infected([{ id: MODIFIER_IDS.shellGame, name: 'Shell Game' }], id => ({ [MODIFIER_IDS.shellGame]: { white: [{ pieceId: id, square: 'a1' }] } }));
    expect(reach(cup, 'black')).toBeUndefined();
    expect(reach(cup, 'white')).toBe(5);
  });

  it('Masquerade: a mask shows no reach to the opponent', () => {
    const masked = infected([{ id: MODIFIER_IDS.masquerade, name: 'Masquerade' }], undefined, 1);
    expect(isMasqueradeOn(masked)).toBe(true);
    expect(reach(masked, 'black')).toBeUndefined();
    expect(reach(masked, 'white')).toBe(5);
    // With no viewer (local play) every mask counts.
    expect(buildSquareViews({ ...base, state: masked, orientation: 'white' }).find(v => v.square === 'a1')!.infectedReach).toBeUndefined();
  });

  it('with no viewer, a cup shows its reach (the board draws the real piece)', () => {
    const cup = infected([{ id: MODIFIER_IDS.shellGame, name: 'Shell Game' }], id => ({ [MODIFIER_IDS.shellGame]: { white: [{ pieceId: id, square: 'a1' }] } }));
    expect(buildSquareViews({ ...base, state: cup, orientation: 'white' }).find(v => v.square === 'a1')!.infectedReach).toBe(5);
  });
});

describe('Hatoful Gambit: the hop ring of a Pigeon hidden in the dark round', () => {
  function pigeonPlan(round: number) {
    const start = chessEngine.getInitialState();
    const pieces = new Map(start.pieces);
    const pigeon = { ...start.pieces.get('d2')!, id: 'test-pigeon', type: 'pigeon' as const, square: 'd4' as const };
    pieces.set('d4', pigeon);
    return {
      ...start,
      pieces,
      flags: { ...start.flags, fullMoveNumber: round },
      activeModifiers: [
        { id: MODIFIER_IDS.jumpScare, name: 'Jump Scare', activeFor: 'both' as const },
        { id: MODIFIER_IDS.hatofulGambit, name: 'Hatoful Gambit', activeFor: 'both' as const },
      ],
      modifierState: { ...start.modifierState, [MODIFIER_IDS.hatofulGambit]: { plans: { [pigeon.id]: 'e6' } } },
    };
  }
  const hop = (round: number) => buildSquareViews({ ...base, state: pigeonPlan(round), orientation: 'white', viewer: 'white' }).find(v => v.square === 'e6')!.pigeonHop;

  it('shows the ring while the lights are on', () => {
    expect(hop(9)).toBe('white');
  });

  it('hides the ring in the dark round, like the Pigeon', () => {
    expect(hop(11)).toBeUndefined();
  });
});
