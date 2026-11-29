/** The game server. Its own file so menu code can read it without the online match code (#243). */
export const SERVER_URL: string = import.meta.env.VITE_SERVER_URL ?? 'http://localhost:3001';
