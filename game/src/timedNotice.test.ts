import { afterEach, describe, expect, it, vi } from 'vitest';
import { createNoticeTimer, NOTICE_MS } from './timedNotice';

afterEach(() => vi.useRealTimers());

describe('createNoticeTimer', () => {
  it('clears a notice on its own', () => {
    vi.useFakeTimers();
    const seen: (string | null)[] = [];
    const notice = createNoticeTimer(text => seen.push(text));
    notice.show('The Conscientious Objector refuses to capture.');
    vi.advanceTimersByTime(NOTICE_MS);
    expect(seen).toEqual(['The Conscientious Objector refuses to capture.', null]);
  });

  it('restarts the wait when the same notice shows again', () => {
    vi.useFakeTimers();
    const seen: (string | null)[] = [];
    const notice = createNoticeTimer(text => seen.push(text));
    notice.show('No.');
    vi.advanceTimersByTime(NOTICE_MS - 100);
    notice.show('No.');
    vi.advanceTimersByTime(NOTICE_MS - 100);
    expect(seen[seen.length - 1]).toBe('No.');
    vi.advanceTimersByTime(100);
    expect(seen[seen.length - 1]).toBeNull();
  });

  it('stops cleanly', () => {
    vi.useFakeTimers();
    const seen: (string | null)[] = [];
    const notice = createNoticeTimer(text => seen.push(text));
    notice.show('Hi');
    notice.stop();
    vi.advanceTimersByTime(NOTICE_MS * 2);
    expect(seen).toEqual(['Hi']);
  });
});
