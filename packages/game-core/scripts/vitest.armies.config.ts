import { defineConfig } from 'vitest/config';

// Armies-loadout probe (scratch diagnostics for the Wren boss run). Not part of `pnpm test`.
export default defineConfig({
  test: { environment: 'node', include: ['scripts/armies-probe.run.ts'], testTimeout: 0, root: '.' },
});
