import { describe, expect, it } from 'vitest';
import upgradesJson from '../../data/upgrades.json';
import {
  activeQuirk,
  activeStyle,
  matchQuirks,
  matchStyles,
  normalizePicks,
  parseQuirkChoice,
  pendingQuirkChoices,
  quirkChoiceRelic,
  quirkNeedsChoice,
  prunePicks,
  quirkOf,
  quirksAllowed,
  quirksFor,
  quirkValue,
  sharedQuirk,
  stylesFor,
  upgradeDataProblems,
} from './quirks';
import { emptyMastery, MASTERY_LEVELS, type MasterySave } from './mastery';
import { emptyProgression, mergeProgression, normalizeProgression } from './save';
import { trinketDelta } from './trinkets';
import { gameFacts } from '../achievements/facts';
import { withRelics } from '../engine/relics';
import { makeEmptyState, makePiece } from '../modifiers/testHelpers';
import '../modifiers/index';

const LAVA = 'MOD-A002';
const YEET = 'MOD-C009';
const CLOAK = 'MOD-D009';
const HATOFUL = 'MOD-E001';

function masteryAt(levels: Record<string, number>): MasterySave {
  const save = emptyMastery();
  for (const [card, level] of Object.entries(levels)) save.cards[card] = { xp: MASTERY_LEVELS[level - 1], day: '2026-12-01', dayXp: 0 };
  return save;
}

describe('upgrades data', () => {
  it('has no problems: 3 Quirks (2 on the Cloak) and 2 Styles per card, one line each, small number changes', () => {
    expect(upgradeDataProblems()).toEqual([]);
  });

  it('covers the five launch cards and leaves YOU DIED out until its base is fixed', () => {
    const quirks = (upgradesJson as { quirks: Record<string, unknown> }).quirks;
    expect(Object.keys(quirks).sort()).toEqual(['MOD-A002', 'MOD-A014', 'MOD-C009', 'MOD-D009', 'MOD-E001']);
    expect(quirksFor('MOD-B001')).toEqual([]);
    // Second Bonfire was cut (balance report, Launch set and Quirks).
    expect(JSON.stringify(upgradesJson)).not.toContain('bonfire');
  });

  it('keeps the balance analyst\'s numbers in data: Carrier Pigeon every 8 rounds, Lone Bird every 4', () => {
    expect(quirkValue('quirk:hatoful_carrier', 'everyRounds')).toBe(8);
    expect(quirkValue('quirk:hatoful_lone_bird', 'everyRounds')).toBe(4);
    expect(() => quirkValue('quirk:hatoful_lone_bird', 'nope')).toThrow();
  });

  it('holds back no Quirk now; Tailor\'s Choice takes its choice at the start; Short Cloak, Long Shadow is dropped', () => {
    const waiting = Object.keys(upgradesJson.quirks).flatMap(card => quirksFor(card).filter(q => q.ready === false).map(q => q.id)).sort();
    expect(waiting).toEqual([]);
    expect(quirksFor(CLOAK).map(q => q.id)).toEqual(['quirk:cloak_tailors_choice', 'quirk:cloak_two']);
    expect(quirkNeedsChoice('quirk:cloak_tailors_choice')).toBe(true);
    expect(quirkNeedsChoice('quirk:cloak_two')).toBe(false);
    expect(quirkValue('quirk:cloak_tailors_choice', 'rounds')).toBe(8);
  });

  it('reads and writes start choices; a Quirk waits until its choice is there', () => {
    const entry = quirkChoiceRelic('quirk:cloak_tailors_choice', 'b1');
    expect(entry).toBe('choice:quirk:cloak_tailors_choice=b1');
    expect(parseQuirkChoice(entry)).toEqual({ quirk: 'quirk:cloak_tailors_choice', value: 'b1' });
    expect(parseQuirkChoice('quirk:cloak_two')).toBeNull();
    expect(parseQuirkChoice('choice:=b1')).toBeNull();
    expect(parseQuirkChoice('choice:quirk:cloak_tailors_choice=')).toBeNull();
    expect(pendingQuirkChoices(['quirk:cloak_tailors_choice', 'trinket:long_cloak'])).toEqual(['quirk:cloak_tailors_choice']);
    expect(pendingQuirkChoices(['quirk:cloak_tailors_choice', entry])).toEqual([]);
    expect(pendingQuirkChoices(['quirk:cloak_two'])).toEqual([]);
  });

  it('gives every launch card two Styles', () => {
    for (const card of [LAVA, 'MOD-A014', YEET, CLOAK, HATOFUL]) expect(stylesFor(card)).toHaveLength(2);
  });
});

