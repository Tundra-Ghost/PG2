import { defineConfig } from 'vitest/config';

// Launch-set and Quirk balance run: a long offline job, not part of `pnpm test`.
export default defineConfig({
  test: {
    environment: 'node',
    include: ['scripts/launch-balance.run.ts'],
    testTimeout: 0,
  },
});
