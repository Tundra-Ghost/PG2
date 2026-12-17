import { beats, legal, opens, part, playedAll, routes, square, type Study } from './movement';

export const studies: Study[] = [
  {
    title: 'A spare chair',
    walls: ['c2', 'f2', 'b5'].map(square),
    parts: [part('rook', 'a1', 'a4 d6', 'f6')],
  },
  {
    title: 'Through the wall',
    walls: ['a1', 'f2', 'a2'].map(square),
    parts: [part('rook', 'f6', 'a4 e4', 'e1'), part('bishop', 'c5', 'd4 b6', 'c1', 'a4')],
  },
  {
    title: 'A table for four',
    walls: ['f6', 'e2', 'f3', 'e1', 'b2'].map(square),
    parts: [
      part('rook', 'a6', 'a5 a2', 'd1'),
      part('bishop', 'f2', 'd4 c3', 'e5', 'a2'),
      part('knight', 'c4', 'a3 b5', 'b1', 'd4'),
    ],
  },
];

const tracks = studies.flatMap((study, index) =>
  study.parts.map((voice, channel) => ({ study, index, channel, voice })),
);
export type Score = {
  reels: number[][];
  path: number[];
  page: 'film' | 'board' | 'answer' | 'end';
  shot: number;
};
export function fresh(): Score {
  return { reels: [], path: [], page: 'film', shot: 0 };
}
export function act(s: Score) {
  return tracks[s.reels.length]?.index ?? studies.length;
}
export function board(s: Score) {
  const count = s.reels.length;
  const { channel, index, study, voice } = tracks[count];
  const echoes = s.reels.slice(count - channel);
  const lift = opens(voice, echoes[channel - 1] ?? []);
  const n = s.path.length;
  return {
    index,
    study,
    channel,
    voice,
    echoes,
    lift,
    moves: legal(study.walls, voice, lift, s.path),
    valid: playedAll(voice, s.path),
    position: s.path[n - 1] ?? voice.start,
    pins: voice.pins.filter((i) => !s.path.includes(i)),
    last: channel === study.parts.length - 1,
    full: n === beats,
  };
}
export function finishFilm(s: Score): Score {
  if (s.page !== 'film') return s;
  return { ...s, page: act(s) === studies.length ? 'end' : 'board', shot: 0 };
}
export function move(s: Score, to: number): Score {
  if (s.page !== 'board' || !board(s).moves.includes(to)) return s;
  return { ...s, path: [...s.path, to] };
}
export function back(s: Score, amount = 1): Score {
  if (s.page !== 'board' || !s.path.length || !Number.isInteger(amount) || amount < 1) return s;
  return { ...s, path: s.path.slice(0, -amount) };
}
export function keep(s: Score): Score {
  if (s.page !== 'board') return s;
  const { valid, last } = board(s);
  if (!valid) return s;
  const reels = [...s.reels, s.path];
  return {
    reels,
    path: [],
    shot: 0,
    page: reels.length === tracks.length ? 'answer' : last ? 'film' : 'board',
  };
}
export function ring(s: Score): Score {
  return s.page === 'answer' ? { ...s, page: 'film', shot: 0 } : s;
}

// Offer one exact next step or the shortest rewind to a playable prefix.
// Four beats and two compulsory landings keep this search bounded on phones.
export function guide(s: Score) {
  const { study, voice, lift } = board(s);
  for (let n = s.path.length; n >= 0; n--) {
    const [solution] = routes(study.walls, voice, lift, s.path.slice(0, n), 1);
    if (solution) return { undo: s.path.length - n, to: solution[n] };
  }
  return undefined;
}

// Replay, never trust a stored next act, cleared gate or award. No older
// archive, the player's normal chess history or campaign profile is loaded.
export function restore(raw: string): Score | undefined {
  if (raw.length > 1100) return;
  try {
    const { reels, path, page, shot } = JSON.parse(raw);
    if (
      !Array.isArray(reels) ||
      reels.length > tracks.length ||
      !Array.isArray(path) ||
      !Number.isInteger(shot) ||
      shot < 0 ||
      shot > 128
    )
      return;
    let s = fresh();
    const play = (path: unknown) => {
      if (!Array.isArray(path) || path.length > beats) return false;
      for (const at of path) {
        const next = move(s, at);
        if (next === s) return false;
        s = next;
      }
      return true;
    };
    for (const take of reels) {
      s = finishFilm(s);
      if (!play(take) || take.length !== beats) return;
      const next = keep(s);
      if (next === s) return;
      s = next;
    }
    if (page !== 'answer') s = ring(s);
    if (page !== 'film') s = finishFilm(s);
    if (page !== s.page || (page !== 'film' && shot) || !play(path)) return;
    return { ...s, shot };
  } catch {
    return;
  }
}
