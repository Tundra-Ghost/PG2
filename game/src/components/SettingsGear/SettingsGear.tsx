import { useLayoutEffect, useSyncExternalStore, type ReactNode } from 'react';
import { playClick } from '../../sound';
import { claimSettingsCorner, openSettings, settingsCornerClaims, subscribeSettingsCorner } from './settingsCorner';
import styles from './SettingsGear.module.css';

function GearIcon() {
  return (
    <svg className={styles.icon} viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <circle cx="12" cy="12" r="3.2" />
      <path d="M12 2.5v2.6M12 18.9v2.6M21.5 12h-2.6M5.1 12H2.5M18.7 5.3l-1.8 1.8M7.1 16.9l-1.8 1.8M18.7 18.7l-1.8-1.8M7.1 7.1 5.3 5.3" />
      <circle cx="12" cy="12" r="6.6" />
    </svg>
  );
}

/** Takes the corner while mounted, so the floating gear hides. A layout effect, so both never paint together. */
export function useClaimSettingsCorner(active = true) {
  useLayoutEffect(() => (active ? claimSettingsCorner() : undefined), [active]);
}

/**
 * The gear button. `inline` sits in a screen's own top bar and takes the corner;
 * otherwise it floats in the top-right corner of the screen.
 */
export function SettingsGear({ inline = false, className = '', onOpen }: { inline?: boolean; className?: string; onOpen?: () => void }) {
  useClaimSettingsCorner(inline);
  return (
    <button
      type="button"
      className={`park-plank ${styles.gear} ${inline ? styles.inline : styles.corner} ${className}`}
      aria-label="Settings"
      title="Settings"
      data-settings-gear={inline ? 'inline' : 'corner'}
      onClick={() => {
        playClick();
        (onOpen ?? openSettings)();
      }}
    >
      <GearIcon />
    </button>
  );
}

/** The floating gear. Shown unless the screen has a Settings button of its own. */
export function SettingsCorner({ hidden }: { hidden: boolean }) {
  const claims = useSyncExternalStore(subscribeSettingsCorner, settingsCornerClaims, settingsCornerClaims);
  if (hidden || claims > 0) return null;
  return <SettingsGear />;
}

/** A screen's own text Settings button (match headers). It takes the corner too. */
export function OwnSettingsButton({ className, onClick, children }: { className?: string; onClick: () => void; children: ReactNode }) {
  useClaimSettingsCorner();
  return (
    <button type="button" className={className} onClick={onClick}>
      {children}
    </button>
  );
}
