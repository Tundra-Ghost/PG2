import { describe, expect, it } from 'vitest';
import { copyText } from './clipboard';

describe('copyText (#316)', () => {
  it('says copied when the write works', async () => {
    let written = '';
    expect(await copyText('abc', { writeText: async text => { written = text; } })).toBe(true);
    expect(written).toBe('abc');
  });

  it('says not copied when the write is refused', async () => {
    const refuse = { writeText: () => Promise.reject(new Error('Write permission denied.')) };
    expect(await copyText('abc', refuse)).toBe(false);
  });

  it('says not copied when the write throws at once', async () => {
    const thrower = { writeText: (): Promise<void> => { throw new Error('nope'); } };
    expect(await copyText('abc', thrower)).toBe(false);
  });

  it('says not copied with no clipboard', async () => {
    expect(await copyText('abc', undefined)).toBe(false);
  });
});
