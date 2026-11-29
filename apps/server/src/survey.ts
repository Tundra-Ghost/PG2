import type { DatabaseSync } from 'node:sqlite';
import type { FastifyInstance } from 'fastify';
import type { Accounts } from './accounts';
import { clientIp } from './clientIp';
import type { SurveyMailer } from './surveyMail';

/**
 * Optional post-game surveys. Answers carry their own question text and kind,
 * so the client can change the questions without a server change, and the
 * summary can still group them.
 */
export const ANSWER_KINDS = ['scale', 'choice', 'multi', 'text'] as const;
export type AnswerKind = (typeof ANSWER_KINDS)[number];

export interface SurveyAnswer {
  id: string;
  kind: AnswerKind;
  question: string;
  answer: number | string | string[];
}

export interface SurveyResponse {
  id: number;
  createdAt: number;
  survey: string;
  answers: SurveyAnswer[];
  context: Record<string, unknown>;
  username: string | null;
}

const MAX_ANSWERS = 20;
const MAX_TEXT = 2000;
const MAX_CONTEXT_CHARS = 4000;
const SENDS_PER_WINDOW = 10;
const WINDOW_MS = 10 * 60 * 1000;

export interface SurveyStore {
  add(entry: { survey: string; answers: SurveyAnswer[]; context: Record<string, unknown>; userId: string | null; username: string | null }): number;
  list(): SurveyResponse[];
}

export function createSurveyStore(db: DatabaseSync): SurveyStore {
  db.exec(`CREATE TABLE IF NOT EXISTS survey_response (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    createdAt INTEGER NOT NULL,
    survey TEXT NOT NULL,
    answers TEXT NOT NULL,
    context TEXT NOT NULL,
    userId TEXT,
    username TEXT
  )`);
  const insert = db.prepare(
    'INSERT INTO survey_response (createdAt, survey, answers, context, userId, username) VALUES (?, ?, ?, ?, ?, ?)',
  );
  const all = db.prepare('SELECT id, createdAt, survey, answers, context, username FROM survey_response ORDER BY id');
  return {
    add(entry) {
      const result = insert.run(
        Date.now(),
        entry.survey,
        JSON.stringify(entry.answers),
        JSON.stringify(entry.context),
        entry.userId,
        entry.username,
      );
      return Number(result.lastInsertRowid);
    },
    list() {
      return (all.all() as (Omit<SurveyResponse, 'answers' | 'context'> & { answers: string; context: string })[]).map(row => ({
        ...row,
        answers: JSON.parse(row.answers) as SurveyAnswer[],
        context: JSON.parse(row.context) as Record<string, unknown>,
      }));
    },
  };
}

/** Keeps well-formed answers and drops anything else. Empty answers are skipped questions. */
export function cleanAnswers(raw: unknown): SurveyAnswer[] {
  if (!Array.isArray(raw)) return [];
  const answers: SurveyAnswer[] = [];
  for (const item of raw.slice(0, MAX_ANSWERS)) {
    if (!item || typeof item !== 'object') continue;
    const { id, kind, question, answer } = item as Record<string, unknown>;
    if (typeof id !== 'string' || !id || id.length > 40) continue;
    if (typeof question !== 'string' || question.length > 200) continue;
    const k = ANSWER_KINDS.find(candidate => candidate === kind);
    if (!k) continue;
    if (k === 'scale') {
      if (typeof answer === 'number' && Number.isInteger(answer) && answer >= 1 && answer <= 5) answers.push({ id, kind: k, question, answer });
    } else if (k === 'multi') {
      if (!Array.isArray(answer)) continue;
      const picks = answer.filter((a): a is string => typeof a === 'string' && a.length > 0 && a.length <= 100).slice(0, 20);
      if (picks.length) answers.push({ id, kind: k, question, answer: picks });
    } else if (typeof answer === 'string') {
      const text = answer.trim();
      if (text && text.length <= (k === 'text' ? MAX_TEXT : 100)) answers.push({ id, kind: k, question, answer: text });
    }
  }
  return answers;
}

