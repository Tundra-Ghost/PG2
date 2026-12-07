import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  DROP_POOL,
  canMoveTo,
  chessEngine,
  fastForwardRun,
  getArchivistView,
  getEggBotMove,
  getFlockView,
  getPigeonBotMove,
  lockedPicks,
  loadoutBlocker,
  matchOpponentCards,
  readProof,
  simulateStoryRun,
  verifyStoryRun,
  replayStoryMatch,
  resolveBossChoice,
  resolvePlayerChoice,
  storyMatchResult,
  storyMatchSetup,
  withNapkins,
  type GameState,
  type TowerId,
} from '@pigeon-chess/game-core';
import type { StoryMatchSpec } from '../components/Story/StoryScreen';
import type { SavedAction } from '../savedBotGames';
import type { StorySave } from './storySave';

/**
 * Story matches saved mid-way: a reload or a closed tab picks the match up where
 * it stopped, boss state included, and the run still checks out on the server.
 */

vi.mock('../progression', () => ({ STORY_PAID_EVENT: 'story-paid', reportItemsFound: () => undefined, reportStoryDrop: () => undefined }));
vi.mock('../online/account', () => ({ syncStoryRun: () => Promise.resolve(null) }));

const store = new Map<string, string>();
vi.stubGlobal('localStorage', {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => store.set(k, v),
  removeItem: (k: string) => store.delete(k),
});

const { applyRunAction, beginStoryMatch, clearStoryMatch, finishStoryMatch, newRun, readStoryMatch, readStorySave, rebuildStoryMatch, savedStoryMatchId, sessionOf, storyMatchIsWaiting, updateStoryMatch, updateStoryMatchLines, updateStoryMatchVoice, writeStorySave } = await import('./storySave');
const { applyAction, startMatchState } = await import('../savedBotReplay');
const devStory = await import('./devStory');
const { newStoryVoiceMemory, restoreStoryVoiceMemory, storyMoveLines } = await import('./storyVoices');

/** A save with the Towers below cleared and a run at the boss's door. */
function atTheBoss(tower: TowerId, seed = 4242): StorySave {
  const below = ([1, 2, 3, 4] as TowerId[]).filter(t => t < tower);
  const base: StorySave = { record: null, prestige: 0, runsFinished: below.length, cleared: below, towerRuns: Object.fromEntries(below.map(t => [t, 1])), paidRunId: null };
  const started = newRun(base, tower);
  // A fixed seed, so the fight plays the same every time.
  let save: StorySave = { ...started, record: fastForwardRun({ ...started.record!, seed }, 'boss').record };
  const session = sessionOf(save.record!);
  const boss = session.map.floors.flat().find(n => n.type === 'boss' && canMoveTo(session.map, session.at, n.id))!;
  save = applyRunAction(save, { t: 'go', nodeId: boss.id }).save;
  writeStorySave(save);
  return save;
}

/** The spec the Story screen hands the app for the match waiting, as an honest player picks. */
function specFor(save: StorySave): StoryMatchSpec {
  const session = sessionOf(save.record!);
  const setup = storyMatchSetup(session, save.record!)!;
  const cards = lockedPicks(session.run.loadout);
  for (const id of session.run.loadout) if (!loadoutBlocker(id, cards, setup.input)) cards.push(id);
  return {
    viktor: setup.viktor,
    tower: session.run.tower,
    npcId: setup.npc.id,
    npcName: setup.npc.name,
    bot: setup.npc.bot,
    playerCards: cards,
    playerExtra: setup.viktorExtra,
    opponentCards: matchOpponentCards(setup, cards),
    seed: setup.seed,
    relics: [...setup.relics],
    trinkets: [],
    boss: setup.kind === 'boss',
  };
}

/** The board as the app builds it live: started, then each action applied in turn. */
function liveStart(id: string, spec: StoryMatchSpec): GameState {
  return startMatchState(id, spec.seed, [...spec.playerCards, ...(spec.playerExtra ?? [])], spec.opponentCards, spec.relics, spec.viktor ?? 'white');
}

