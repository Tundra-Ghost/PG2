import { describe, expect, it } from 'vitest';
import type { FlockView } from './boss/flock';
import { BLOC_DEFS, MOTIONS, VOTERS } from './boss/flockData';
import { flockLines, VOTER_LINES } from './matchLines';

/** A Flock view in round `round` with every voter on its starting square, or `gone` taken. */
function view(round: number, gone: string[] = [], motion: FlockView['motion'] = null): FlockView {
  return {
    round, sitting: 1, sittingName: 'Call to Order', sittingReason: 'start',
    tally: { doves: 4, hawks: 4, crumbs: 3 }, leader: 'hawks', lean: BLOC_DEFS.hawks.lean, bread: 'd5', motion,
    voters: VOTERS.map(v => ({ name: v.name, bloc: v.bloc, square: gone.includes(v.name) ? null : v.square, quirk: v.quirk })),
    stats: { tabled: 0, fizzled: 0, byBloc: { doves: 0, hawks: 0, crumbs: 0 }, wipedAt: {} },
  } as FlockView;
}

const tabled = (round: number, id: keyof typeof MOTIONS, gone: string[] = []) =>
  view(round, gone, { id, name: MOTIONS[id].name, bloc: MOTIONS[id].bloc, text: MOTIONS[id].text, startRound: round + 1, started: false, squares: [] });

describe("the Flock's voters speak (tower-5.md section 9)", () => {
  it('every voter but the Speaker and Gerald has a seconding line and a farewell, with Subtitles meanings', () => {
    const named = VOTERS.filter(v => v.bloc && v.name !== 'Beakonsfield').map(v => v.name);
    expect(named).toHaveLength(10);
    expect(Object.keys(VOTER_LINES).sort()).toEqual([...named].sort());
  });

  it('a voter whose piece is taken says goodbye, with the meaning only under Subtitles', () => {
    const lines = flockLines(view(5), view(5, ['Crumbert']), { unravelling: false });
    const bye = lines.find(l => l.speaker === 'Crumbert')!;
    expect(bye.text).toContain('Coo');
    expect(bye.text).not.toContain('sandwich survives');
    expect(bye.sub).toContain('[The sandwich survives.]');
  });

  it('a member of the tabling bloc seconds a Motion, after the Speaker, and only one still in the chamber', () => {
    const lines = flockLines(view(4), tabled(4, 'dive'), { unravelling: false });
    expect(lines[0].speaker).toBe('Beakonsfield');
    const hawks = VOTERS.filter(v => v.bloc === 'hawks').map(v => v.name);
    expect(hawks).toContain(lines[1].speaker);
    expect(lines[1].sub).toMatch(/\[.*\]/);
    // With every Hawk but Squabrina taken, she seconds.
    const left = flockLines(view(6, hawks.filter(n => n !== 'Squabrina')), tabled(6, 'dive', hawks.filter(n => n !== 'Squabrina')), { unravelling: false });
    expect(left.find(l => l.id.endsWith('.s'))?.speaker).toBe('Squabrina');
  });

  it('over a fight, every voter gets to second at least once when their bloc tables', () => {
    const heard = new Set<string>();
    for (let round = 1; round <= 12; round++) {
      for (const id of ['dive', 'shield', 'lunch'] as const) {
        for (const l of flockLines(view(round), tabled(round, id), { unravelling: false })) if (l.speaker) heard.add(l.speaker);
      }
    }
    for (const name of Object.keys(VOTER_LINES)) expect(heard).toContain(name);
  });

  it('a move that takes two voters says only one goodbye', () => {
    const lines = flockLines(view(5), view(5, ['Crumbert', 'Peckham']), { unravelling: false });
    expect(lines.filter(l => l.id.startsWith('leave.'))).toHaveLength(1);
  });
});

