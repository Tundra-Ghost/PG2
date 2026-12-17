/** The downloaded edition embeds assets and has no game server. */
export const portable = typeof window !== 'undefined' &&
  (import.meta.env.VITE_ROOST_BETA === '1' || 'gameFiles' in window || ['file:', 'content:'].includes(window.location.protocol));
