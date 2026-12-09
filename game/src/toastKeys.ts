/**
 * React keys for the popups App draws side by side. Each kind has its own prefix, so two
 * popups never share a key, even when neither has anything to show (#937).
 */
export function toastKey(kind: 'achievement' | 'unlock', id: string | null | undefined): string {
  return `${kind}:${id ?? 'none'}`;
}
