import { apiCall } from './online/account';
import { GAME_BUILD } from './version';

/**
 * Crash and error reports (docs/admin.md, Errors tab). Sent to our own server only.
 * A report holds the error, the build, the screen, the device type and size, and the
 * match setup. The server adds the account id of a signed-in player; nothing else
 * about the player is sent.
 */
export type ErrorKind = 'error' | 'rejection' | 'render' | 'worker';

export interface ErrorContext {
  screen: string;
  mode: string;
  modifiers: string[];
}

export interface ErrorPayload extends ErrorContext {
  kind: ErrorKind;
  message: string;
  stack: string;
  version: string;
  device: 'phone' | 'tablet' | 'desktop';
  viewport: string;
}

/** The same error is sent once a session; at most this many reports a minute and a session. */
export const PER_MINUTE = 5;
export const PER_SESSION = 20;

/** Browser noise that is not our bug. */
const IGNORED = [/^ResizeObserver loop/i, /^Script error\.?$/i, /^Network ?Error$/i, /Failed to fetch/i, /Load failed/i];

let context: () => ErrorContext = () => ({ screen: 'unknown', mode: '', modifiers: [] });

/** The app tells the reporter where the player is, so a report says it too. */
export function setErrorContext(read: () => ErrorContext): void {
  context = read;
}

export function deviceType(width: number, coarse: boolean): ErrorPayload['device'] {
  if (width < 600) return 'phone';
  if (coarse && width < 1100) return 'tablet';
  return 'desktop';
}

/** Message and stack from whatever was thrown. */
export function describeThrown(thrown: unknown): { message: string; stack: string } {
  if (thrown instanceof Error) return { message: `${thrown.name}: ${thrown.message}`, stack: thrown.stack ?? '' };
  if (typeof thrown === 'string') return { message: thrown, stack: '' };
  // Only the type: a thrown object could hold player data.
  const type = thrown === null ? 'null' : typeof thrown === 'object' ? (thrown.constructor?.name ?? 'object') : typeof thrown;
  return { message: `Non-error thrown: ${type}`, stack: '' };
}

/** The first two stack lines: enough to tell two bugs with one message apart. */
const dedupeKey = (p: Pick<ErrorPayload, 'message' | 'stack'>) => `${p.message}\n${p.stack.split('\n').slice(0, 2).join('\n')}`;

/** Decides which reports go out. Pure, so it can be tested without a browser. */
export function createReportGate(perMinute = PER_MINUTE, perSession = PER_SESSION) {
  const seen = new Set<string>();
  let sent: number[] = [];
  let total = 0;
  return {
    allow(payload: Pick<ErrorPayload, 'message' | 'stack'>, now: number): boolean {
      if (!payload.message || IGNORED.some(re => re.test(payload.message.replace(/^\w*Error: /, '')))) return false;
      const key = dedupeKey(payload);
      if (seen.has(key)) return false;
      sent = sent.filter(at => now - at < 60_000);
      if (sent.length >= perMinute || total >= perSession) return false;
      seen.add(key);
      sent.push(now);
      total += 1;
      return true;
    },
  };
}

const gate = createReportGate();

export function buildPayload(kind: ErrorKind, thrown: unknown): ErrorPayload {
  const { message, stack } = describeThrown(thrown);
  let where: ErrorContext;
  try {
    where = context();
  } catch {
    where = { screen: 'unknown', mode: '', modifiers: [] };
  }
  const coarse = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
  return {
    kind,
    message: message.slice(0, 500),
    stack: stack.slice(0, 4000),
    version: GAME_BUILD.version,
    device: deviceType(window.innerWidth, coarse),
    viewport: `${window.innerWidth}x${window.innerHeight}`,
    screen: where.screen,
    mode: where.mode,
    modifiers: where.modifiers.slice(0, 30),
  };
}

/** Sends a report unless it is a repeat or over the limits. Never throws. */
export function reportError(kind: ErrorKind, thrown: unknown): void {
  try {
    const payload = buildPayload(kind, thrown);
    if (!gate.allow(payload, Date.now())) return;
    // Dev builds report to the dev server like any other build; the version says 0.0.0-dev.
    void apiCall('/api/errors', { body: payload }).catch(() => undefined);
  } catch {
    // Reporting must never cause a second crash.
  }
}

let installed = false;

/** Catches uncaught errors and unhandled promise rejections for the whole page. */
export function installErrorReporting(): void {
  if (installed || typeof window === 'undefined') return;
  installed = true;
  window.addEventListener('error', event => {
    // Failed image or script loads also fire 'error', without an error object; skip those.
    if (!event.error && !event.message) return;
    reportError('error', event.error ?? event.message);
  });
  window.addEventListener('unhandledrejection', event => reportError('rejection', event.reason));
}
