import { describe, expect, it } from 'vitest';
import { buildSaveExport, isSaveKey, SAVE_FORMAT, SAVE_VERSION } from './saveExport';
import { dismissMovingNotice, MOVING_NOTICE_ON, movingNoticeDismissed, movingNoticeEnabled } from './movingNotice';

class MemoryStorage implements Storage {
  private data = new Map<string, string>();
  get length() { return this.data.size; }
  clear() { this.data.clear(); }
  getItem(key: string) { return this.data.get(key) ?? null; }
  key(index: number) { return [...this.data.keys()][index] ?? null; }
  removeItem(key: string) { this.data.delete(key); }
  setItem(key: string, value: string) { this.data.set(key, String(value)); }
}

describe('Export save', () => {
  it('holds every Pigeon Chess key as its raw string, with a format version', () => {
    const store = new MemoryStorage();
    store.setItem('pg2-settings', '{"music":true}');
    store.setItem('pg2-progression', '{"owner":null,"save":{}}');
    store.setItem('pigeon-chess-bot-games', '[]');
    store.setItem('pigeon-chess:story:v1', '{"run":null}');
    store.setItem('pigeon-chess:story:match:v1', '{"actions":[]}');
    store.setItem('pg2-tutorial', 'done');
    store.setItem('other-site-key', 'x');
    const save = buildSaveExport(store, new Date('2026-12-04T00:00:00Z'));
    expect(save.format).toBe(SAVE_FORMAT);
    expect(save.v).toBe(SAVE_VERSION);
    expect(save.exportedAt).toBe('2026-12-04T00:00:00.000Z');
    expect(save.keys).toEqual({
      'pg2-progression': '{"owner":null,"save":{}}',
      'pg2-settings': '{"music":true}',
      'pg2-tutorial': 'done',
      'pigeon-chess-bot-games': '[]',
      'pigeon-chess:story:match:v1': '{"actions":[]}',
      'pigeon-chess:story:v1': '{"run":null}',
    });
    expect(Object.keys(save.keys)).toEqual(Object.keys(save.keys).slice().sort());
  });

  it('leaves out the sign-in token and online seat tokens', () => {
    const store = new MemoryStorage();
    store.setItem('pigeon-chess-session', 'secret-token');
    store.setItem('pigeon-chess-online-games', '[{"roomId":"r1","token":"seat-secret"}]');
    store.setItem('pigeon-chess-team-seat', '{"roomId":"ABCDE","token":"team-secret"}');
    store.setItem('pg2-profile', '{}');
    expect(buildSaveExport(store).keys).toEqual({ 'pg2-profile': '{}' });
    expect(isSaveKey('pigeon-chess-session')).toBe(false);
    expect(isSaveKey('pigeon-chess-online-games')).toBe(false);
    expect(isSaveKey('pigeon-chess-team-seat')).toBe(false);
  });

  it('an empty browser gives an empty save', () => {
    expect(buildSaveExport(new MemoryStorage()).keys).toEqual({});
  });
});

describe('Moving notice', () => {
  it('is off by default', () => {
    expect(MOVING_NOTICE_ON).toBe(false);
    expect(movingNoticeEnabled('', false)).toBe(false);
    expect(movingNoticeEnabled('?moving', false)).toBe(false);
  });

  it('dev builds can preview it with ?moving', () => {
    expect(movingNoticeEnabled('?moving', true)).toBe(true);
    expect(movingNoticeEnabled('', true)).toBe(false);
  });

  it('stays closed once dismissed on this device', () => {
    const store = new MemoryStorage();
    expect(movingNoticeDismissed(store)).toBe(false);
    dismissMovingNotice(store);
    expect(movingNoticeDismissed(store)).toBe(true);
  });
});