/** All responses rolled up per question, ready to paste into a prompt. */
export function surveySummary(responses: SurveyResponse[]): string {
  if (responses.length === 0) return 'No survey responses yet.';
  const lines = [`# Post-game surveys (${responses.length} responses)`, ''];
  const byQuestion = new Map<string, { kind: AnswerKind; question: string; answers: { value: SurveyAnswer['answer']; who: string; context: Record<string, unknown> }[] }>();
  for (const response of responses) {
    for (const answer of response.answers) {
      const group = byQuestion.get(answer.id) ?? { kind: answer.kind, question: answer.question, answers: [] };
      group.answers.push({ value: answer.answer, who: response.username ?? 'guest', context: response.context });
      byQuestion.set(answer.id, group);
    }
  }

  for (const [id, group] of byQuestion) {
    lines.push(`## ${group.question} \`${id}\` (${group.answers.length} answered)`, '');
    if (group.kind === 'scale') {
      const values = group.answers.map(a => a.value as number);
      const average = values.reduce((sum, v) => sum + v, 0) / values.length;
      const histogram = [1, 2, 3, 4, 5].map(n => `${n}: ${values.filter(v => v === n).length}`).join(' · ');
      lines.push(`Average **${average.toFixed(1)} / 5** (${histogram})`, '');
    } else if (group.kind === 'text') {
      for (const a of group.answers) {
        const where = [a.context.mode, a.context.bot, a.context.result].filter(Boolean).join(', ');
        lines.push(`- "${String(a.value)}" (${a.who}${where ? `; ${where}` : ''})`);
      }
      lines.push('');
    } else {
      const counts = new Map<string, number>();
      for (const a of group.answers) {
        for (const pick of Array.isArray(a.value) ? a.value : [String(a.value)]) counts.set(pick, (counts.get(pick) ?? 0) + 1);
      }
      for (const [pick, count] of [...counts].sort((x, y) => y[1] - x[1])) lines.push(`- ${pick}: ${count}`);
      lines.push('');
    }
  }
  return lines.join('\n');
}

export function registerSurveyRoutes(app: FastifyInstance, store: SurveyStore, accounts?: Accounts, mailer?: SurveyMailer | null): void {
  const recent = new Map<string, number[]>();

  app.post('/api/survey', { bodyLimit: 32 * 1024 }, async (request, reply) => {
    const now = Date.now();
    const ip = clientIp(request);
    const sent = (recent.get(ip) ?? []).filter(at => now - at < WINDOW_MS);
    if (sent.length >= SENDS_PER_WINDOW) return reply.status(429).send({ error: 'Thanks! That is plenty for now.' });

    const body = (request.body ?? {}) as { survey?: unknown; answers?: unknown; context?: unknown };
    const survey = typeof body.survey === 'string' && body.survey.length <= 40 ? body.survey : '';
    const answers = cleanAnswers(body.answers);
    if (!survey) return reply.status(400).send({ error: 'Unknown survey.' });
    if (answers.length === 0) return reply.status(400).send({ error: 'Answer at least one question, or skip.' });
    const rawContext = body.context && typeof body.context === 'object' && !Array.isArray(body.context) ? body.context : {};
    const context = JSON.stringify(rawContext).length <= MAX_CONTEXT_CHARS ? (rawContext as Record<string, unknown>) : {};

    const player = accounts ? await accounts.playerFromHeaders(request.headers) : null;
    sent.push(now);
    recent.set(ip, sent);
    const id = store.add({ survey, answers, context, userId: player?.id ?? null, username: player?.username ?? null });
    // Not awaited: the player never waits on the mail server.
    void mailer?.send({ survey, answers, context, username: player?.username ?? null, createdAt: now });
    return { ok: true, id };
  });
}

