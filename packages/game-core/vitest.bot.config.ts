import { defineConfig } from 'vitest/config';

// Bot speed and strength runs: long offline jobs, not part of `pnpm test`.
export default defineConfig({
  test: {
    environment: 'node',
    include: ['scripts/bot-*.run.ts'],
    testTimeout: 0,
  },
});
