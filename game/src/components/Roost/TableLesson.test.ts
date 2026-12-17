import { describe, expect, it } from 'vitest';
import { act, disaster, moves, startBattle, usePower } from './battle';
import { lessonFor } from './TableLesson';
import type { Battle, Fighter, Kind } from './types';

const piece = (at: number, kind: Kind, options: Partial<Fighter> = {}): Fighter => ({
  at,
  id: 'p' + at,
  kind,
  enemy: false,
  hp: 1,
  maxHp: 1,
  xp: 0,
  ...options,
});

function table(district = 6): Battle {
  const captain = piece(60, 'king', { hp: 4, maxHp: 4 });
  const opponent = piece(18, 'king', { boss: true, enemy: true, hp: 1, maxHp: 3 });
  const b = startBattle({
    district,
    goal: 'boss',
    bossVersion: 2,
    difficulty: 0,
    level: 20,
    elite: false,
    seed: 1234,
    hero: 5,
    size: 8,
    units: [captain],
    relics: [],
  });
  return {
    ...b,
    w: 8,
    h: 8,
    leader: captain.id,
    mark: opponent.id,
    units: [captain, opponent],
    bossPhase: 2,
    terrain: {},
    holes: [],
    bread: [],
    targets: [18],
    danger: [],
    hazard: undefined,
    fx: [],
    warning: 'Old forecast · do not repeat',
    bonus: 0,
    phase: 'enemy',
    delayed: undefined,
    ban: undefined,
  };
}

describe('First Phase II briefing', () => {
  it('uses the actual locked patch and only previews up to the rival boundary', () => {
    const b = table();
    b.danger = [59, 60];
    b.hazard = 'roots';
    const saved = structuredClone(b);
    const lesson = lessonFor(b, 'phase');
    expect(lesson).toMatchObject({ focus: 60, detail: 'king e1 · 4 → 3 HP', turn: 'Rival replies next' });
    expect(lesson.rule).toContain('four');
    expect(lesson.tip).toContain('Next turn');
    expect(b).toEqual(saved);
    expect(lessonFor(b, 'phase')).toEqual(lesson);
    for (const guard of [{ rules: ['shunt'] }, { rules: ['bunker'] }] as const) {
      expect(lessonFor({ ...b, rules: [...guard.rules] }, 'phase').detail).toContain('blocked');
    }
    b.units[0].shield = 1;
    expect(lessonFor(b, 'phase').detail).toContain('shield spent');
    expect(b.units[0].shield).toBe(1);
    b.phase = 'player';
    expect(lessonFor(b, 'phase').detail).toContain('shielded');
    expect(lessonFor(b, 'phase').detail).not.toContain('spent');
  });

  it('never promotes a stale warning or a scheduled Mayhem into an immediate hit', () => {
    const b = table(7);
    b.danger = [60];
    expect(lessonFor(b, 'phase').detail).not.toContain('king');
    b.hazard = 'flood';
    b.meter = 100;
    expect(lessonFor(b, 'phase').detail).toContain('4 → 3 HP');
    b.storm = disaster[2];
    const text = JSON.stringify(lessonFor(b, 'phase'));
    expect(text).toContain('Reverse gravity');
    expect(text).not.toMatch(/4 → 3 HP|Old forecast/);
  });

  it('keeps a promised pawn even though later warnings can spawn knights', () => {
    const b = table(8);
    b.hazard = 'abandoned';
    b.danger = [12];
    b.awakening = 'pawn';
    const lesson = lessonFor(b, 'phase');
    expect(lesson.rule).toContain('two knights');
    expect(lesson.detail).toBe('Open nest · e7 · pawn');
    expect(lesson.tip).toContain('waits');
    b.units.push(piece(12, 'rook'));
    expect(lessonFor(b, 'phase').detail).toContain('No open');
  });

  it('shows a genuine sidestep, the remaining action and a legal second attacker', () => {
    const b = table(0);
    b.phase = 'player';
    b.bossPhase = 1;
    b.bonus = 1;
    b.spec.relics = ['fang'];
    b.units[1].hp = 3;
    b.units.push(piece(42, 'rook'), piece(57, 'rook'));
    const next = act(b, 42, 18);
    expect(next.phase).toBe('player');
    const lesson = lessonFor(next, 'both');
    expect(lesson).toMatchObject({
      step: 18,
      focus: 9,
      follow: 57,
      detail: 'Sidestep · c6 → b7',
      turn: 'Your turn · 1 move',
    });
    expect(moves(next, lesson.follow!)).toContain(lesson.focus);
    next.units[1].hidden = true;
    expect(lessonFor(next, 'phase').step).toBeUndefined();
  });

  it('keeps a clock square both due and queued when a hero power crosses the threshold', () => {
    const b = table(9);
    b.phase = 'player';
    b.bossPhase = 1;
    b.spec.hero = 4;
    b.terrain = {};
    b.units[1].at = 52;
    b.units[1].hp = 2;
    b.targets = [52];
    b.danger = [60];
    b.delayed = [60];
    b.hazard = 'rewind';
    b.power = 1;
    b.handVersion = 2;
    b.rules = ['rocket', 'scorch', 'lightning'];
    b.used = [];
    const next = usePower(b, 60);
    expect(next.bossPhase).toBe(2);
    const lesson = lessonFor(next, 'phase');
    expect(lesson.turn).toBe('Your turn · 2 moves');
    expect(lesson.detail).toContain('shielded');
    expect(lesson.tip).toContain('now and next round');
    expect(lessonFor({ ...next, meter: 100 }, 'phase').tip).toContain('now and after Mayhem');
    expect(lessonFor({ ...next, danger: [], hazard: undefined }, 'phase').detail).toBe('Blue · e1');
  });

  it('does not reveal a concealed boss, even via the diagram centre or a lethal forecast', () => {
    const b = table(3);
    b.units[1].hidden = true;
    b.units.push(piece(25, 'queen', { hidden: true, enemy: true }));
    const original = lessonFor(b, 'phase');
    b.units[1].at = 25;
    b.units[2].at = 18;
    expect(lessonFor(b, 'phase')).toEqual(original);
    expect(original.neutral).toBe(true);
    b.hazard = 'arc';
    b.danger = [60];
    expect(lessonFor(b, 'phase').detail).toBe('king e1 · on red');
  });

  it('distinguishes an open grate, a blocked grave, a toll and queen reach', () => {
    const grate = table(1);
    grate.terrain[12] = 'grate';
    expect(lessonFor(grate, 'phase').detail).toContain('Open grate · e7');
    const grave = table(4);
    grave.terrain[18] = 'grave';
    expect(lessonFor(grave, 'phase').detail).toContain('No open grave');
    const tax = table(2);
    tax.hazard = 'tax';
    tax.danger = [60];
    expect(lessonFor(tax, 'phase').detail).toContain('Toll · king e1');
    const crown = table(5);
    crown.units[1].movement = 'queen';
    crown.units[1].at = 12;
    expect(lessonFor(crown, 'phase').detail).toContain('in queen’s reach');
    crown.units.push(piece(28, 'rook'));
    expect(lessonFor(crown, 'phase').detail).toContain('rook e5');
  });
});

