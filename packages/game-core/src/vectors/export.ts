import { getChickBotMove, getEggBotMove } from '../engine/bot';
import { positionKey } from '../engine/gameLoop';
import { botRandom, prngPickIndex, prngStep, seededRandom } from '../engine/prng';
import type { Color, GameState } from '../engine/types';
import { createOnlineDraft, draftFinish, draftPick, isDraftComplete, type OnlineDraft } from '../draft/online';
import { ALL_MODIFIERS } from '../modifiers/data';
import { modifierRegistry } from '../modifiers/registry';
import { getDraftScope } from '../modifiers/scope';
import { applyVectorAction, gameVector, playVectorGame, type VectorBot, type VectorGameSpec } from './games';
import { aliasState } from './neutral';
import { fromFen, perft, STANDARD_PERFT } from './perft';

/**
 * Options for the conformance vectors (docs/godot/06-testing-ci-and-migration.md 6.2).
 * Same options, same vectors: everything is seeded.
 */
export interface ExportOptions {
  /** PG2 commit the vectors come from, written to the manifest. */
  commit: string;
  /** Plain games (no cards). Doc: 200. */
  plainGames?: number;
  /** Games per card, split between the card on White, on Black, and on both. Doc: 20. */
  gamesPerCard?: number;
  /** A game stops after this many actions. */
  maxPlies?: number;
  /** Only these cards (default: every registered card). */
  cards?: string[];
  prngSeeds?: number;
  prngOutputs?: number;
  positionKeys?: number;
  /** Depth for the published perft positions (their counts go to 3). */
  perftDepth?: number;
  perftOdd?: number;
  perftOddDepth?: number;
  botsPerBot?: number;
  drafts?: number;
}

/** Kinds from the doc's table that this exporter does not write yet. */
export const PENDING_KINDS = ['ability', 'visibility', 'redact', 'replay', 'story_run', 'boss', 'two_vs_one', 'mastery'] as const;

/** Files and folders the exporter writes. Only these are cleared before an export. */
export const VECTOR_OUTPUTS = ['manifest.json', 'prng.json', 'position_key.json', 'perft.json', 'bot.json', 'draft.json', 'game'] as const;

/** Bumped when a vector file's shape changes. */
export const VECTOR_FORMAT = 1;

function prngVectors(seeds: number, outputs: number) {
  const list = [];
  for (let i = 0; i < seeds; i++) {
    // Spread the seeds over the whole 32-bit range, negatives included.
    const seed = i === 0 ? 0 : (Math.imul(i, 0x9e3779b1) ^ (i << 7)) | 0;
    const step: Array<[number, number]> = [];
    let state = seed;
    for (let n = 0; n < outputs; n++) {
      const [f, next] = prngStep(state);
      step.push([f, next]);
      state = next;
    }
    const pick: Array<[number, number, number]> = [];
    state = seed;
    for (let n = 0; n < outputs; n++) {
      const length = 1 + (n % 64);
      const [index, next] = prngPickIndex(state, length);
      pick.push([length, index, next]);
      state = next;
    }
    // botRandom mixes seed, state and ply; vary all three.
    const bot = [];
    for (let n = 0; n < 10; n++) {
      const input = { prngSeed: seed, prngState: (seed + n * 7919) | 0, moveHistory: new Array(n * 3) };
      const random = botRandom(input);
      const values: number[] = [];
      for (let k = 0; k < Math.floor(outputs / 10); k++) values.push(random());
      bot.push({ prng_seed: input.prngSeed, prng_state: input.prngState, history_length: input.moveHistory.length, values });
    }
    list.push({ kind: 'prng', seed, step, pick_index: pick, bot_random: bot });
  }
  return list;
}

/** A state for position and bot vectors: the full state, ids aliased. History is kept since bots and cards read it. */
function stateVector(state: GameState) {
  return aliasState(state);
}

function isOdd(state: GameState): boolean {
  if (state.board && (state.board.files !== 8 || state.board.ranks !== 8)) return true;
  for (const tile of state.tiles.values()) if (tile.isVoid || tile.isVent || tile.ventOpen) return true;
  for (const piece of state.pieces.values()) if (!['king', 'queen', 'rook', 'bishop', 'knight', 'pawn'].includes(piece.type)) return true;
  return false;
}

function draftVectors(count: number) {
  const ids = ALL_MODIFIERS.map(card => card.id);
  const list = [];
  for (let n = 0; n < count; n++) {
    const random = seededRandom(1000 + n);
    let draft: OnlineDraft = createOnlineDraft();
    const steps = [];
    for (let i = 0; i < 40 && !isDraftComplete(draft); i++) {
      const roll = random();
      // Mostly the right side; sometimes the wrong one, an unknown card, or finishing.
      const color: Color = roll < 0.1 && draft.turn ? (draft.turn === 'white' ? 'black' : 'white') : (draft.turn ?? 'white');
      const finish = roll > 0.93;
      const id = roll > 0.1 && roll < 0.13 ? 'MOD-X999' : ids[Math.floor(random() * ids.length)];
      const result = finish ? draftFinish(draft, color) : draftPick(draft, color, id);
      steps.push({
        action: finish ? 'finish' : 'pick',
        color,
        ...(finish ? {} : { id }),
        ok: result.ok,
        ...(result.ok ? {} : { error: result.error }),
      });
      if (result.ok) draft = result.draft;
    }
    list.push({ kind: 'draft', name: `draft-${n}`, steps, final: draft });
  }
  return list;
}

export interface Manifest {
  format: number;
  pg2_commit: string;
  counts: Record<string, number>;
  files: string[];
  pending: readonly string[];
  options: Record<string, unknown>;
}

/**
 * Builds every vector kind and hands each file to `write` (a path relative
 * to the vectors folder, and its JSON). Returns the manifest, which the
 * caller writes once the tests' card cases are in.
 */