export interface SurveyFilter {
  /** UTC days, inclusive: YYYY-MM-DD. */
  from?: string;
  to?: string;
  version?: string;
  modifier?: string;
}

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Reads filters from a query string, ignoring anything malformed. */
export function parseSurveyFilter(query: unknown): SurveyFilter {
  const q = (query ?? {}) as Record<string, unknown>;
  const text = (key: string, max = 100) => (typeof q[key] === 'string' && q[key] && (q[key] as string).length <= max ? (q[key] as string) : undefined);
  const day = (key: string) => {
    const value = text(key, 10);
    return value && DAY_RE.test(value) ? value : undefined;
  };
  return { from: day('from'), to: day('to'), version: text('version'), modifier: text('modifier') };
}

/** Responses with no version came from builds before versions were sent. */
export const surveyVersion = (response: SurveyResponse) =>
  typeof response.context.version === 'string' ? response.context.version : 'unknown';

export const surveyModifiers = (response: SurveyResponse): string[] =>
  Array.isArray(response.context.modifiers) ? response.context.modifiers.filter((m): m is string => typeof m === 'string') : [];

/** Matching responses, newest first. */
export function filterSurveys(responses: SurveyResponse[], filter: SurveyFilter): SurveyResponse[] {
  return responses
    .filter(response => {
      const day = new Date(response.createdAt).toISOString().slice(0, 10);
      if (filter.from && day < filter.from) return false;
      if (filter.to && day > filter.to) return false;
      if (filter.version && surveyVersion(response) !== filter.version) return false;
      if (filter.modifier && !surveyModifiers(response).includes(filter.modifier)) return false;
      return true;
    })
    .sort((a, b) => b.createdAt - a.createdAt || b.id - a.id);
}

export interface QuestionTotals {
  id: string;
  question: string;
  kind: AnswerKind;
  answered: number;
  /** Scale questions only. */
  average?: number;
  /** Picks for scale (1 to 5), choice and multi questions. */
  counts?: Record<string, number>;
}

/** Simple totals per question. */
export function surveyTotals(responses: SurveyResponse[]): QuestionTotals[] {
  const byId = new Map<string, QuestionTotals & { sum: number }>();
  for (const response of responses) {
    for (const answer of response.answers) {
      // Grouped by id and kind: a text answer can't be averaged with a scale.
      const key = `${answer.id}:${answer.kind}`;
      const t = byId.get(key) ?? { id: answer.id, question: answer.question, kind: answer.kind, answered: 0, sum: 0 };
      t.answered += 1;
      if (answer.kind !== 'text') {
        t.counts ??= {};
        const picks = Array.isArray(answer.answer) ? answer.answer : [String(answer.answer)];
        for (const pick of picks) t.counts[pick] = (t.counts[pick] ?? 0) + 1;
      }
      if (answer.kind === 'scale') t.sum += answer.answer as number;
      byId.set(key, t);
    }
  }
  return [...byId.values()].map(({ sum, ...t }) => (t.kind === 'scale' ? { ...t, average: sum / t.answered } : t));
}

/** Rows the log sends at most; totals still cover every match. */
export const SURVEY_LOG_LIMIT = 500;

/** The admin survey log: filtered responses, totals, and the values the filters can take. */
export function surveyLog(responses: SurveyResponse[], filter: SurveyFilter) {
  const matching = filterSurveys(responses, filter);
  return {
    // Context is whatever the client sent: version and modifiers are cleaned so the page can trust them.
    responses: matching
      .slice(0, SURVEY_LOG_LIMIT)
      .map(r => ({ ...r, context: { ...r.context, version: surveyVersion(r), modifiers: surveyModifiers(r) } })),
    total: matching.length,
    totals: surveyTotals(matching),
    versions: [...new Set(responses.map(surveyVersion))].sort().reverse(),
    modifiers: [...new Set(responses.flatMap(surveyModifiers))].sort(),
  };
}
