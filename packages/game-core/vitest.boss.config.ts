import { defineConfig } from 'vitest/config';

// Boss balance runs (Wren; BOSS=archivist for the Archivist): long offline jobs, not part of `pnpm test`.
export default defineConfig({
  test: {
    environment: 'node',
    include: ['scripts/boss-balance.run.ts', 'scripts/archivist-balance.run.ts', 'scripts/groundskeeper-balance.run.ts', 'scripts/diplomat-balance.run.ts', 'scripts/flock-balance.run.ts', 'scripts/magnus-strength.run.ts'],
    testTimeout: 0,
  },
});
