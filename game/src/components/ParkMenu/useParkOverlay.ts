import { useEffect, useRef, useState } from 'react';

type ParkOverlay = 'belfry' | 'ride' | 'station' | 'more' | 'photo' | 'proof';

// Same-address sheets participate in phone Back, including returning from a
// photo to the viewfinder. Never put the actual image in browser history.
export function useParkOverlay() {
  const [overlay, set] = useState<ParkOverlay>();
  const rideBack = useRef<(() => void) | undefined>();
  const pending = useRef<(() => void) | undefined>();
  const closing = useRef(false);
  const depth = useRef(0);
  const finish = (next?: ParkOverlay) => {
    closing.current = false;
    set(next);
    const action = pending.current;
    pending.current = undefined;
    action?.();
  };
  useEffect(() => {
    if (!overlay) return;
    const popped = (event: PopStateEvent) => {
      // Closing the viaduct returns to the open More sheet. Window
      // popstate listeners may run before the native dialog's listener.
      if (overlay === 'more' && event.state?.clubhouse === 'more' && !closing.current) return;
      if (
        (overlay === 'ride' || overlay === 'belfry') &&
        depth.current > 1 &&
        event.state?.clubhouse === 'station'
      ) {
        // A native Back in combat needs the same leave choice as the arrow.
        // Re-arm the popped entry only while that choice is pending.
        if (!closing.current && rideBack.current) {
          try {
            history.pushState({ ...history.state, clubhouse: overlay }, '', location.href);
            rideBack.current();
            return;
          } catch {
            // Browser disallows pushState. Keep the stop checkpoint.
          }
        }
        depth.current--;
        finish('station');
      } else if (depth.current === 2 && event.state?.clubhouse === 'photo') {
        depth.current = 1;
        finish('photo');
      } else {
        depth.current = 0;
        finish();
      }
    };
    window.addEventListener('popstate', popped);
    return () => window.removeEventListener('popstate', popped);
  }, [overlay]);
  const open = (panel: ParkOverlay) => {
    if (closing.current) return;
    if (
      (panel === 'station' && (overlay === 'more' || overlay === 'proof')) ||
      (overlay === 'station' && panel === 'photo')
    ) {
      if (panel === 'photo' && depth.current === 2) {
        closing.current = true;
        history.back();
        return;
      }
      if (depth.current) {
        try {
          history.replaceState({ ...history.state, clubhouse: panel }, '', location.href);
        } catch {
          /* Standalone browser. */
        }
      }
      set(panel);
      return;
    }
    if (
      panel === 'ride' || panel === 'belfry'
        ? overlay !== 'station'
        : panel === 'proof'
          ? overlay !== 'photo'
          : overlay
    )
      return;
    if (panel !== 'proof' || depth.current === 1) {
      try {
        history.pushState({ ...history.state, clubhouse: panel }, '', location.href);
        depth.current++;
      } catch {
        // Some standalone browsers disallow history changes.
      }
    }
    set(panel);
  };
  const close = (next?: () => void) => {
    if (closing.current) return;
    if (!overlay) return next?.();
    pending.current = next;
    if (depth.current) {
      closing.current = true;
      history.go(-depth.current);
    } else finish();
  };
  const retake = () => {
    if (closing.current || overlay !== 'proof') return;
    if (depth.current === 2) {
      closing.current = true;
      history.back();
    } else finish('photo');
  };
  const land = () => {
    if (closing.current || (overlay !== 'ride' && overlay !== 'belfry')) return;
    if (depth.current > 1) {
      closing.current = true;
      history.back();
    } else finish('station');
  };
  return { overlay, open, close, retake, land, rideBack };
}
