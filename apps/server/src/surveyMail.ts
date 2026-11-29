import type { SurveyAnswer } from './survey';

/**
 * Emails each post-game survey answer to the owner (#250). Settings come
 * from Fly secrets: SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS and
 * SURVEY_EMAIL_TO. If any is missing, email is off and nothing is logged.
 */
export interface SmtpSettings {
  host: string;
  port: number;
  user: string;
  pass: string;
  to: string;
}

export interface SurveyEmail {
  survey: string;
  answers: SurveyAnswer[];
  context: Record<string, unknown>;
  username: string | null;
  createdAt: number;
}

export type SendMail = (message: { from: string; to: string; subject: string; text: string }) => Promise<unknown>;

/** The SMTP settings, or null when email is not set up. */
export function smtpSettingsFrom(env: Record<string, string | undefined>): SmtpSettings | null {
  const host = env.SMTP_HOST?.trim();
  const user = env.SMTP_USER?.trim();
  const pass = env.SMTP_PASS;
  const to = env.SURVEY_EMAIL_TO?.trim();
  const port = Number(env.SMTP_PORT);
  if (!host || !user || !pass || !to || !Number.isInteger(port) || port <= 0) return null;
  return { host, port, user, pass, to };
}

function answerText(answer: SurveyAnswer): string {
  return Array.isArray(answer.answer) ? answer.answer.join(', ') : String(answer.answer);
}

/** Plain-text email for one survey response. */
export function formatSurveyEmail(entry: SurveyEmail): { subject: string; text: string } {
  const who = entry.username ?? 'guest';
  const lines = [
    `Survey: ${entry.survey}`,
    `From: ${who}`,
    `When: ${new Date(entry.createdAt).toISOString()}`,
    '',
    ...entry.answers.flatMap(a => [a.question, `  ${answerText(a)}`, '']),
  ];
  const context = Object.entries(entry.context)
    .filter(([, value]) => value !== undefined && value !== null && value !== '')
    .map(([key, value]) => `${key}: ${typeof value === 'string' ? value : JSON.stringify(value)}`);
  if (context.length) lines.push('Context', ...context.map(line => `  ${line}`));
  // Subjects are one line: strip anything that could break the header.
  const subject = `Pigeon Chess survey from ${who}`.replace(/[\r\n]+/g, ' ').slice(0, 120);
  return { subject, text: lines.join('\n') };
}

/** A cap on all survey emails, so a flood of surveys can't flood the owner's inbox. Answers are still saved. */
export const MAX_EMAILS_PER_HOUR = 30;
const HOUR_MS = 60 * 60 * 1000;

export interface SurveyMailer {
  /** Sends in the background. A failure is logged and never reaches the player. */
  send(entry: SurveyEmail): Promise<void>;
}

/** A mailer for these settings, or null when email is off. `sendMail` is for tests. */
export function createSurveyMailer(settings: SmtpSettings | null, sendMail?: SendMail): SurveyMailer | null {
  if (!settings) return null;
  // nodemailer loads only when email is set up: the server VM is small.
  let transport: Promise<SendMail> | null = null;
  const smtp = (): Promise<SendMail> =>
    (transport ??= import('nodemailer').then(({ default: nodemailer }): SendMail => {
      const t = nodemailer.createTransport({
        host: settings.host,
        port: settings.port,
        // 465 is TLS from the start; other ports (587) upgrade with STARTTLS.
        secure: settings.port === 465,
        requireTLS: settings.port !== 465,
        auth: { user: settings.user, pass: settings.pass },
        // A hung mail server must not hold connections open for minutes.
        connectionTimeout: 10_000,
        greetingTimeout: 10_000,
        socketTimeout: 20_000,
      });
      return message => t.sendMail(message);
    }).catch(error => {
      // Try loading again next time instead of failing until a restart.
      transport = null;
      throw error;
    }));
  const sentAt: number[] = [];
  const send: SendMail = sendMail ?? (async message => (await smtp())(message));
  return {
    async send(entry) {
      const now = Date.now();
      while (sentAt.length && now - sentAt[0] > HOUR_MS) sentAt.shift();
      if (sentAt.length >= MAX_EMAILS_PER_HOUR) return;
      sentAt.push(now);
      try {
        const { subject, text } = formatSurveyEmail(entry);
        await send({ from: settings.user, to: settings.to, subject, text });
      } catch (error) {
        console.error('survey email failed:', error instanceof Error ? error.message : error);
      }
    },
  };
}
