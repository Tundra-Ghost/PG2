import { describe, expect, it, vi } from 'vitest';
import { MAX_EMAILS_PER_HOUR, createSurveyMailer, formatSurveyEmail, smtpSettingsFrom } from './surveyMail';

const ENV = { SMTP_HOST: 'smtpout.secureserver.net', SMTP_PORT: '465', SMTP_USER: 'owner@example.com', SMTP_PASS: 'secret', SURVEY_EMAIL_TO: 'owner@example.com' };
const entry = {
  survey: 'post-game-v1',
  answers: [
    { id: 'fun', kind: 'scale' as const, question: 'How fun was it?', answer: 4 },
    { id: 'mods', kind: 'multi' as const, question: 'Best modifiers?', answer: ['Gerald', 'Yeet'] },
  ],
  context: { mode: 'online', result: 'win', empty: '' },
  username: 'alicebird',
  createdAt: Date.UTC(2026, 10, 29, 12),
};

describe('survey email', () => {
  it('is off unless every setting is there', () => {
    expect(smtpSettingsFrom(ENV)).toEqual({ host: 'smtpout.secureserver.net', port: 465, user: 'owner@example.com', pass: 'secret', to: 'owner@example.com' });
    for (const key of Object.keys(ENV)) expect(smtpSettingsFrom({ ...ENV, [key]: undefined })).toBeNull();
    expect(smtpSettingsFrom({ ...ENV, SMTP_PORT: 'abc' })).toBeNull();
    expect(createSurveyMailer(null)).toBeNull();
  });

  it('formats every answer and the context in plain text', () => {
    const { subject, text } = formatSurveyEmail(entry);
    expect(subject).toBe('Pigeon Chess survey from alicebird');
    expect(text).toContain('How fun was it?\n  4');
    expect(text).toContain('Best modifiers?\n  Gerald, Yeet');
    expect(text).toContain('mode: online');
    expect(text).not.toContain('empty');
    expect(formatSurveyEmail({ ...entry, username: null }).subject).toBe('Pigeon Chess survey from guest');
  });

  it('sends to the owner and swallows a mail failure', async () => {
    const sendMail = vi.fn().mockResolvedValue({});
    await createSurveyMailer(smtpSettingsFrom(ENV), sendMail)!.send(entry);
    expect(sendMail).toHaveBeenCalledWith(expect.objectContaining({ from: 'owner@example.com', to: 'owner@example.com', subject: 'Pigeon Chess survey from alicebird' }));

    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const failing = vi.fn().mockRejectedValue(new Error('auth failed'));
    await expect(createSurveyMailer(smtpSettingsFrom(ENV), failing)!.send(entry)).resolves.toBeUndefined();
    expect(error).toHaveBeenCalled();
    error.mockRestore();
  });
});

describe('survey email cap', () => {
  it(`sends at most ${MAX_EMAILS_PER_HOUR} emails an hour`, async () => {
    const sendMail = vi.fn().mockResolvedValue({});
    const mailer = createSurveyMailer(smtpSettingsFrom(ENV), sendMail)!;
    for (let i = 0; i < MAX_EMAILS_PER_HOUR + 5; i++) await mailer.send(entry);
    expect(sendMail).toHaveBeenCalledTimes(MAX_EMAILS_PER_HOUR);
  });
});

describe('survey route email', () => {
  it('emails a saved answer, and still saves when there is no mailer', async () => {
    const { default: Fastify } = await import('fastify');
    const { DatabaseSync } = await import('node:sqlite');
    const { createSurveyStore, registerSurveyRoutes } = await import('./survey');
    const body = { survey: 'post-game-v1', answers: [{ id: 'fun', kind: 'scale', question: 'Fun?', answer: 5 }], context: {} };

    const sent: unknown[] = [];
    const withMail = Fastify();
    const store = createSurveyStore(new DatabaseSync(':memory:'));
    registerSurveyRoutes(withMail, store, undefined, { send: async e => void sent.push(e) });
    expect((await withMail.inject({ method: 'POST', url: '/api/survey', payload: body })).statusCode).toBe(200);
    expect(sent).toHaveLength(1);
    expect(store.list()).toHaveLength(1);

    const noMail = Fastify();
    const quiet = createSurveyStore(new DatabaseSync(':memory:'));
    registerSurveyRoutes(noMail, quiet, undefined, null);
    expect((await noMail.inject({ method: 'POST', url: '/api/survey', payload: body })).statusCode).toBe(200);
    expect(quiet.list()).toHaveLength(1);
  });
});
