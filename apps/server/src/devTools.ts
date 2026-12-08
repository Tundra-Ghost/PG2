/**
 * Dev-only tools (e.g. ending a 2v1 game as a win or a loss, so the win splash can be checked).
 * Off unless the server is started with `--dev-tools` (the `dev` script does), and never on
 * Fly or with NODE_ENV=production, whatever the flags say.
 */
export function devToolsOn(argv: readonly string[], env: Record<string, string | undefined>): boolean {
  if (env.FLY_APP_NAME || env.FLY_MACHINE_ID || env.NODE_ENV === 'production') return false;
  return argv.includes('--dev-tools');
}
