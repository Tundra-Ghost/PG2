import data from './roadmap.json';

/**
 * The in-game Roadmap: what is new, what is coming next, and later. The team edits
 * `roadmap.json`. It is for players, so it never names GitHub, PRs or issue numbers.
 */
export interface RoadmapItem {
  title: string;
  text: string;
}

export interface RoadmapSection {
  id: 'new' | 'next' | 'later';
  title: string;
  items: RoadmapItem[];
}

export interface Roadmap {
  updated: string;
  sections: RoadmapSection[];
}

export const ROADMAP: Roadmap = data as Roadmap;

/** Text a player must never see on the Roadmap: GitHub, PR or issue references, and unannounced features (the Tactical Nuke). */
const PRIVATE = /github|\bPRs?\b|pull request|#\d+|\bnukes?\b|\btactical\b|kill ?streaks?/i;

/** Problems with a roadmap file, as plain sentences. Empty when it is fine. */
export function roadmapProblems(roadmap: Roadmap): string[] {
  const problems: string[] = [];
  if (!roadmap.updated?.trim()) problems.push('The roadmap needs an "updated" date.');
  if (PRIVATE.test(roadmap.updated ?? '')) problems.push('The "updated" date mentions GitHub, a PR or an issue number.');
  const ids = roadmap.sections.map(s => s.id);
  for (const id of ['new', 'next', 'later'] as const) {
    if (!ids.includes(id)) problems.push(`The roadmap is missing the "${id}" section.`);
  }
  for (const section of roadmap.sections) {
    if (!section.title?.trim()) problems.push(`Section "${section.id}" needs a title.`);
    for (const item of section.items) {
      if (!item.title?.trim() || !item.text?.trim()) problems.push(`An item in "${section.id}" needs a title and text.`);
      for (const text of [section.title, item.title, item.text]) {
        if (PRIVATE.test(text ?? '')) problems.push(`"${text}" mentions GitHub, a PR or an issue number.`);
        if ((text ?? '').includes('—')) problems.push(`"${text}" uses an em dash.`);
      }
    }
  }
  return problems;
}
