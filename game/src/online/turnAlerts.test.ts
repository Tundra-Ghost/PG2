import { describe, expect, it } from 'vitest';
import { alertSupport, isAppleMobile, keyBytes, roomFromAlertUrl, supportNote } from './turnAlerts';

const env = (over: Partial<Parameters<typeof alertSupport>[0]> = {}) => ({
  hasServiceWorker: true,
  hasPush: true,
  permission: 'default' as NotificationPermission,
  userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) Chrome/131.0 Mobile',
  maxTouchPoints: 5,
  standalone: false,
  ...over,
});

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) Safari/604.1';
const IPAD = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/605.1.15';

describe('turn alert support', () => {
  it('Android Chrome can, in a tab or installed', () => {
    expect(alertSupport(env())).toBe('ok');
    expect(alertSupport(env({ standalone: true }))).toBe('ok');
  });

  it('iPhone and iPad need the Home Screen app', () => {
    expect(alertSupport(env({ userAgent: IPHONE, hasPush: false, permission: null }))).toBe('home-screen');
    expect(alertSupport(env({ userAgent: IPAD }))).toBe('home-screen');
    expect(alertSupport(env({ userAgent: IPHONE, standalone: true }))).toBe('ok');
    expect(supportNote('home-screen')).toMatch(/Add to Home Screen/);
  });

  it('a Mac with a mouse is not taken for an iPad', () => {
    expect(isAppleMobile({ userAgent: IPAD, maxTouchPoints: 0 })).toBe(false);
    expect(alertSupport(env({ userAgent: IPAD, maxTouchPoints: 0 }))).toBe('ok');
  });

  it('says when notifications are blocked or missing', () => {
    expect(alertSupport(env({ permission: 'denied' }))).toBe('blocked');
    expect(alertSupport(env({ hasPush: false }))).toBe('unsupported');
    expect(supportNote('ok')).toBeNull();
  });

  it('player text has no em dashes', () => {
    for (const support of ['home-screen', 'blocked', 'unsupported'] as const) expect(supportNote(support)).not.toMatch(/—/);
  });
});

describe('alert addresses', () => {
  it('reads the room code, and nothing else', () => {
    expect(roomFromAlertUrl('online?room=ABCDE')).toBe('ABCDE');
    expect(roomFromAlertUrl('online?room=abc')).toBeNull();
    expect(roomFromAlertUrl('online?room=<script>')).toBeNull();
    expect(roomFromAlertUrl('games')).toBeNull();
    expect(roomFromAlertUrl('https://evil.example/online?room=ABCDE')).toBeNull();
  });
});

describe('keyBytes', () => {
  it('decodes a base64url VAPID key', () => {
    expect([...keyBytes('AQID_-8')]).toEqual([1, 2, 3, 255, 239]);
  });
});
