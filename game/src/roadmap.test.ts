import { describe, expect, it } from 'vitest';
import { ROADMAP, roadmapProblems } from './roadmap';

describe('roadmap', () => {
  it('has new, next and later sections, all written for players', () => {
    expect(roadmapProblems(ROADMAP)).toEqual([]);
    expect(ROADMAP.sections.every(s => s.items.length > 0)).toBe(true);
  });

  it('catches GitHub references and missing sections', () => {
    const bad = {
      updated: '1 Jan',
      sections: [{ id: 'new' as const, title: 'New', items: [{ title: 'Fix', text: 'See PR #12 on GitHub' }] }],
    };
    const problems = roadmapProblems(bad);
    expect(problems.some(p => p.includes('GitHub'))).toBe(true);
    expect(problems.some(p => p.includes('"next"'))).toBe(true);
    expect(problems.some(p => p.includes('"later"'))).toBe(true);
  });
});
