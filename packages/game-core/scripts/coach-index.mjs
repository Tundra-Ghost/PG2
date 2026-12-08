// Writes data/coach-index.json: the lesson ids, tracks and titles the menu needs, without the
// lesson bodies, so the menu loads without the 160 KB of lessons. Run it after changing
// data/coach-lessons.json or data/card-lessons.json: pnpm --filter @pigeon-chess/game-core coach:index
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const data = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'data');
const read = name => JSON.parse(fs.readFileSync(path.join(data, name), 'utf8'));

export function coachIndex(lessons, cardLessons) {
  return {
    note: 'Made by scripts/coach-index.mjs from coach-lessons.json and card-lessons.json. Do not edit.',
    lessons: lessons.lessons.map(({ id, track, title, minutes, optional, opens }) => ({ id, track, title, minutes, ...(optional ? { optional } : {}), ...(opens ? { opens } : {}) })),
    cards: cardLessons.lessons.map(lesson => lesson.card),
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const index = coachIndex(read('coach-lessons.json'), read('card-lessons.json'));
  fs.writeFileSync(path.join(data, 'coach-index.json'), JSON.stringify(index, null, 2) + '\n');
  console.log(`coach-index.json: ${index.lessons.length} lessons, ${index.cards.length} card lessons`);
}