describe('picks in the save', () => {
  it('keeps only ids that belong to their card, and never a Quirk still held back', () => {
    const picks = normalizePicks({
      [YEET]: { style: 'style:yeet_barge', quirk: 'quirk:yeet_long_throw' },
      [LAVA]: { style: 'style:yeet_barge', quirk: 'quirk:yeet_side_arm' },
      [CLOAK]: { quirk: 'quirk:cloak_short' },
      [HATOFUL]: { quirk: 'quirk:hatoful_carrier' },
      'MOD-NOPE': { quirk: 'quirk:yeet_long_throw' },
      'MOD-A014': 'junk',
    });
    expect(picks).toEqual({ [YEET]: { style: 'style:yeet_barge', quirk: 'quirk:yeet_long_throw' }, [LAVA]: {}, [CLOAK]: {}, [HATOFUL]: { quirk: 'quirk:hatoful_carrier' } });
  });

  it('a Style needs Mastery 2 and a Quirk needs Mastery 4', () => {
    const picks = { [YEET]: { style: 'style:yeet_barge', quirk: 'quirk:yeet_long_throw' } };
    expect(prunePicks(picks, masteryAt({ [YEET]: 1 }))).toEqual({ [YEET]: {} });
    expect(prunePicks(picks, masteryAt({ [YEET]: 3 }))).toEqual({ [YEET]: { style: 'style:yeet_barge' } });
    expect(prunePicks(picks, masteryAt({ [YEET]: 4 }))).toEqual(picks);
    expect(activeQuirk(YEET, picks, masteryAt({ [YEET]: 3 }))).toBeNull();
    expect(activeQuirk(YEET, picks, masteryAt({ [YEET]: 4 }))).toBe('quirk:yeet_long_throw');
    expect(activeStyle(YEET, picks, masteryAt({ [YEET]: 2 }))).toBe('style:yeet_barge');
  });

  it('a trusted save drops picks its Mastery has not unlocked', () => {
    const save = normalizeProgression({ mastery: masteryAt({ [YEET]: 3 }), picks: { [YEET]: { style: 'style:yeet_barge', quirk: 'quirk:yeet_long_throw' } } });
    expect(save.picks).toEqual({ [YEET]: { style: 'style:yeet_barge' } });
  });

  it('on the server, a browser\'s picks are checked against the server\'s Mastery, never the browser\'s', () => {
    const server = { ...emptyProgression(), mastery: masteryAt({ [YEET]: 4, [LAVA]: 2 }) };
    const sent = normalizeProgression(
      { mastery: masteryAt({ [LAVA]: 5 }), picks: { [YEET]: { quirk: 'quirk:yeet_side_arm' }, [LAVA]: { style: 'style:lava_cold', quirk: 'quirk:lava_slow_burn' } } },
      { trusted: false },
    );
    const merged = mergeProgression(server, sent);
    expect(merged.picks).toEqual({ [YEET]: { quirk: 'quirk:yeet_side_arm' }, [LAVA]: { style: 'style:lava_cold' } });
  });

  it('Quirks are free to switch: the newer pick wins a merge', () => {
    const mastery = masteryAt({ [YEET]: 4 });
    const base = { ...emptyProgression(), mastery, picks: { [YEET]: { quirk: 'quirk:yeet_long_throw' } } };
    const incoming = { ...emptyProgression(), picks: { [YEET]: { quirk: 'quirk:yeet_follow_through' } } };
    expect(mergeProgression(base, incoming).picks[YEET]).toEqual({ quirk: 'quirk:yeet_follow_through' });
  });

  it('matchQuirks and matchStyles bring one per drafted card', () => {
    const mastery = masteryAt({ [YEET]: 4, [LAVA]: 2, [CLOAK]: 5 });
    const picks = {
      [YEET]: { style: 'style:yeet_windup', quirk: 'quirk:yeet_side_arm' },
      [LAVA]: { style: 'style:lava_cold', quirk: 'quirk:lava_cool_shoes' },
      [CLOAK]: { quirk: 'quirk:cloak_two' },
    };
    expect(matchQuirks([YEET, LAVA, YEET], picks, mastery)).toEqual(['quirk:yeet_side_arm']);
    expect(matchQuirks([YEET, CLOAK], picks, mastery)).toEqual(['quirk:yeet_side_arm', 'quirk:cloak_two']);
    expect(matchStyles([YEET, LAVA, CLOAK], picks, mastery)).toEqual({ [YEET]: 'style:yeet_windup', [LAVA]: 'style:lava_cold' });
  });
});

