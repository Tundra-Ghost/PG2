import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
    // Server tests start real sockets, files and bot searches. 5 s (the default) is too tight
    // on a busy CI machine; slow suites set their own, longer limit.
    testTimeout: 20_000,
    hookTimeout: 20_000,
  },
});
