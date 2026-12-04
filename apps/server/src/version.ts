import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/**
 * The client-server protocol (socket events, HTTP routes, wire shapes).
 * Bump it only for a change an older client cannot follow, and raise
 * MIN_CLIENT_PROTOCOL with it if old clients must update. Additive changes
 * (a new optional field, a new route) keep the same number.
 */
export const PROTOCOL_VERSION = 1;

/** The oldest client protocol this server still serves. Clients below it show "Please update". */
export const MIN_CLIENT_PROTOCOL = 1;

/** Body of GET /api/version (docs/godot/01-architecture.md 1.8). */
export interface VersionInfo {
  /** This server's build version, as on the admin page. */
  server: string;
  protocol: number;
  minClient: number;
}

export function versionInfo(build: BuildInfo): VersionInfo {
  return { server: build.version, protocol: PROTOCOL_VERSION, minClient: MIN_CLIENT_PROTOCOL };
}

export interface BuildInfo {
  version: string;
  commit: string;
  builtAt: string;
}

const serverDir = fileURLToPath(new URL('..', import.meta.url));
const script = fileURLToPath(new URL('../../../scripts/build-info.mjs', import.meta.url));

/**
 * The server's version. The deploy writes build-info.json (no git inside the
 * Docker image); locally it is worked out from git the same way the game does.
 */
export function readBuildInfo(): BuildInfo {
  try {
    const file = `${serverDir}build-info.json`;
    if (existsSync(file)) return JSON.parse(readFileSync(file, 'utf8')) as BuildInfo;
    if (existsSync(script)) return JSON.parse(execFileSync(process.execPath, [script], { encoding: 'utf8' })) as BuildInfo;
  } catch {
    // Fall through to the dev version.
  }
  return { version: '0.0.0-dev', commit: 'unknown', builtAt: new Date().toISOString() };
}
