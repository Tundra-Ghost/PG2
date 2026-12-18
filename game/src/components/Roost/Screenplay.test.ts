import { describe, expect, it } from 'vitest';
import { captainAftermath } from './CaptainAftermath';
import { screenplay } from './Screenplay';
import { captainLine, HERO, INSERT, MAGPIE, PIP } from './winter/direction';
import { modifiers } from './winterRules';

const range = (length: number) => Array.from({ length }, (_, index) => index);
const captains = range(8);
const endings = range(5);

describe('The Winter Crown screenplay', () => {
  it('covers every entrance, fork, secret and verdict without sharing a title', () => {
    const ids = [
      ...captains.flatMap((id) => ['hero', 'arrival', 'duel', 'defeat'].map((prefix) => prefix + '-' + id)),
      ...range(16).map((id) => 'interlude-' + id),
      ...[8, 9].flatMap((id) => ['secret-' + id, 'victory-' + id]),
      ...endings.map((id) => 'end-' + id),
    ];
    expect(Object.keys(screenplay).sort()).toEqual(ids.sort());
    expect(new Set(ids.map((id) => screenplay[id].title)).size).toBe(57);
    for (const id of captains) {
      for (const scene of ['hero-' + id, 'interlude-' + 2 * id, 'interlude-' + (2 * id + 1)]) {
        expect(
          screenplay[scene].beats.some((b) => b.speaker === id),
          scene,
        ).toBe(true);
      }
    }
  });

  it('times each scene for autoplay and keeps subtitles readable', () => {
    for (const [id, { beats }] of Object.entries(screenplay)) {
      const short = id.startsWith('interlude-');
      for (const hero of captains) {
        const lines = beats.map((shot) => captainLine(shot, hero));
        const duration = lines.reduce((sum, s) => sum + s.seconds, 0);
        expect(duration, id).toBeGreaterThanOrEqual(short ? 10 : 60);
        expect(duration, id).toBeLessThanOrEqual(short ? 25 : 120);
        expect(
          lines.every((b) => b.line.trim() && b.line.length <= 128 && b.seconds >= 2),
          id,
        ).toBe(true);
      }
    }
  });

  it('gives every captain a personal reply on both routes without moving saved beats', () => {
    const shared = new Set<number>();
    for (const [id, sequence] of Object.entries(screenplay)) {
      for (const shot of sequence.beats) {
        if (!shot.replies) continue;
        expect(shot.speaker, id).toBe(HERO);
        for (const key of Object.keys(shot.replies)) {
          const hero = Number(key);
          expect(captains, id).toContain(hero);
          if ([0, 2, 4, 5].includes(sequence.location)) shared.add(hero);
          const reply = captainLine(shot, hero);
          expect(reply.line).not.toEqual(shot.line);
          expect(reply.seconds).toBeGreaterThanOrEqual(shot.seconds);
          expect(reply).toEqual({ ...shot, line: shot.replies[hero], seconds: reply.seconds });
        }
      }
    }
    expect(shared).toEqual(new Set(captains));
  });

  it('lets the Magpie recognise her mother without changing a later replay by Pip', () => {
    const rose = screenplay['arrival-4'].beats.find((shot) => shot.replies?.[MAGPIE])!;
    const daughter = captainLine(rose, MAGPIE);
    expect(daughter.line).toContain('Mum');
    expect(daughter.seconds).toBeGreaterThan(rose.seconds);
    expect(captainLine(rose, PIP)).toBe(rose);
    expect(rose.line).not.toContain('Mum');
  });

  it('names the draft example and gives the player a counter to the grave bell', () => {
    const text = (id: string) => screenplay[id].beats.map((shot) => shot.line).join(' ');
    expect(text('arrival-0')).toContain(modifiers.courier[0]);
    expect(text('duel-4')).toMatch(/open graves.*stand on them/i);
    expect(text('duel-5')).toContain('moves like a queen');
    expect(text('defeat-5')).toContain('black king');
  });

  it('resolves every camera, prop and speaking partner for all eight choices of captain', () => {
    for (const [id, { location, beats }] of Object.entries(screenplay)) {
      expect(range(10), id).toContain(location);
      if (/^(arrival|duel|defeat|secret|victory)-/.test(id)) {
        const cast = beats.map((b) => b.speaker);
        expect(cast, id).toContain(HERO);
        expect(cast, id).toContain(location + 8);
      }
      let hasProp = false;
      for (const beat of beats) {
        hasProp ||= !!beat.prop;
        if (beat.camera === 'prop') expect(hasProp, id).toBe(true);
      }
      for (const hero of captains) {
        const resolve = (role: number) => (role === HERO ? hero : role);
        const cast = new Set(beats.filter((b) => b.speaker !== INSERT).map((b) => resolve(b.speaker)));
        expect(cast.size, id).toBeLessThanOrEqual(3);
        expect(
          [...cast].every((role) => Number.isInteger(role) && role >= 0 && role <= 17),
          id,
        ).toBe(true);
        expect(
          beats.every(
            (b) =>
              b.speaker === INSERT ||
              (b.listener !== undefined &&
                cast.has(resolve(b.listener)) &&
                resolve(b.listener) !== resolve(b.speaker)),
          ),
          id,
        ).toBe(true);
      }
    }
  });

  it('has a distinct short newspaper column for every captain and decision', () => {
    const columns = captains.flatMap((hero) => endings.map((verdict) => captainAftermath(hero, verdict)));
    expect(new Set(columns).size).toBe(40);
    expect(columns.every((copy) => copy.length > 0 && copy.length <= 120)).toBe(true);
    expect(captainAftermath(-1, 2)).toBe('');
  });
});
