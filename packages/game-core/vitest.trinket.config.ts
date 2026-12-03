import { defineConfig } from 'vitest/config';

// Trinket and Mastery balance run: a long offline job, not part of `pnpm test`.
export default defineConfig({
  test: {
    environment: 'node',
    include: ['scripts/trinket-balance.run.ts'],
    testTimeout: 0,
  },
});
