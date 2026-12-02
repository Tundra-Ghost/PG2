import { defineConfig } from 'vitest/config';

// Wren's boss balance run: a long offline job, not part of `pnpm test`.
export default defineConfig({
  test: {
    environment: 'node',
    include: ['scripts/boss-balance.run.ts'],
    testTimeout: 0,
  },
});
