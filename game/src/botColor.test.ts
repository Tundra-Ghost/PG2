import { describe, expect, it } from 'vitest';
import { parseBotColor, resolveBotColor } from './botColor';

describe('your colour against a bot', () => {
  it('is White unless Black or Random was saved', () => {
    expect(parseBotColor(undefined)).toBe('white');
    expect(parseBotColor('purple')).toBe('white');
    expect(parseBotColor('black')).toBe('black');
    expect(parseBotColor('random')).toBe('random');
  });

  it('Random tosses a coin; White and Black stay put', () => {
    expect(resolveBotColor('random', () => 0.2)).toBe('white');
    expect(resolveBotColor('random', () => 0.7)).toBe('black');
    expect(resolveBotColor('white', () => 0.9)).toBe('white');
    expect(resolveBotColor('black', () => 0.1)).toBe('black');
  });
});
