/**
 * One way into Settings from every screen (owner request, 2026-12-04).
 *
 * The app sets the opener. A screen that shows its own Settings button in the
 * top-right corner (the match header, a lesson or draft bar) claims the corner
 * while it is mounted, so the floating gear steps aside and there is never two.
 */
type Listener = () => void;

let opener: (() => void) | null = null;
let claims = 0;
const listeners = new Set<Listener>();

function emit() {
  for (const listener of listeners) listener();
}

export function setSettingsOpener(open: (() => void) | null) {
  opener = open;
}

export function openSettings() {
  opener?.();
}

export function hasSettingsOpener(): boolean {
  return opener !== null;
}

/** Marks the corner as taken. Returns the release, which is safe to call twice. */
export function claimSettingsCorner(): () => void {
  claims++;
  emit();
  let released = false;
  return () => {
    if (released) return;
    released = true;
    claims--;
    emit();
  };
}

export function settingsCornerClaims(): number {
  return claims;
}

export function subscribeSettingsCorner(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