/** Plays on with bots, as the app would, until `until` says stop or the match ends. */
function playOn(state: GameState, actions: SavedAction[], viktor: 'white' | 'black', until: (s: GameState, n: number) => boolean): GameState {
  while (state.status === 'active' && !until(state, actions.length) && actions.length < 400) {
    const choice = resolveBossChoice(state) ?? resolvePlayerChoice(state);
    let action: SavedAction | null;
    if (choice) action = { t: 'bossChoice', choice };
    else {
      const move = state.turn === viktor ? getPigeonBotMove(state, viktor, { depth: 1, timeBudgetMs: Infinity }) : getEggBotMove(state, state.turn);
      action = move ? { t: 'move', move } : chessEngine.canShooGerald(state) ? { t: 'shoo' } : null;
    }
    if (!action) break;
    const next = applyAction(state, action);
    if (!next) break;
    actions.push(action);
    state = next;
  }
  return state;
}

describe('a Story match saved mid-way', () => {
  beforeEach(() => store.clear());

  it('a reload in the middle of a Flock fight picks up the same board, phase and voters; the run still checks out', () => {
    const save = atTheBoss(5);
    const spec = specFor(save);
    expect(spec.npcId).toBe('npc:flock');
    beginStoryMatch('m1', spec, '2026-12-04T10:00:00.000Z');

    // Play into the fight, past the first rounds, saving after every action as the app does.
    const actions: SavedAction[] = [];
    let live = liveStart('m1', spec);
    live = playOn(live, actions, spec.viktor ?? 'white', (s, n) => {
      updateStoryMatch('m1', actions);
      return n >= 30 && (getFlockView(s)?.round ?? 0) >= 3;
    });
    expect(live.status).toBe('active');
    const before = getFlockView(live)!;
    expect(before.round).toBeGreaterThanOrEqual(3);

    // The tab closes. The next visit finds the match and rebuilds it.
    const saved = readStoryMatch();
    expect(saved?.id).toBe('m1');
    expect(saved?.actions).toHaveLength(actions.length);
    const resumed = rebuildStoryMatch(saved!)!;
    expect(resumed.board).toEqual(live.board);
    expect(resumed.turn).toBe(live.turn);
    expect(resumed.moveHistory).toHaveLength(live.moveHistory.length);
    const after = getFlockView(resumed)!;
    expect({ round: after.round, sitting: after.sitting, tally: after.tally, motion: after.motion, voters: after.voters, bread: after.bread }).toEqual({
      round: before.round,
      sitting: before.sitting,
      tally: before.tally,
      motion: before.motion,
      voters: before.voters,
      bread: before.bread,
    });

    // Play on from the resumed board to the end, and record the match on the run.
    const all = [...saved!.actions];
    let end = playOn(resumed, all, spec.viktor ?? 'white', () => false);
    if (end.status === 'active') {
      all.push({ t: 'resign', color: spec.viktor ?? 'white' } as unknown as SavedAction);
      end = rebuildStoryMatch({ ...saved!, actions: all })!;
    }
    const result = storyMatchResult(end, spec.viktor)!;
    const proof = { cards: spec.playerCards, trinkets: [], actions: all };

    // The server plays the match again from the run, as verifyStoryRun does, and gets the same result.
    // (The dev fast-forward before the boss has no moves, so only this match is checked.)
    const setup = storyMatchSetup(sessionOf(readStorySave().record!), readStorySave().record!)!;
    const replayed = replayStoryMatch({ ...setup, opponentCards: matchOpponentCards(setup, proof.cards) }, readProof(proof, setup.viktor)!);
    expect(replayed && storyMatchResult(replayed, setup.viktor)).toBe(result);

    finishStoryMatch(result, proof);
    expect(savedStoryMatchId()).toBeNull();
    expect(readStorySave().record!.actions.slice(-1)[0]).toMatchObject({ t: 'match', result });
  }, 120_000);

  it("a reload during the Flock fight's sitting 2 picks up the same fight, voices included, and the run still checks out", () => {
    // Seed 5152: on the longer Tower 5 map this fight reaches sitting 2 (5151 was mated first).
    const save = atTheBoss(5, 5152);
    const spec = specFor(save);
    expect(spec.npcId).toBe('npc:flock');
    const viktor = spec.viktor ?? 'white';
    // Tutorial tips are said once per fight: the saved memory is what keeps them from repeating.
    const voiceSpec = { ...spec, subtitles: false, tutorial: true };
    beginStoryMatch('m11', spec, '2026-12-04T10:00:00.000Z');

    // Play into sitting 2 and a few actions past its start, saving and speaking after every action as the app does.
    const actions: SavedAction[] = [];
    const memory = newStoryVoiceMemory();
    let live = liveStart('m11', spec);
    let enteredAt = -1;
    while (live.status === 'active' && actions.length < 400) {
      const step: SavedAction[] = [];
      const next = playOn(live, step, viktor, (_, n) => n >= 1);
      if (!step.length) break;
      actions.push(step[0]);
      storyMoveLines(voiceSpec, live, next, memory);
      updateStoryMatch('m11', actions);
      updateStoryMatchVoice('m11', memory);
      live = next;
      const sitting = getFlockView(live)!.sitting;
      if (sitting === 2 && enteredAt < 0) enteredAt = actions.length;
      if (sitting === 2 && actions.length >= enteredAt + 4) break;
    }
    expect(live.status).toBe('active');
    expect(getFlockView(live)!.sitting).toBe(2);

    // The tab closes in sitting 2. The next visit rebuilds the same fight.
    const saved = readStoryMatch()!;
    expect(saved.actions).toHaveLength(actions.length);
    expect(saved.voice).toEqual(memory);
    expect(memory.tipsShown?.length).toBeGreaterThan(0);
    const resumed = rebuildStoryMatch(saved)!;
    expect(resumed.board).toEqual(live.board);
    expect(resumed.turn).toBe(live.turn);
    expect(getFlockView(resumed)).toEqual(getFlockView(live));

    // Played on, the resumed fight and the unbroken one move and speak the same.
    const restored = restoreStoryVoiceMemory(saved.voice, resumed.moveHistory.length);
    const more: SavedAction[] = [];
    let a = live;
    let b = resumed;
    const said: string[] = [];
    const resaid: string[] = [];
    while (a.status === 'active' && more.length < 400) {
      const step: SavedAction[] = [];
      const nextA = playOn(a, step, viktor, (_, n) => n >= 1);
      if (!step.length) break;
      const nextB = applyAction(b, step[0])!;
      said.push(...storyMoveLines(voiceSpec, a, nextA, memory).map(l => l.id));
      resaid.push(...storyMoveLines(voiceSpec, b, nextB, restored).map(l => l.id));
      more.push(step[0]);
      a = nextA;
      b = nextB;
      expect(b.board).toEqual(a.board);
    }
    expect(resaid).toEqual(said);
    expect(getFlockView(b)).toEqual(getFlockView(a));

    // The match ends and the server, replaying it from the run, gets the same result.
    const all = [...saved.actions, ...more];
    let end = b;
    if (end.status === 'active') {
      all.push({ t: 'resign', color: viktor } as unknown as SavedAction);
      end = rebuildStoryMatch({ ...saved, actions: all })!;
    }
    const result = storyMatchResult(end, spec.viktor)!;
    const proof = { cards: spec.playerCards, trinkets: [], actions: all };
    const setup = storyMatchSetup(sessionOf(readStorySave().record!), readStorySave().record!)!;
    const replayed = replayStoryMatch({ ...setup, opponentCards: matchOpponentCards(setup, proof.cards) }, readProof(proof, setup.viktor)!);
    expect(replayed && storyMatchResult(replayed, setup.viktor)).toBe(result);
    finishStoryMatch(result, proof);
    expect(savedStoryMatchId()).toBeNull();
    expect(readStorySave().record!.actions.slice(-1)[0]).toMatchObject({ t: 'match', result });
  }, 240_000);

  it('a whole run with a match resumed half way still checks out on the server', () => {
    const fresh = newRun(readStorySave(), 1);
    let save: StorySave = { ...fresh, record: { ...fresh.record!, seed: 777 } };
    // Play the run with bots up to its second match, with every match's moves kept.
    for (let n = 1; n < 40; n++) {
      const played = simulateStoryRun(save.record!, n);
      const matches = played.record.actions.filter(a => a.t === 'match').length;
      if (played.session.pending.t === 'match' && matches === 1) {
        save = { ...save, record: played.record };
        break;
      }
    }
    writeStorySave(save);
    const spec = specFor(save);
    beginStoryMatch('m6', spec, '2026-12-04T10:00:00.000Z');
    const actions: SavedAction[] = [];
    playOn(liveStart('m6', spec), actions, spec.viktor ?? 'white', (_, n) => n >= 10);
    updateStoryMatch('m6', actions);

    const saved = readStoryMatch()!;
    const all = [...saved.actions];
    let end = playOn(rebuildStoryMatch(saved)!, all, spec.viktor ?? 'white', () => false);
    if (end.status === 'active') {
      all.push({ t: 'resign', color: spec.viktor ?? 'white' } as unknown as SavedAction);
      end = rebuildStoryMatch({ ...saved, actions: all })!;
    }
    const result = storyMatchResult(end, spec.viktor)!;
    finishStoryMatch(result, { cards: spec.playerCards, trinkets: [], actions: all });
    const verified = verifyStoryRun(readStorySave().record!);
    expect(verified.ok ? null : verified).toBeNull();
    if (verified.ok) expect(verified.matches.slice(-1)[0]?.result).toBe(result);
  }, 120_000);

  it('a match as Black with a Trinket comes back the same, and its run checks out', () => {
    // A Tower 2 run played with bots up to a match where Viktor is Black.
    const fresh = newRun({ ...readStorySave(), cleared: [1], runsFinished: 1, towerRuns: { 1: 1 } }, 2);
    let save: StorySave = { ...fresh, record: { ...fresh.record!, seed: 31337 } };
    let found = false;
    for (let n = 1; n < 80 && !found; n++) {
      const played = simulateStoryRun(save.record!, n);
      const setup = played.session.pending.t === 'match' ? storyMatchSetup(played.session, played.record) : null;
      if (setup?.viktor === 'black') {
        save = { ...save, record: played.record };
        found = true;
      }
    }
    expect(found).toBe(true);
    writeStorySave(save);
    const plain = specFor(save);
    expect(plain.viktor).toBe('black');
    // The app puts Trinkets on top of the run's relics.
    const trinket = DROP_POOL[0];
    const spec: StoryMatchSpec = { ...plain, relics: [...plain.relics, trinket], trinkets: [trinket] };
    beginStoryMatch('m7', spec, '2026-12-04T10:00:00.000Z');
    const actions: SavedAction[] = [];
    const live = playOn(liveStart('m7', spec), actions, 'black', (_, n) => n >= 10);
    updateStoryMatch('m7', actions);

    const saved = readStoryMatch()!;
    const resumed = rebuildStoryMatch(saved)!;
    expect(resumed.board).toEqual(live.board);
    expect(resumed.turn).toBe(live.turn);
    // Event ids are random labels, not game state.
    const events = (s: GameState) => s.eventHistory.map(({ id: _id, ...rest }) => rest);
    expect(events(resumed)).toEqual(events(live));
  }, 120_000);

  it("the Archivist's Script, a boss choice, comes back with the match", () => {
    const save = atTheBoss(2);
    const spec = specFor(save);
    beginStoryMatch('m2', spec, '2026-12-04T10:00:00.000Z');
    const actions: SavedAction[] = [];
    const live = playOn(liveStart('m2', spec), actions, spec.viktor ?? 'white', (_, n) => n >= 12);
    updateStoryMatch('m2', actions);
    expect(actions.some(a => a.t === 'bossChoice')).toBe(true);
    const resumed = rebuildStoryMatch(readStoryMatch()!)!;
    expect(resumed.board).toEqual(live.board);
    expect(getArchivistView(resumed)).toEqual(getArchivistView(live));
  }, 60_000);

  it('is dropped once the run moves past it, or for another run', () => {
    const save = atTheBoss(1);
    beginStoryMatch('m3', specFor(save), '2026-12-04T10:00:00.000Z');
    expect(readStoryMatch()?.id).toBe('m3');
    // The run moved on without this match (it was recorded some other way).
    applyRunAction(readStorySave(), { t: 'abandon' });
    expect(readStoryMatch()).toBeNull();
    expect(savedStoryMatchId()).toBeNull();

    writeStorySave(atTheBoss(1));
    beginStoryMatch('m4', specFor(readStorySave()), '2026-12-04T10:00:00.000Z');
    writeStorySave(newRun(readStorySave(), 1));
    expect(readStoryMatch()).toBeNull();
  }, 60_000);

  it('keeps the Story lines with the match, read and unread, across later moves (#510)', () => {
    const save = atTheBoss(1);
    beginStoryMatch('m8', specFor(save), '2026-12-04T10:00:00.000Z');
    const base = { order: 1, ply: 0, source: 'bot' as const, sourceLabel: 'Story', avatarLabel: 'W' };
    const read = { ...base, id: 'story-m8-0-0-p1.0', author: 'Wren', text: 'Hello.', shownInDialogue: true, spokenLive: true };
    const unread = { ...base, id: 'story-m8-0-1-p1.1', order: 2, author: 'Wren', text: 'Your move.' };
    updateStoryMatchLines('m8', [read, unread]);
    // A move saved after the lines keeps them.
    updateStoryMatch('m8', [{ t: 'shoo' }]);
    expect(readStoryMatch()?.lines).toEqual([read, unread]);
    // Lines for another match are not kept.
    updateStoryMatchLines('other', []);
    expect(readStoryMatch()?.lines).toHaveLength(2);
    // A damaged line is dropped; the match and the good lines stay.
    const key = 'pigeon-chess:story:match:v1';
    store.set(key, JSON.stringify({ ...JSON.parse(store.get(key)!), lines: [read, { id: 7 }, null] }));
    expect(readStoryMatch()?.lines).toEqual([read]);
  }, 60_000);

  it("keeps what Wren already announced, so her lines after a reload are the same as without one", () => {
    const save = atTheBoss(1);
    const spec = specFor(save);
    expect(spec.npcId).toBe('npc:wren');
    beginStoryMatch('m9', spec, '2026-12-04T10:00:00.000Z');
    const viktor = spec.viktor ?? 'white';
    const voiceSpec = { ...spec, subtitles: false };
    // Play on, speaking after every action and saving the voices as the app does.
    const actions: SavedAction[] = [];
    const memory = newStoryVoiceMemory();
    let live = liveStart('m9', spec);
    live = playOn(live, actions, viktor, (s, n) => {
      updateStoryMatch('m9', actions);
      return n >= 24;
    });
    // playOn speaks nothing itself: replay the actions once more to drive the voices in order.
    let state = liveStart('m9', spec);
    for (const action of actions) {
      const next = applyAction(state, action)!;
      storyMoveLines(voiceSpec, state, next, memory);
      state = next;
    }
    updateStoryMatchVoice('m9', memory);
    expect(memory.announced).toBeGreaterThanOrEqual(1);

    // A reload: the voices come back from the save.
    const saved = readStoryMatch()!;
    expect(saved.voice).toEqual(memory);
    const restored = restoreStoryVoiceMemory(saved.voice, rebuildStoryMatch(saved)!.moveHistory.length);
    // From here, the resumed match says exactly what the unbroken one says.
    const more: SavedAction[] = [...actions];
    const end = playOn(live, more, viktor, (_, n) => n >= actions.length + 16);
    let a = live;
    let b = rebuildStoryMatch(saved)!;
    const said: string[] = [];
    const resaid: string[] = [];
    for (const action of more.slice(actions.length)) {
      const nextA = applyAction(a, action)!;
      const nextB = applyAction(b, action)!;
      said.push(...storyMoveLines(voiceSpec, a, nextA, memory).map(l => l.id));
      resaid.push(...storyMoveLines(voiceSpec, b, nextB, restored).map(l => l.id));
      a = nextA;
      b = nextB;
    }
    expect(end.moveHistory.length).toBeGreaterThan(live.moveHistory.length);
    expect(resaid).toEqual(said);
    expect(restored.announced).toBe(memory.announced);
  }, 120_000);

  it('a restored voice memory counts the plies on the board as spoken, also after an undo or with no save', () => {
    const afterUndo = restoreStoryVoiceMemory({ ...newStoryVoiceMemory(), spokenPly: 6, announced: 2, tipsShown: ['pretend'] }, 10);
    expect(afterUndo).toMatchObject({ spokenPly: 10, announced: 2, tipsShown: ['pretend'] });
    expect(restoreStoryVoiceMemory({ ...newStoryVoiceMemory(), spokenPly: 12 }, 10).spokenPly).toBe(12);
    expect(restoreStoryVoiceMemory(undefined, 4)).toEqual({ ...newStoryVoiceMemory(), spokenPly: 4 });
  });

  it('drops a damaged voice save but keeps the match', () => {
    beginStoryMatch('m10', specFor(atTheBoss(1)), '2026-12-04T10:00:00.000Z');
    updateStoryMatchVoice('m10', { ...newStoryVoiceMemory(), announced: 2 });
    expect(readStoryMatch()?.voice?.announced).toBe(2);
    const key = 'pigeon-chess:story:match:v1';
    store.set(key, JSON.stringify({ ...JSON.parse(store.get(key)!), voice: { announced: 'two' } }));
    expect(readStoryMatch()?.id).toBe('m10');
    expect(readStoryMatch()?.voice).toBeUndefined();
  }, 60_000);

  it('knows when the run no longer waits for a match another tab already played', () => {
    const save = atTheBoss(1);
    const spec = specFor(save);
    expect(storyMatchIsWaiting(spec)).toBe(true);
    applyRunAction(readStorySave(), { t: 'abandon' });
    expect(storyMatchIsWaiting(spec)).toBe(false);
  }, 60_000);

  it('only the match that was begun is updated, and clearing forgets it', () => {
    const save = atTheBoss(1);
    beginStoryMatch('m5', specFor(save), '2026-12-04T10:00:00.000Z');
    updateStoryMatch('other', [{ t: 'shoo' }]);
    expect(readStoryMatch()?.actions).toEqual([]);
    clearStoryMatch();
    expect(readStoryMatch()).toBeNull();
  }, 60_000);
});