describe('server checks for Story runs', () => {
  it('accepts only ready Quirks on brought cards, one per card, at Mastery 4', () => {
    const mastery = masteryAt({ [YEET]: 4, [LAVA]: 3 });
    expect(quirksAllowed([YEET], ['quirk:yeet_long_throw'], mastery)).toBe(true);
    expect(quirksAllowed([YEET], ['quirk:yeet_long_throw', 'quirk:yeet_side_arm'], mastery)).toBe(false);
    expect(quirksAllowed([LAVA], ['quirk:yeet_long_throw'], mastery)).toBe(false);
    expect(quirksAllowed([LAVA], ['quirk:lava_slow_burn'], mastery)).toBe(false);
    // The run's own matches may have pushed the card to Mastery 4.
    expect(quirksAllowed([LAVA], ['quirk:lava_slow_burn'], mastery, MASTERY_LEVELS[3] - MASTERY_LEVELS[2])).toBe(true);
    expect(quirksAllowed([HATOFUL], ['quirk:hatoful_carrier'], masteryAt({ [HATOFUL]: 5 }))).toBe(true);
    expect(quirksAllowed([CLOAK], ['quirk:cloak_tailors_choice'], masteryAt({ [CLOAK]: 5 }))).toBe(true);
    // Its start choice rides along: one, and only with the Quirk brought.
    const choice = quirkChoiceRelic('quirk:cloak_tailors_choice', 'b1');
    expect(quirksAllowed([CLOAK], ['quirk:cloak_tailors_choice', choice], masteryAt({ [CLOAK]: 5 }))).toBe(true);
    expect(quirksAllowed([CLOAK], [choice], masteryAt({ [CLOAK]: 5 }))).toBe(false);
    expect(quirksAllowed([CLOAK], ['quirk:cloak_tailors_choice', choice, quirkChoiceRelic('quirk:cloak_tailors_choice', 'c1')], masteryAt({ [CLOAK]: 5 }))).toBe(false);
    expect(quirksAllowed([CLOAK], ['quirk:cloak_two', quirkChoiceRelic('quirk:cloak_two', 'b1')], masteryAt({ [CLOAK]: 5 }))).toBe(false);
    // A dropped Quirk is refused too.
    expect(quirksAllowed([CLOAK], ['quirk:cloak_short'], masteryAt({ [CLOAK]: 5 }))).toBe(false);
    expect(quirksAllowed([YEET], ['trinket:warm_up'], mastery)).toBe(false);
  });
});

describe('Quirks in a match', () => {
  const board = () => makeEmptyState([makePiece('king', 'white', 'a1'), makePiece('king', 'black', 'h8')]);

  it('ride on the drafting side\'s relics; a Shared card reads the drafter\'s for both sides', () => {
    const state = withRelics(board(), { black: ['quirk:lava_slow_burn'] });
    expect(quirkOf(state, LAVA, 'white')).toBeNull();
    expect(quirkOf(state, LAVA, 'black')).toBe('quirk:lava_slow_burn');
    expect(sharedQuirk(state, LAVA)).toBe('quirk:lava_slow_burn');
  });

  it('are off in 2v1, whatever the relics say', () => {
    const state = withRelics(board(), { white: ['quirk:yeet_long_throw'] });
    expect(quirkOf(state, YEET, 'white')).toBe('quirk:yeet_long_throw');
    const team = { ...state, seats: { order: ['A', 'B', 'bot'], cycle: 1, out: [] } } as unknown as typeof state;
    expect(quirkOf(team, YEET, 'white')).toBeNull();
  });

  it('a Quirk and a Trinket share one clamp: Long Throw (+1) and Warm Up (-1) cancel', () => {
    const lt = withRelics(board(), { white: ['quirk:yeet_long_throw'] });
    expect(trinketDelta(lt, 'white', YEET, 'cooldown')).toBe(1);
    expect(trinketDelta(withRelics(board(), { white: ['quirk:yeet_long_throw', 'trinket:warm_up'] }), 'white', YEET, 'cooldown')).toBe(0);
    // A dropped Quirk changes no number, even if an old save still names it.
    expect(trinketDelta(withRelics(board(), { white: ['quirk:cloak_short'] }), 'white', CLOAK, 'cloakRounds')).toBe(0);
  });

  it('a game with a Quirk counts as upgraded, so it never counts as ranked or Pigeon+', () => {
    const state = { ...withRelics(board(), { white: ['quirk:yeet_side_arm'] }), status: 'checkmate' as const };
    expect(gameFacts(state, 'white', { opponent: 'bot', matchMode: 'quick', bot: 'pigeon' })?.upgraded).toBe(true);
    expect(gameFacts(state, 'black', { opponent: 'bot', matchMode: 'quick', bot: 'pigeon' })?.upgraded).toBe(false);
  });
});
