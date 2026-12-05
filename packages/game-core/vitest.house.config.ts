import { defineConfig } from 'vitest/config';

// House Rule balance runs (story-run-shop.md item 16), one Tower per job (HOUSE_TOWER): long offline jobs, not part of `pnpm test`.
export default defineConfig({
  test: {
    environment: 'node',
    include: ['scripts/house-balance.run.ts'],
    testTimeout: 0,
  },
});
