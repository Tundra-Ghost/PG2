export const TAG: string;
export const MAX_BULLETS: number;
export function playerTitle(subject: string, body?: string, files?: string[]): string | null;
export function digestDate(date: Date): string;
export function buildDigest(input: { date: Date; version: string; titles: string[] }): string | null;
export function payload(content: string): {
  username: string;
  content: string;
  allowed_mentions: { parse: string[] };
};
