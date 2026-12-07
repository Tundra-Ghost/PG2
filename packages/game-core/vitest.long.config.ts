import { defineConfig } from 'vitest/config';

// The long-map full-run check (scripts/long-run-balance.run.ts), not part of `pnpm test`.
export default defineConfig({
  test: {
    environment: 'node',
    include: ['scripts/long-run-balance.run.ts'],
    testTimeout: 0,
  },
});
