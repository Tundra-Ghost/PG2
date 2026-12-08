/**
 * The line about the Discord role for linked players (Settings > Account). Null while the
 * role is not set up on the server, so players never see it before it works.
 */
export function discordRoleNote(roleOn: boolean, linked: boolean): string | null {
  if (!roleOn) return null;
  return linked
    ? 'You get the Linked role on the Pigeon Chess Discord server. Not in the server yet? Join it and the role comes within a few hours.'
    : 'Linking also gives you the Linked role on the Pigeon Chess Discord server.';
}
