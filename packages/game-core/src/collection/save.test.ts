import { describe, expect, it } from 'vitest';
import { ACHIEVEMENTS } from '../achievements/data';
import { applyGame, emptyProgress } from '../achievements/progress';
import type { GameFacts } from '../achievements/facts';
import { COLLECTION, getItem } from './catalog';
import {
  achievementReward, achievementRewards,
  emptyProgression,
  grantItems,
  mergeProgression,
  normalizeProgression,
  ownedItems,
  ownsItem,
  ownedSkins,
  rewardsFor,
} from './save';

// A Story-only item for the tests. Uses a real catalog entry when one exists.
const storyItem = COLLECTION.find(item => item.source.type !== 'default' && item.source.type !== 'achievement')?.id;

describe('achievement rewards', () => {
  it('every reward is a catalog item that names its achievement', () => {
    for (const def of ACHIEVEMENTS.filter(def => def.reward)) {
      for (const reward of typeof def.reward === 'string' ? [def.reward] : def.reward!) {
        const item = getItem(reward);
        expect(item, def.id).toBeDefined();
        expect(item!.source).toMatchObject({ type: 'achievement', ref: def.id });
      }
    }
  });

  it('every achievement item is given by its achievement', () => {
    for (const item of COLLECTION.filter(item => item.source.type === 'achievement')) {
      expect(achievementRewards(item.source.ref!), item.id).toContain(item.id);
    }
  });

  it('unlocking an achievement gives its item, once', () => {
    const facts: GameFacts = {
      gameId: 'g1', opponent: 'bot', matchMode: 'quick', ranked: false, bot: 'pigeon', friendChallenge: false,
      result: 'win', ending: 'checkmate', drawReason: null, myMoves: 30, piecesLost: 0, maxDeficit: 0, enPassant: 1,
      promotions: [], piecesLeft: 16, modifiers: [], drafted: null, draftCost: 0, usedRandom: false, fog: false,
      cursed: false, timeControl: 'untimed', clockLeftMs: null,
    };
    const first = applyGame(emptyProgress(), facts, '2026-12-01T00:00:00Z').progress;
    expect(rewardsFor(first.unlocked)).toContain('title:fowl_player');
    const owned = ownedItems(emptyProgression(), first.unlocked);
    expect(owned['title:fowl_player']).toBe('2026-12-01T00:00:00Z');
    const again = applyGame(first, { ...facts, gameId: 'g2' }, '2026-12-02T00:00:00Z').progress;
    expect(ownedItems(emptyProgression(), again.unlocked)['title:fowl_player']).toBe('2026-12-01T00:00:00Z');
    expect(rewardsFor(again.unlocked).filter(id => id === 'title:fowl_player')).toHaveLength(1);
  });
});

describe('progression save', () => {
  it('everyone owns the starter items', () => {
    expect(ownsItem('pieces:classic', emptyProgression(), {})).toBe(true);
    expect(ownsItem('title:knightmare', emptyProgression(), {})).toBe(false);
    expect(ownsItem('title:knightmare', emptyProgression(), { ach_knightmare: 'x' })).toBe(true);
  });

  it('drops unknown, starter and achievement ids from a sent save', () => {
    const save = normalizeProgression({ found: { 'board:nope': 'x', 'pieces:classic': 'x', 'title:knightmare': 'x', bad: 3 } });
    expect(save.found).toEqual({});
    expect(normalizeProgression('junk')).toEqual(emptyProgression());
  });

  it('checks dates and keeps only Story items from a browser', () => {
    const now = '2026-12-03T00:00:00.000Z';
    const sent = { found: { 'board:playroom': '', 'pieces:crayon': '2099-01-01', 'pieces:fungal': '2026-11-01T00:00:00Z' } };
    const save = normalizeProgression(sent, { trusted: false }, now);
    expect(save.found).toEqual({ 'board:playroom': now, 'pieces:crayon': now, 'pieces:fungal': '2026-11-01T00:00:00.000Z' });
  });

  it('never takes Mastery XP from a browser', () => {
    const sent = { mastery: { cards: { 'MOD-A002': { xp: 999999, day: '2026-12-01', dayXp: 0 } }, challenges: { day: '9999-12-31', count: 0 } } };
    expect(normalizeProgression(sent, { trusted: false }).mastery).toEqual(emptyProgression().mastery);
    expect(normalizeProgression(sent).mastery.cards['MOD-A002'].xp).toBe(999999);
  });

  it('a browser cannot claim the Monocle or drops, or win avatar merges with a future date', () => {
    const now = '2026-12-03T00:00:00.000Z';
    expect(normalizeProgression({ found: { 'avatar:viktors_monocle': now } }, { trusted: false }, now).found).toEqual({});
    // Drops come only from server-checked runs; Tower clears still carry over from a browser.
    expect(normalizeProgression({ found: { 'trinket:slow_motion': now } }, { trusted: false }, now).found).toEqual({});
    // Tower frames come only from the server (checked runs, or its backfill of old clears).
    expect(normalizeProgression({ found: { 'frame:tower5': now } }, { trusted: false }, now).found).toEqual({});
    const forged = normalizeProgression({ avatar: { parts: { head: 'avatar:beanie' }, at: '9999-12-31T00:00:00Z' } }, { trusted: false }, now);
    expect(forged.avatar.at).toBe(now);
    const oldStyle = normalizeProgression({ avatar: { parts: {}, at: 'Thu, 01 Jan 1970 00:00:00 GMT' } }, { trusted: false }, now);
    expect(oldStyle.avatar.at).toBe('1970-01-01T00:00:00.000Z');
    const later = normalizeProgression({ avatar: { parts: { head: 'avatar:winter_beanie' }, at: '2026-12-04T00:00:00.000Z' } });
    expect(mergeProgression(later, oldStyle).avatar.parts.head).toBe('avatar:winter_beanie');
  });

  it('grants a found item once and keeps the first date', () => {
    if (!storyItem) return;
    const one = grantItems(emptyProgression(), [storyItem, storyItem], 'a');
    expect(one.added).toEqual([storyItem]);
    const two = grantItems(one.save, [storyItem], 'b');
    expect(two.added).toEqual([]);
    expect(two.save.found[storyItem]).toBe('a');
  });

  it('does not grant achievement rewards or unknown ids directly', () => {
    expect(grantItems(emptyProgression(), ['title:knightmare', 'nope']).added).toEqual([]);
  });

  it('a card the player cleared stays cleared after a merge', () => {
    const server = normalizeProgression({ sockets: { 'MOD-C009': ['trinket:warm_up', null] } });
    const edited = normalizeProgression({ sockets: { 'MOD-C009': [null, null] } });
    expect(mergeProgression(server, edited).sockets['MOD-C009']).toEqual([null, null]);
  });

  it('merges keeping the earliest date', () => {
    const a = { ...emptyProgression(), found: { x: '2026-02-01' } };
    const b = { ...emptyProgression(), found: { x: '2026-01-01', y: '2026-03-01' } };
    expect(mergeProgression(a, b).found).toEqual({ x: '2026-01-01', y: '2026-03-01' });
  });

  it('limits a skin choice to owned sets, per type', () => {
    const owned = { 'pieces:classic': '', 'board:harbour': '', 'move:glide': '', 'piece:pigeon:knight': 'x' };
    const choice = ownedSkins({ pieces: 'pigeon', board: 'park', move: 'ripple', mix: { knight: 'pigeon', pawn: 'tournament' } }, owned);
    expect(choice).toEqual({ pieces: 'classic', board: 'harbour', move: 'glide', mix: { knight: 'pigeon' } });
  });
});
