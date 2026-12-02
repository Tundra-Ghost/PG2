import { useEffect, useState } from 'react';
import { GAME_BUILD } from './version';
import { canCheck, fetchLiveBuild, isNewBuild, markUpdateReady, onUpdateReady, POLL_MS, updateReady, versionUrl } from './updateCheck';

/**
 * True once a newer build is live. Checks every few minutes while the tab is visible and
 * whenever it comes back into view. A hidden tab never asks.
 */
export function useUpdateCheck(base: string): boolean {
  const [ready, setReady] = useState(updateReady);

  useEffect(() => onUpdateReady(() => setReady(true)), []);

  useEffect(() => {
    if (!canCheck(GAME_BUILD)) return;
    let timer: number | undefined;
    let busy = false;
    const check = async () => {
      if (busy || updateReady() || document.visibilityState !== 'visible') return;
      busy = true;
      const live = await fetchLiveBuild(versionUrl(base, Date.now()));
      busy = false;
      if (isNewBuild(live, GAME_BUILD)) markUpdateReady();
    };
    const schedule = () => {
      window.clearInterval(timer);
      timer = document.visibilityState === 'visible' ? window.setInterval(() => void check(), POLL_MS) : undefined;
    };
    const onVisible = () => {
      schedule();
      if (document.visibilityState === 'visible') void check();
    };
    schedule();
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', onVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', onVisible);
    };
  }, [base]);

  return ready;
}
