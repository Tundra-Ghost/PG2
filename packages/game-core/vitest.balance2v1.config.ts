import { defineConfig } from 'vitest/config';

// The 2v1 balance run is a long offline job, not part of `pnpm test`.
export default defineConfig({
  test: {
    environment: 'node',
    include: ['scripts/twoVsOne-balance.run.ts'],
    testTimeout: 0,
  },
});
