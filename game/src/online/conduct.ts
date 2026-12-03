import { apiCall, readToken } from './account';

/** Player reports and moderator notices (server: apps/server/src/modRoutes.ts). */
export type ReportReason = 'cheating' | 'abuse' | 'other';

export const REPORT_REASONS: { id: ReportReason; label: string }[] = [
  { id: 'cheating', label: 'Cheating' },
  { id: 'abuse', label: 'Abuse in chat' },
  { id: 'other', label: 'Something else' },
];

export const MAX_REPORT_NOTE = 300;

/** Sends a report about the other player in a game. Resolves to an error message, or null when sent. */
export async function reportPlayer(roomId: string, reason: ReportReason, note: string): Promise<string | null> {
  try {
    const res = await apiCall('/api/conduct/report', { body: { roomId, reason, note } });
    if (res.ok) return null;
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    return body.error ?? 'Could not send the report.';
  } catch {
    return 'Could not reach the server.';
  }
}

export interface ConductStatus {
  warnings: { id: number; reason: string; at: number }[];
  /** A time, null for no end, or false when not muted. */
  mutedUntil: number | null | false;
  rankedBanUntil: number | null | false;
}

/** Warnings not yet shown to this player, and any active mute or ranked ban. Null for guests or on failure. */
export async function fetchConductStatus(): Promise<ConductStatus | null> {
  if (!readToken()) return null;
  try {
    const res = await apiCall('/api/conduct/status');
    return res.ok ? ((await res.json()) as ConductStatus) : null;
  } catch {
    return null;
  }
}

export async function markNoticeSeen(id: number): Promise<void> {
  await apiCall(`/api/conduct/notices/${id}/seen`, { method: 'POST' }).catch(() => undefined);
}
