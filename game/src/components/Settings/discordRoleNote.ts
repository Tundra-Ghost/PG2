/**
 * The line about the Discord role for linked players (Settings > Account). Null while the
 * role is not set up on the server, so players never see it before it works.
 */
export function discordRoleNote(roleOn: boolean, linked: boolean): string | null {
  if (!roleOn) return null;
  return linked
    ? 'You get the linked-player role on our Discord server, within a few hours of joining it.'
    : 'Linking also gives you a role on our Discord server.';
}
