import { defineConfig } from 'vitest/config';

// The vector export is an offline job, not part of `pnpm test`. It runs the
// test suite too, so recordVector calls in tests land in card_cases/.
export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts', 'scripts/export-vectors.ts'],
    globalSetup: ['scripts/vectors-setup.ts'],
    setupFiles: ['scripts/vectors-sink.ts'],
    testTimeout: 0,
  },
});
