import { useEffect, useRef, useState } from 'react';

/** How long a board notice ("The Conscientious Objector refuses to capture.") stays up. */
export const NOTICE_MS = 2200;

/**
 * Holds one short notice and clears it after `ms`. Showing a notice again, even the same
 * text, restarts the wait, so a notice never sticks and never vanishes early.
 */
export function createNoticeTimer(onChange: (text: string | null) => void, ms = NOTICE_MS) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return {
    show(text: string | null) {
      clearTimeout(timer);
      timer = undefined;
      onChange(text);
      if (text) timer = setTimeout(() => {
        timer = undefined;
        onChange(null);
      }, ms);
    },
    stop() {
      clearTimeout(timer);
      timer = undefined;
    },
  };
}

/** A board notice that clears itself. Returns the text on screen and a function to show one. */
export function useTimedNotice(ms = NOTICE_MS): [string | null, (text: string | null) => void] {
  const [text, setText] = useState<string | null>(null);
  const timerRef = useRef<ReturnType<typeof createNoticeTimer> | null>(null);
  if (!timerRef.current) timerRef.current = createNoticeTimer(setText, ms);
  useEffect(() => () => timerRef.current?.stop(), []);
  const showRef = useRef((next: string | null) => timerRef.current?.show(next));
  return [text, showRef.current];
}
