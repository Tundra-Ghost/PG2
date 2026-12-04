import { describe, expect, it } from 'vitest';
import '../modifiers/index';
import { chessEngine } from '../engine/ChessEngine';
import { prngStep } from '../engine/prng';
import { MODIFIER_IDS } from '../modifiers/ids';
import { makeEmptyState, makePiece, move } from '../modifiers/testHelpers';
import { cardCase } from './record';
import { exportVectors, PENDING_KINDS } from './export';
import { gameVector, replayWithSnapshots, startVectorGame } from './games';
import { aliasState, type Snapshot } from './neutral';
import { fromFen, perft } from './perft';

/** Lays delta entries over the start, the way the port's runner rebuilds each ply. */
function rebuild(start: Snapshot, deltas: Array<Partial<Snapshot>>): Snapshot[] {
  let cur = start;
  return deltas.map(delta => (cur = { ...cur, events: [], notation: null, ...delta } as Snapshot));
}

describe('conformance vectors', () => {
  it('the same seed and picks give the same vector, ids and all', () => {
    const spec = { seed: 42, picks: [{ id: MODIFIER_IDS.ctrlZ, sourceColor: 'white' as const }], bots: { white: 'egg' as const, black: 'chick' as const }, maxPlies: 30 };
    const a = JSON.stringify(gameVector('a', spec));
    const b = JSON.stringify(gameVector('a', spec));
    expect(a).toBe(b);
    // No random piece id leaks into a vector.
    expect(a).not.toMatch(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/);
  });

  it('replaying the recorded actions from a fresh start gives the expected plies', () => {
    const spec = { seed: 7, picks: [{ id: MODIFIER_IDS.lunchBreak, sourceColor: 'black' as const }], bots: { white: 'chick' as const, black: 'egg' as const }, maxPlies: 40 };
    const vector = gameVector('g', spec);
    const full = rebuild(vector.start, vector.expected);
    const again = replayWithSnapshots(startVectorGame(spec.seed, spec.picks), vector.actions).expected;
    expect(JSON.stringify(again)).toBe(JSON.stringify(full));
    expect(full).toHaveLength(vector.actions.length);
    expect(full[0].notation).toBeTruthy();
  });

  it('a snapshot writes piece ids in modifier state as squares', () => {
    const state = makeEmptyState([makePiece('king', 'white', 'e1', 'K1'), makePiece('king', 'black', 'e8', 'K2'), makePiece('rook', 'white', 'a1', 'R1')]);
    state.modifierState['TEST'] = { marked: 'R1', byId: { R1: 2 } };
    const vector = cardCase('test-ids', state, [{ type: 'move', move: move('a1', 'a5', 'white') }]);
    // Unchanged by the move, so the delta leaves it out; the start has it.
    expect(vector.start.modifier_state).toEqual({ TEST: { marked: '@a1', byId: { '@a1': 2 } } });
    expect(vector.expected[0].modifier_state).toBeUndefined();
    expect(vector.expected[0].pieces).toEqual([['e1', 'king', 'white'], ['e8', 'king', 'black'], ['a5', 'rook', 'white']]);
    expect(vector.start.pieces).toEqual([['e1', 'king', 'white'], ['e8', 'king', 'black'], ['a1', 'rook', 'white']]);
    // The setup keeps ids, renamed to stable aliases.
    const setup = aliasState(state) as { pieces: Array<[string, { id: string }]>; modifierState: Record<string, unknown> };
    expect(setup.pieces.map(([, p]) => p.id)).toEqual(['p0', 'p1', 'p2']);
    expect(setup.modifierState.TEST).toEqual({ marked: 'p2', byId: { p2: 2 } });
  });

  it('a captured piece never shares a name with the piece now on its square', () => {
    const state = makeEmptyState([makePiece('king', 'white', 'e1', 'K1'), makePiece('king', 'black', 'h8', 'K2'), makePiece('rook', 'white', 'a1', 'R1'), makePiece('knight', 'black', 'a5', 'N1')]);
    state.modifierState['TEST'] = { byId: { R1: 1, N1: 2 } };
    const vector = cardCase('test-gone', state, [
      { type: 'move', move: move('a1', 'a5', 'white') },
      { type: 'move', move: move('h8', 'h7', 'black') },
    ]);
    // Ply 2: the rook stands on a5 and the knight it took is gone; both keep their own key.
    expect(vector.expected[1].modifier_state ?? vector.expected[0].modifier_state ?? vector.start.modifier_state).toEqual({ TEST: { byId: { '@a5': 1, '@gone:3': 2 } } });
  });

  it('an unknown card id stops the export', () => {
    expect(() => exportVectors({ commit: 't', plainGames: 0, cards: ['MOD-NOPE'] }, () => {})).toThrow(/Unknown card/);
  });

  it('perft matches the published start position counts', () => {
    expect([1, 2, 3].map(d => perft(fromFen('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq -'), d))).toEqual([20, 400, 8902]);
  });

  it('a small export writes every kind it promises, with counts in the manifest', () => {
    const files = new Map<string, unknown[]>();
    const manifest = exportVectors(
      { commit: 'test', plainGames: 2, gamesPerCard: 3, maxPlies: 8, cards: [MODIFIER_IDS.lunchBreak, MODIFIER_IDS.hatchery], prngSeeds: 2, prngOutputs: 20, positionKeys: 4, perftDepth: 2, perftOdd: 1, perftOddDepth: 1, botsPerBot: 2, drafts: 3 },
      (file, data) => files.set(file, data as unknown[]),
    );
    expect([...files.keys()].sort()).toEqual([...['bot.json', 'draft.json', `game/${MODIFIER_IDS.hatchery}.json`, `game/${MODIFIER_IDS.lunchBreak}.json`, 'game/plain.json', 'perft.json', 'position_key.json', 'prng.json']].sort());
    expect(manifest.counts).toMatchObject({ prng: 2, game: 8, position_key: 4, bot: 4, draft: 3 });
    expect(manifest.pending).toEqual(PENDING_KINDS);
    const prng = files.get('prng.json') as Array<{ seed: number; step: Array<[number, number]> }>;
    expect(prng[0].step[0]).toEqual(prngStep(prng[0].seed));
    const keys = files.get('position_key.json') as Array<{ key: string }>;
    expect(keys.every(k => typeof k.key === 'string' && k.key.length > 0)).toBe(true);
    const drafts = files.get('draft.json') as Array<{ steps: Array<{ ok: boolean }> }>;
    expect(drafts.some(d => d.steps.some(s => s.ok)) && drafts.some(d => d.steps.some(s => !s.ok))).toBe(true);
  });

  it('a game vector starts from the seeded start state', () => {
    const state = startVectorGame(3, []);
    expect(state.prngSeed).toBe(3);
    expect(chessEngine.getLegalMoves(state, 'e2')).toEqual(expect.arrayContaining(['e3', 'e4']));
  });
});