describe('a Story match with Napkins, saved mid-way', () => {
  beforeEach(() => store.clear());

  /** A Tower 1 run with the shop (as the dev flag gives it), standing on its first match. */
  function shopMatch(): StorySave {
    const { devStorySave } = devStory;
    let save = devStorySave({ record: null, prestige: 0, runsFinished: 0, cleared: [], paidRunId: null }, { tower: 1, to: 'start', shop: true });
    writeStorySave(save);
    const pick = sessionOf(save.record!).pending;
    save = applyRunAction(save, { t: 'start', cardId: pick.t === 'startPick' ? pick.offer[0] : '' }).save;
    const session = sessionOf(save.record!);
    const node = session.map.floors[0].find(n => canMoveTo(session.map, session.at, n.id))!;
    save = applyRunAction(save, { t: 'go', nodeId: node.id }).save;
    writeStorySave(save);
    return save;
  }

  it('resumes with Napkins on, before and after one is played, as the live match had them', () => {
    const save = shopMatch();
    const spec: StoryMatchSpec = { ...specFor(save), napkins: [] };
    expect(storyMatchSetup(sessionOf(save.record!), save.record!)!.napkins).toBe(true);
    beginStoryMatch('n1', spec, '2026-12-05T10:00:00.000Z');
    const live = withNapkins(liveStart('n1', spec), spec.viktor ?? 'white');

    // Nothing played yet: the rebuilt board still has Napkins on.
    updateStoryMatch('n1', []);
    expect(rebuildStoryMatch(readStoryMatch()!)?.napkins).toBeTruthy();

    // A Pep Talk played: the rebuilt board replays it.
    const pawn = spec.viktor === 'black' ? 'e7' : 'e2';
    const action: SavedAction = { t: 'napkin', id: 'napkin:pep-talk', targets: [pawn] };
    expect(applyAction(live, action)).not.toBeNull();
    updateStoryMatch('n1', [action]);
    expect(rebuildStoryMatch(readStoryMatch()!)?.napkins?.played).toBe('napkin:pep-talk');
  });
});
