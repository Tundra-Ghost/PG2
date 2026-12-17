// Replay the timing data without loading game code. Run on a finished or
// in-progress output directory, e.g. node scripts/roost-pilot/pacing.cjs DIR
const { readFileSync } = require('node:fs');
const { join } = require('node:path');

function pacing(output) {
  const attempts = [];
  let draft, start;
  for (const line of readFileSync(join(output, 'events.jsonl'), 'utf8').trim().split('\n')) {
    if (!line) continue;
    const e = JSON.parse(line);
    if (e.event !== 'save') continue;
    if (e.phase === 'draft') draft ??= e;
    if (e.phase === 'fight') start ??= e;
    if (!draft || !start || !['loot', 'lost', 'defeated'].includes(e.phase)) continue;
    attempts.push({
      chapter: draft.chapter,
      goal: draft.goal,
      won: e.phase === 'loot',
      turns: e.turn,
      draftMs: start.ms - draft.ms,
      fightMs: e.ms - start.ms,
      totalMs: e.ms - draft.ms,
    });
    draft = start = undefined;
  }
  function metrics(rows) {
    const percentile = (field, p) =>
      rows.map((r) => r[field]).sort((a, b) => a - b)[Math.ceil(rows.length * p) - 1];
    return {
      attempts: rows.length,
      wins: rows.filter((r) => r.won).length,
      medianTurns: percentile('turns', 0.5),
      medianDraftMs: percentile('draftMs', 0.5),
      medianFightMs: percentile('fightMs', 0.5),
      medianTotalMs: percentile('totalMs', 0.5),
      p90TotalMs: percentile('totalMs', 0.9),
    };
  }
  function group(key) {
    return Object.fromEntries(
      [...new Set(attempts.map((a) => a[key]))].map((id) => [
        id,
        metrics(attempts.filter((a) => a[key] === id)),
      ]),
    );
  }
  return { overall: metrics(attempts), chapters: group('chapter'), objectives: group('goal') };
}
module.exports = pacing;
if (require.main === module) {
  const result = pacing(process.argv[2]);
  console.table({ all: result.overall, ...result.chapters, ...result.objectives });
}
