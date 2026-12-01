import { describe, expect, it } from 'vitest';
import { createReportGate, describeThrown, deviceType } from './errorReport';

const err = (message: string, frame = 'at f (a.js:1:1)') => ({ message, stack: `Error: ${message}\n    ${frame}` });

describe('error report gate', () => {
  it('sends the same error once a session', () => {
    const gate = createReportGate(5, 20);
    expect(gate.allow(err('boom'), 0)).toBe(true);
    expect(gate.allow(err('boom'), 100_000)).toBe(false);
    expect(gate.allow(err('boom', 'at g (b.js:2:2)'), 100_000)).toBe(true);
  });

  it('sends at most a few a minute and a capped number a session', () => {
    const gate = createReportGate(2, 3);
    expect(gate.allow(err('a'), 0)).toBe(true);
    expect(gate.allow(err('b'), 10)).toBe(true);
    expect(gate.allow(err('c'), 20)).toBe(false);
    expect(gate.allow(err('c'), 60_100)).toBe(true);
    expect(gate.allow(err('d'), 200_000)).toBe(false);
  });

  it('skips browser noise and empty messages', () => {
    const gate = createReportGate();
    expect(gate.allow(err('ResizeObserver loop limit exceeded'), 0)).toBe(false);
    expect(gate.allow({ message: 'Script error.', stack: '' }, 0)).toBe(false);
    expect(gate.allow({ message: 'TypeError: Failed to fetch', stack: '' }, 0)).toBe(false);
    expect(gate.allow({ message: '', stack: '' }, 0)).toBe(false);
  });
});

describe('error report details', () => {
  it('describes errors, strings and other thrown values', () => {
    expect(describeThrown(new TypeError('bad')).message).toBe('TypeError: bad');
    expect(describeThrown('plain')).toEqual({ message: 'plain', stack: '' });
    expect(describeThrown({ code: 7 }).message).toBe('Non-error thrown: {"code":7}');
    expect(describeThrown(undefined).message).toBe('Non-error thrown: undefined');
  });

  it('names the device type from width and pointer', () => {
    expect(deviceType(390, true)).toBe('phone');
    expect(deviceType(820, true)).toBe('tablet');
    expect(deviceType(820, false)).toBe('desktop');
    expect(deviceType(1440, true)).toBe('desktop');
  });
});
