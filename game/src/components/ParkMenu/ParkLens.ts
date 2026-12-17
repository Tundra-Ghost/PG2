export type Subject = -1 | 0 | 1;
export type Framing = { subject: Subject; zoom: number };
export type ParkLens = {
  frame: (view: Framing | null, reset?: boolean) => void;
  turn: (x: number, y: number) => void;
  pose: (side: -1 | 1) => void;
  snapshot: () => string | undefined;
};

export function framing(view: Framing, aspect: number) {
  const { subject, zoom } = view;
  // Frame the tips of a bird's crown and its feet. In wide shots
  // the silhouettes keep clear of the foreground piece bases.
  const room = Math.max(11, 17.6 / aspect);
  const portrait = Math.max(8.65, 9.6 / aspect);
  return {
    targetX: subject * 3.42,
    targetY: subject ? 2.11 : 1.74,
    radius: (subject ? portrait : room) / zoom,
  };
}

const key = 'pigeon-chess:park-light';
export function skyChoice() {
  try {
    const n = localStorage.getItem(key);
    return n === '0' ? 0 : n === '1' ? 1 : 2;
  } catch {
    return 2;
  }
}
export function rememberSky(n: number) {
  try {
    localStorage.setItem(key, String(n));
  } catch {
    /* Guest session only. */
  }
}