describe('Explosive bands', () => {
  it('marks a visible diagonal even if the pawn is a rival, respects shields and never assumes a death', () => {
    const b = table();
    b.units.push(piece(51, 'pawn', { enemy: true }));
    const lesson = lessonFor(b, 'powder');
    expect(lesson).toMatchObject({ detail: 'king e1 beside pawn d2', focus: 51, blast: true });
    b.units[0].shield = 1;
    expect(lessonFor(b, 'powder').tip).toContain('shield');
    b.units[0].shield = 0;
    b.rules = ['apron'];
    expect(lessonFor(b, 'powder').tip).toContain('apron');
    b.used = ['apron', 'apron'];
    expect(lessonFor(b, 'powder').tip).not.toContain('apron');
    b.spec.relics = ['pin'];
    expect(lessonFor(b, 'powder').tip).toContain('Safety pin');
  });

  it('uses an explicit demonstration without identifying a masked pawn', () => {
    const b = table(3);
    const empty = lessonFor(b, 'powder');
    expect(empty.example).toBe(true);
    b.units.push(piece(51, 'pawn', { hidden: true, enemy: true }));
    expect(lessonFor(b, 'powder')).toEqual(empty);
  });

  it('qualifies the two special blast shapes', () => {
    const b = table();
    const pawn = piece(51, 'pawn', { evo: 'bomb', mutation: 'fireproof' });
    b.units.push(pawn);
    expect(lessonFor(b, 'powder').detail).toContain('spares allies');
    pawn.mutation = 'shrapnel';
    expect(lessonFor(b, 'powder').tip).toContain('reaches rivals two squares');
  });
});
