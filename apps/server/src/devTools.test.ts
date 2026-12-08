import { describe, expect, it } from 'vitest';
import { devToolsOn } from './devTools';

describe('dev tools switch', () => {
  it('is off without the flag', () => {
    expect(devToolsOn(['node', 'main.ts'], {})).toBe(false);
  });

  it('is on with --dev-tools on a local machine', () => {
    expect(devToolsOn(['node', 'main.ts', '--dev-tools'], {})).toBe(true);
  });

  it('is never on in production, even with the flag', () => {
    expect(devToolsOn(['--dev-tools'], { NODE_ENV: 'production' })).toBe(false);
    expect(devToolsOn(['--dev-tools'], { FLY_APP_NAME: 'pigeon-chess-server' })).toBe(false);
    expect(devToolsOn(['--dev-tools'], { FLY_MACHINE_ID: 'abc' })).toBe(false);
  });
});
