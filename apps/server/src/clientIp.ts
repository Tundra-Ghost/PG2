import type { FastifyRequest } from 'fastify';

/** Private address ranges. Fly's proxy reaches the machine from these; the public internet can't. */
export const FLY_PROXY_RANGES = 'loopback,linklocal,uniquelocal';

/**
 * Fastify's trustProxy setting for the game server. On Fly (FLY_APP_NAME is set on every
 * Fly machine) all traffic comes through Fly's proxy over a private address, so we trust
 * X-Forwarded-* only from private peers. Anywhere else nothing is trusted, so a client
 * can't fake its address with headers.
 */
export function trustProxyFor(env: NodeJS.ProcessEnv): string | false {
  return env.FLY_APP_NAME ? FLY_PROXY_RANGES : false;
}

/**
 * Headers Better Auth should read the client address from. On Fly, only Fly-Client-IP: Fly sets
 * it and overwrites a client's value, while X-Forwarded-For can hold entries the client wrote.
 * Elsewhere, undefined keeps Better Auth's default.
 */
export function authIpHeadersFor(env: NodeJS.ProcessEnv): string[] | undefined {
  return env.FLY_APP_NAME ? ['fly-client-ip'] : undefined;
}

/** A socket's address: Fly-Client-IP behind Fly's proxy (trustProxy on), else the peer. */
export function socketIp(handshake: { address: string; headers: Record<string, string | string[] | undefined> }, trustProxy: boolean): string {
  // Behind Fly's proxy the socket peer is the proxy; Fly-Client-IP is set by Fly itself.
  // Only from a trusted proxy peer (FLY_PROXY_RANGES: loopback, link-local, unique-local), as clientIp does.
  const flyIp = handshake.headers['fly-client-ip'];
  if (trustProxy && typeof flyIp === 'string' && flyIp && isProxyPeer(handshake.address)) return flyIp;
  return handshake.address;
}

/** True for a loopback, link-local or unique-local address (Fly's proxy reaches the app from these). */
export function isProxyPeer(address: string): boolean {
  const a = address.toLowerCase().replace(/^::ffff:/, '');
  if (a === '::1' || a.startsWith('127.')) return true;
  if (a.startsWith('169.254.') || /^fe[89ab]/.test(a)) return true;
  return /^f[cd]/.test(a);
}

/**
 * The visitor's address, for rate limits and visit counts.
 * Behind a trusted proxy, prefer Fly-Client-IP: Fly sets it itself and overwrites any value
 * a client sends. Otherwise use request.ip, which Fastify takes from X-Forwarded-For only
 * when the peer is trusted, and from the socket when it is not.
 */
export function clientIp(request: FastifyRequest): string {
  // request.ips is only defined with trustProxy on. It holds more than the socket address
  // only when the socket peer is a trusted proxy that forwarded the request.
  const ips = request.ips;
  if (ips && ips.length > 1) {
    const flyIp = request.headers['fly-client-ip'];
    if (typeof flyIp === 'string' && flyIp) return flyIp;
  }
  return request.ip;
}