export function exportVectors(options: ExportOptions, write: (file: string, data: unknown) => void): Manifest {
  const o = {
    plainGames: 200,
    gamesPerCard: 20,
    maxPlies: 60,
    prngSeeds: 20,
    prngOutputs: 1000,
    positionKeys: 200,
    perftDepth: 3,
    perftOdd: 25,
    perftOddDepth: 2,
    botsPerBot: 100,
    drafts: 500,
    // An option left undefined keeps its default.
    ...Object.fromEntries(Object.entries(options).filter(([, v]) => v !== undefined)),
  } as Required<Omit<ExportOptions, 'cards'>> & Pick<ExportOptions, 'cards'>;
  const files: string[] = [];
  const counts: Record<string, number> = {};
  const save = (file: string, kind: string, list: unknown[]) => {
    write(file, list);
    files.push(file);
    counts[kind] = (counts[kind] ?? 0) + list.length;
  };

  save('prng.json', 'prng', prngVectors(o.prngSeeds, o.prngOutputs));

  // Games: plain, then each card on White, on Black and on both. Bots alternate Egg and Chick.
  const bots = (n: number): Record<Color, VectorBot> => (n % 2 === 0 ? { white: 'egg', black: 'chick' } : { white: 'chick', black: 'egg' });
  const samples: GameState[] = [];
  const odd: GameState[] = [];
  const plain = [];
  for (let n = 0; n < o.plainGames; n++) {
    const spec: VectorGameSpec = { seed: 1 + n, picks: [], bots: bots(n), maxPlies: o.maxPlies };
    plain.push(gameVector(`plain-${n}`, spec));
    if (samples.length < o.positionKeys) samples.push(...sampleStates(spec, 2));
  }
  save('game/plain.json', 'game', plain);

  const cards = o.cards ?? modifierRegistry.getAll().map(def => def.id).sort();
  for (const id of cards) if (!modifierRegistry.get(id)) throw new Error(`Unknown card id: ${id}`);
  for (const id of cards) {
    const shared = getDraftScope(id) === 'shared';
    const list = [];
    for (let n = 0; n < o.gamesPerCard; n++) {
      const side = shared ? 'white' : (['white', 'black', 'both'] as const)[n % 3];
      const picks = side === 'both'
        ? [{ id, sourceColor: 'white' as const }, { id, sourceColor: 'black' as const }]
        : [{ id, sourceColor: side }];
      const spec: VectorGameSpec = { seed: 10_000 + n, picks, bots: bots(n), maxPlies: o.maxPlies };
      list.push(gameVector(`${id}-${side}-${n}`, spec));
      if (n === 0) {
        const states = sampleStates(spec, 2);
        samples.push(...states);
        odd.push(...states.filter(isOdd));
      }
    }
    save(`game/${id}.json`, 'game', list);
  }

  // Position keys: spread over plain and card games.
  const keyStates = spread(samples, o.positionKeys);
  save('position_key.json', 'position_key', keyStates.map((state, i) => ({ kind: 'position_key', name: `key-${i}`, state: stateVector(state), key: positionKey(state) })));

  // Perft: the published positions, then odd boards from card games (fairy pieces, wide boards, voids).
  // The counts come from game-core; a mismatch with the published numbers is an engine bug, so stop.
  const perftList: unknown[] = STANDARD_PERFT.map(([name, fen, published]) => {
    const nodes = published.slice(0, o.perftDepth).map((_, d) => perft(fromFen(fen), d + 1));
    if (nodes.some((n, d) => n !== published[d])) throw new Error(`perft ${name}: game-core gives ${nodes}, published ${published}`);
    return { kind: 'perft', name, fen, state: stateVector(fromFen(fen)), nodes };
  });
  for (const [i, state] of spread(odd, o.perftOdd).entries()) {
    const nodes = [];
    for (let d = 1; d <= o.perftOddDepth; d++) nodes.push(perft(state, d));
    perftList.push({ kind: 'perft', name: `odd-${i}`, state: stateVector(state), nodes });
  }
  save('perft.json', 'perft', perftList);

  // Bots: the move Egg and Chick pick from sampled positions (their random source is the state's seed).
  const botList = [];
  const botStates = spread(samples.filter(s => s.status === 'active'), o.botsPerBot);
  for (const bot of ['egg', 'chick'] as const) {
    for (const [i, state] of botStates.entries()) {
      const move = bot === 'egg' ? getEggBotMove(state, state.turn) : getChickBotMove(state, state.turn);
      botList.push({ kind: 'bot', name: `${bot}-${i}`, bot, state: stateVector(state), move });
    }
  }
  save('bot.json', 'bot', botList);

  save('draft.json', 'draft', draftVectors(o.drafts));

  const { commit, ...settings } = o;
  return { format: VECTOR_FORMAT, pg2_commit: commit, counts, files, pending: PENDING_KINDS, options: settings };
}

/** States from a game at a few points along it (not the start). */
function sampleStates(spec: VectorGameSpec, count: number): GameState[] {
  const { start, actions } = playVectorGame(spec);
  const picks = new Set<number>();
  for (let k = 1; k <= count; k++) picks.add(Math.max(1, Math.floor((actions.length * k) / (count + 1))));
  const states: GameState[] = [];
  let state = start;
  actions.forEach((action, i) => {
    state = applyVectorAction(state, action);
    if (picks.has(i + 1)) states.push(state);
  });
  return states;
}

/** `count` items evenly spread over `list`. */
function spread<T>(list: T[], count: number): T[] {
  if (list.length <= count) return list;
  const out: T[] = [];
  for (let i = 0; i < count; i++) out.push(list[Math.floor((i * list.length) / count)]);
  return out;
}
