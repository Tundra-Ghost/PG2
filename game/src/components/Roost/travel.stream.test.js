// For a complete Chromium pilot started with PILOT_SAVES=1, point
// ROOST_SAVES at its saves.jsonl file. Never write the snapshots into reports.
import { it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { backup, readBackup } from './travel';
const stream = import.meta.env.ROOST_SAVES;
it.runIf(!!stream)(
  'round-trips every campaign save in a browser pilot',
  () => {
    const lines = readFileSync(stream, 'utf8').trim().split('\n');
    const failures = new Set();
    for (const [i, line] of lines.entries()) {
      const archive = JSON.parse(line);
      try {
        const result = readBackup(backup(archive));
        expect(result.campaign).toEqual(archive.slots.campaign);
        expect(result.checkpoint).toEqual(archive.checkpoint);
      } catch (error) {
        if (!(error instanceof Error && 'issues' in error && Array.isArray(error.issues))) throw error;
        for (const issue of error.issues) {
          const tag = issue.path.join('.') + ' ' + issue.message;
          if (!failures.has(tag)) console.log('Snapshot', i, archive.slots.campaign.phase, tag.slice(0, 150));
          failures.add(tag);
        }
      }
    }
    console.log(lines.length, 'saves checked');
    expect(failures.size).toBe(0);
  },
  120000,
);
