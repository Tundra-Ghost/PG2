import { DatabaseSync } from 'node:sqlite';
import Fastify from 'fastify';
import { describe, expect, it } from 'vitest';
import { createAccounts } from './accounts';
import { authIpHeadersFor, clientIp, FLY_PROXY_RANGES, trustProxyFor } from './clientIp';
import { createSurveyStore, registerSurveyRoutes } from './survey';

const FLY_PROXY = '172.16.0.2';

function echoIp(trustProxy: string | false) {
  const app = Fastify({ trustProxy });
  app.get('/ip', async request => ({ ip: clientIp(request) }));
  return app;
}

async function ipFor(trustProxy: string | false, remoteAddress: string, headers: Record<string, string>) {
  const app = echoIp(trustProxy);
  const res = await app.inject({ url: '/ip', remoteAddress, headers });
  await app.close();
  return res.json().ip as string;
}

describe('trustProxyFor', () => {
  it('trusts private proxy ranges on Fly and nothing elsewhere', () => {
    expect(trustProxyFor({ FLY_APP_NAME: 'pigeon-chess-server' })).toBe(FLY_PROXY_RANGES);
    expect(trustProxyFor({})).toBe(false);
  });
});

describe('clientIp', () => {
  it('uses Fly-Client-IP when the request came through the Fly proxy', async () => {
    const headers = { 'fly-client-ip': '198.51.100.7', 'x-forwarded-for': '198.51.100.7' };
    expect(await ipFor(FLY_PROXY_RANGES, FLY_PROXY, headers)).toBe('198.51.100.7');
  });

  it('without Fly-Client-IP, takes the hop the proxy added, not what the client wrote first', async () => {
    const headers = { 'x-forwarded-for': '10.0.0.9, 198.51.100.8' };
    expect(await ipFor(FLY_PROXY_RANGES, FLY_PROXY, headers)).toBe('198.51.100.8');
  });

  it('ignores the headers from a public peer even with trust on', async () => {
    const headers = { 'fly-client-ip': '6.6.6.6', 'x-forwarded-for': '6.6.6.6' };
    expect(await ipFor(FLY_PROXY_RANGES, '203.0.113.9', headers)).toBe('203.0.113.9');
  });

  it('ignores the headers when not on Fly', async () => {
    const headers = { 'fly-client-ip': '6.6.6.6', 'x-forwarded-for': '6.6.6.6' };
    expect(await ipFor(false, FLY_PROXY, headers)).toBe(FLY_PROXY);
  });
});

describe('survey rate limit behind the Fly proxy', () => {
  it('limits each player separately, not everyone sharing the proxy address', async () => {
    const app = Fastify({ trustProxy: FLY_PROXY_RANGES });
    registerSurveyRoutes(app, createSurveyStore(new DatabaseSync(':memory:')));
    const send = (ip: string) =>
      app.inject({
        method: 'POST',
        url: '/api/survey',
        remoteAddress: FLY_PROXY,
        headers: { 'fly-client-ip': ip, 'x-forwarded-for': ip },
        payload: { survey: 'test', answers: [{ id: 'q', kind: 'scale', question: 'Fun?', answer: 4 }] },
      });
    let res = await send('198.51.100.1');
    for (let i = 0; i < 100 && res.statusCode === 200; i++) res = await send('198.51.100.1');
    expect(res.statusCode).toBe(429);
    expect((await send('198.51.100.2')).statusCode).toBe(200);
    await app.close();
  });
});

describe('Better Auth client address', () => {
  it('reads Fly-Client-IP on Fly and keeps the default elsewhere', async () => {
    expect(authIpHeadersFor({ FLY_APP_NAME: 'pigeon-chess-server' })).toEqual(['fly-client-ip']);
    expect(authIpHeadersFor({})).toBeUndefined();
    const base = { dbPath: ':memory:', secret: 'test-secret-that-is-at-least-32-characters-long', baseURL: 'http://127.0.0.1', trustedOrigins: [] };
    const onFly = await createAccounts({ ...base, ipAddressHeaders: ['fly-client-ip'] });
    expect(onFly.auth.options.advanced?.ipAddress?.ipAddressHeaders).toEqual(['fly-client-ip']);
    onFly.close();
    const local = await createAccounts(base);
    expect(local.auth.options.advanced?.ipAddress?.ipAddressHeaders).toBeUndefined();
    local.close();
  });
});
