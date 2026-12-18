/**
 * Music manager (docs/audio/music-list.md).
 *
 * The game asks for a track by id. Each id falls back along a chain until it
 * reaches a file that ships, so a track the owner has not made yet plays a
 * placeholder. Stingers have no placeholder: a missing one plays nothing.
 *
 * Tracks are plain <audio> elements created only when first needed, so the
 * first page load fetches no music at all. Tracks crossfade. Reduce Motion
 * does not change audio. Music pauses while the page is hidden (phones keep
 * a background tab's audio playing) and resumes when the player comes back.
 */

export type MusicTrackId =
  | 'menu-morning' | 'menu-dusk' | 'menu-night' | 'roost-shop'
  | 'battle-casual' | 'battle-ranked' | 'battle-fast' | 'battle-2v1' | 'battle-tension'
  | 'tower-1' | 'tower-1-battle' | 'boss-wren-1' | 'boss-wren-2' | 'boss-wren-3'
  | 'tower-2' | 'tower-3' | 'tower-4' | 'tower-5'
  | 'sting-victory' | 'sting-defeat' | 'sting-reginald'
  | 'roost-park' | 'roost-subway' | 'roost-exchange' | 'roost-neon'
  | 'roost-cathedral' | 'roost-roofs' | 'roost-boss' | 'roost-mayhem'
  | 'roost-glasshouse' | 'roost-ferry' | 'roost-aviary' | 'roost-belfry' | 'roost-snow' | 'roost-siege' | 'roost-dawn'
  | 'bgm-menu' | 'bgm-game';

/**
 * Tracks that ship, as file names in public/sounds (played from
 * sounds/<file>). Add an id here when its file lands there. Nothing else needs to change.
 */
const SHIPPED_TRACKS: Partial<Record<MusicTrackId, string>> = {
  'bgm-menu': 'bgm-menu.mp3',
  'bgm-game': 'bgm-game.mp3',
  'roost-park': 'bgm-roost-park.mp3',
  'roost-subway': 'bgm-roost-subway.mp3',
  'roost-exchange': 'bgm-roost-exchange.mp3',
  'roost-neon': 'bgm-roost-neon.mp3',
  'roost-cathedral': 'bgm-roost-cathedral.mp3',
  'roost-roofs': 'bgm-roost-roofs.mp3',
  'roost-boss': 'bgm-roost-boss.mp3',
  'roost-mayhem': 'bgm-roost-mayhem.mp3',
  'roost-glasshouse': 'bgm-roost-glasshouse.mp3',
  'roost-ferry': 'bgm-roost-ferry.mp3',
  'roost-aviary': 'bgm-roost-aviary.mp3',
  'roost-belfry': 'bgm-roost-belfry.mp3',
  'roost-snow': 'bgm-roost-snow.mp3',
  'roost-siege': 'bgm-roost-siege.mp3',
  'roost-dawn': 'bgm-roost-dawn.mp3',
  'battle-fast': 'bgm-storm.mp3',
  'battle-tension': 'bgm-storm.mp3',
};

/** Where each id goes when its own file is missing. Stingers are absent on purpose. */
const FALLBACK: Partial<Record<MusicTrackId, MusicTrackId>> = {
  'menu-morning': 'bgm-menu',
  'menu-dusk': 'bgm-menu',
  'menu-night': 'bgm-menu',
  'roost-shop': 'bgm-menu',
  'battle-casual': 'bgm-game',
  'battle-ranked': 'battle-casual',
  'battle-fast': 'battle-casual',
  'battle-2v1': 'battle-casual',
  'battle-tension': 'bgm-game',
  'tower-1': 'bgm-menu',
  'tower-1-battle': 'battle-casual',
  'boss-wren-1': 'tower-1-battle',
  'boss-wren-2': 'boss-wren-1',
  'boss-wren-3': 'boss-wren-2',
  'tower-2': 'bgm-menu',
  'tower-3': 'bgm-menu',
  'tower-4': 'bgm-menu',
  'tower-5': 'bgm-menu',
};

/** Crossfade length. Short enough that a tension swap feels immediate. */
export const FADE_MS = 800;
/** Music level while a stinger plays, as a share of the music volume. */
const DUCK = 0.25;
const TICK_MS = 50;
/** Paused tracks kept so returning to one (for example after tension) resumes where it was. */
const PARK_LIMIT = 4;

const BASE = (import.meta.env?.BASE_URL ?? '/').replace(/\/$/, '');

/** The file a track id plays, or null when nothing ships for it. */
export function resolveTrack(id: MusicTrackId): string | null {
  let at: MusicTrackId | undefined = id;
  for (let hops = 0; at && hops < 8; hops++) {
    const file = SHIPPED_TRACKS[at];
    if (file) return `${BASE}/sounds/${file}`;
    if (at === id && id.startsWith('sting-')) return null;
    at = FALLBACK[at];
  }
  return null;
}

/** The Park menu track for an hour of the day (0 to 23). */
export function menuTrackFor(hour: number): MusicTrackId {
  if (hour >= 5 && hour < 17) return 'menu-morning';
  if (hour >= 17 && hour < 21) return 'menu-dusk';
  return 'menu-night';
}

// ── State ──────────────────────────────────────────────────────────────────

interface Voice {
  path: string;
  el: HTMLAudioElement;
  /** 0 to 1, multiplied by the music volume. */
  gain: number;
  target: number;
  bed: number;
}

/** Optional Web Audio parts follow the foreground transport, including fades,
 * ducking, hide and browser unlock. No campaign code in the title bundle. */
export interface MusicLayers {
  paused: boolean;
  bed: number;
  update(el: HTMLAudioElement | null, gain: number): void;
  unlock?(): void;
}
let layers: MusicLayers | undefined;
const unavailable = new Set<string>();
function usingFallback() {
  return !!base && unavailable.has(base);
}
let enabled = true;
let volume = 0.35;
let base: MusicTrackId | null = null;
let tension = false;
let voices: Voice[] = [];
const parked = new Map<string, HTMLAudioElement>();
let stingerEl: HTMLAudioElement | null = null;
let stingQueue: string[] = [];
let duck = 1;
let duckTarget = 1;

// Leave the backing track playing through a short solo. Owners release
// independently, including when a dialog is dismissed during playback.
const solos = new Set<symbol>();
export function lowerMusicForSolo() {
  const owner = Symbol();
  solos.add(owner);
  startTicking();
  return () => {
    if (solos.delete(owner)) startTicking();
  };
}
let result: HTMLAudioElement | undefined;
let resultLimit: ReturnType<typeof setTimeout> | undefined;
const RESULT_DUCK = 0.5;
let timer: ReturnType<typeof setInterval> | null = null;
/** A play() the browser blocked until the first tap. */
let pendingUnlock = false;
let pausedByHide = false;

function pageHidden(): boolean {
  return typeof document !== 'undefined' && document.visibilityState === 'hidden';
}

/** Fast tables already play the storm recording. Push that same transport
 * up a whole tone under check or clock pressure. No second, out-of-phase
 * copy and no pitch-correction work on phones. */
function pressure(v: Voice) {
  return tension && base === 'battle-fast' && v.path === resolveTrack('battle-fast');
}

function setTempo(v: Voice) {
  const raised = pressure(v);
  const rate = raised ? 2 ** (2 / 12) : 1;
  if (v.el.playbackRate === rate) return;
  try {
    v.el.preservesPitch = !raised;
    v.el.playbackRate = rate;
  } catch {
    // A restricted media element still makes room for the clock and check.
  }
}

function applyVolume(v: Voice) {
  const level = Math.max(0, Math.min(1, v.gain * volume * duck));
  const current = v.target > 0 && !tension && !usingFallback() ? layers : undefined;
  if (v.target > 0) v.bed = current?.bed ?? (pressure(v) ? 0.82 : 1);
  v.el.volume = level * v.bed;
  if (current && !pageHidden()) current.update(v.el, level);
}

function tryPlay(el: HTMLAudioElement) {
  el.play().catch(() => {
    pendingUnlock = true;
  });
}

function park(v: Voice) {
  v.el.pause();
  parked.delete(v.path);
  parked.set(v.path, v.el);
  while (parked.size > PARK_LIMIT) {
    const oldest = parked.keys().next().value as string;
    const dropped = parked.get(oldest);
    parked.delete(oldest);
    // Free the audio buffer now, which matters on phones.
    dropped?.removeAttribute?.('src');
    dropped?.load?.();
  }
}

function tick() {
  const step = TICK_MS / FADE_MS;
  for (const v of voices) {
    if (v.gain < v.target) v.gain = Math.min(v.target, v.gain + step);
    else if (v.gain > v.target) v.gain = Math.max(v.target, v.gain - step);
  }
  // Give the result attack space within 100 ms, then recover over 600 ms.
  const level = solos.size ? 0.08 : duckTarget;
  if (duck < level) duck = Math.min(level, duck + TICK_MS / 1200);
  else if (duck > level) duck = Math.max(level, duck - TICK_MS / 200);
  const done = voices.filter(v => v.target === 0 && v.gain === 0);
  done.forEach(park);
  voices = voices.filter(v => !done.includes(v));
  voices.forEach(applyVolume);
  const settled = voices.every(v => v.gain === v.target) && duck === level;
  if (settled && timer) {
    clearInterval(timer);
    timer = null;
  }
}

function startTicking() {
  if (!timer) timer = setInterval(tick, TICK_MS);
}

/** Drop every voice at once (no fade), keeping their positions. */
function cutAll() {
  layers?.update(null, 0);
  voices.forEach(park);
  voices = [];
}

function wantedPath(): string | null {
  if (!enabled || !base) return null;
  if (tension) {
    const t = resolveTrack('battle-tension');
    if (t) return t;
  }
  if (usingFallback()) return resolveTrack('battle-fast');
  return resolveTrack(base);
}

/** Make the playing music match what the game asked for. */
function sync() {
  if (layers?.paused) { cutAll(); return; }
  const path = wantedPath();
  const top = voices.find(v => v.target > 0);
  if (top && top.path === path) {
    setTempo(top);
    applyVolume(top);
    return;
  }
  layers?.update(null, 0);

  // While hidden there is nothing to hear, so switch at once and wait.
  const instant = pageHidden() || voices.length === 0;
  if (instant) cutAll();
  else voices.forEach(v => (v.target = 0));

  if (path) {
    let voice = voices.find(v => v.path === path);
    if (!voice) {
      const el = parked.get(path) ?? new Audio(path);
      parked.delete(path);
      el.loop = true;
      if (base?.startsWith('roost-') && !usingFallback() && !tension) {
        // A cached installation may lack the newest stems. Keep combat audible.
        el.onerror = () => {
          if (!base || !voices.some(v => v.el === el && v.target > 0)) return;
          unavailable.add(base);
          sync();
        };
      }
      voice = { path, el, gain: instant ? 1 : 0, target: 1, bed: 1 };
      voices.push(voice);
    }
    voice.target = 1;
    setTempo(voice);
    applyVolume(voice);
    if (pageHidden()) pausedByHide = true;
    else tryPlay(voice.el);
  }
  voices.forEach(applyVolume);
  startTicking();
}

// ── Stingers ───────────────────────────────────────────────────────────────

function endStinger() {
  stingerEl = null;
  const next = stingQueue.shift();
  if (next) {
    playOneStinger(next);
    return;
  }
  duckTarget = result ? RESULT_DUCK : 1;
  startTicking();
}

/** A stinger that never ends or errors must not keep the music ducked. */
const STINGER_LIMIT_MS = 15_000;

function silence(el: HTMLAudioElement) {
  el.onended = null;
  el.onerror = null;
  el.pause();
}

function playOneStinger(path: string) {
  const el = new Audio(path);
  el.loop = false;
  el.volume = Math.min(1, volume * 1.4);
  // Only the stinger still playing may move the queue on; a late event from an old one is ignored.
  const done = () => {
    if (stingerEl !== el) return;
    endStinger();
  };
  el.onended = done;
  el.onerror = done;
  stingerEl = el;
  el.play().catch(done);
  setTimeout(done, STINGER_LIMIT_MS);
}

/**
 * Play short one-shot pieces in order, with the music lowered under them.
 * Ids with no file are skipped.
 */
export function playStingers(ids: readonly MusicTrackId[]) {
  if (!enabled || pageHidden()) return;
  const paths = ids.map(resolveTrack).filter((p): p is string => p !== null);
  if (paths.length === 0) return;
  if (stingerEl) silence(stingerEl);
  stingQueue = paths.slice(1);
  duckTarget = DUCK;
  startTicking();
  playOneStinger(paths[0]);
}

/** The recorded outcome is SFX, so only duck when play() really starts.
 * A superseded recording must not release its successor's mix. */
export function duckResult(el: HTMLAudioElement) {
  if (!enabled || !volume || pageHidden() || !voices.length || el.paused) return;
  result = el;
  clearTimeout(resultLimit);
  // All three clips finish in under two seconds. Guard a lost media event.
  resultLimit = setTimeout(() => releaseResult(el), 2400);
  if (!stingerEl) {
    duckTarget = RESULT_DUCK;
    startTicking();
  }
}

export function releaseResult(el: HTMLAudioElement) {
  if (el !== result) return;
  clearTimeout(resultLimit);
  result = undefined;
  if (!stingerEl) {
    duckTarget = 1;
    startTicking();
  }
}

function stopStingers() {
  clearTimeout(resultLimit);
  result = undefined;
  stingQueue = [];
  if (stingerEl) {
    silence(stingerEl);
    stingerEl = null;
  }
  duck = duckTarget = 1;
}

// ── Public API ─────────────────────────────────────────────────────────────

/** Ask for a bed track. Repeating the same id does nothing. */
export function setMusic(id: MusicTrackId, parts?: MusicLayers) {
  if (parts !== layers) layers?.update(null, 0);
  layers = parts;
  // The single-file Lite export excludes district recordings.
  if (id.startsWith('roost-') && !resolveTrack(id)) unavailable.add(id);
  base = id;
  sync();
}

/** Swap to the tension track (check or low time) and back. */
export function setMusicTension(on: boolean) {
  if (tension === on) return;
  tension = on;
  sync();
}

export function stopMusic() {
  base = null;
  tension = false;
  stopStingers();
  cutAll();
  layers = undefined;
  pendingUnlock = false;
  pausedByHide = false;
}

/** A scene can unmount just after another scene has taken the transport. */
export function stopMusicLayers(owner: MusicLayers) {
  if (layers !== owner) return;
  // Crossfade on scene changes; mute, hide and explicit stop still cut at once.
  layers.update(null, 0);
  layers = undefined;
  base = null;
  sync();
}

export function setMusicOptions(o: { enabled: boolean; volume: number }) {
  const wasEnabled = enabled;
  enabled = o.enabled;
  volume = o.volume;
  if (!enabled) {
    stopStingers();
    cutAll();
    pendingUnlock = false;
    pausedByHide = false;
    return;
  }
  voices.forEach(applyVolume);
  if (!wasEnabled) sync();
}

/** Call on the first user interaction: browsers block music until then. */
export function unlockMusic() {
  if (layers && enabled && !layers.paused && !pageHidden()) layers.unlock?.();
  if (!pendingUnlock) return;
  pendingUnlock = false;
  if (pageHidden()) return;
  voices.filter(v => v.target > 0).forEach(v => tryPlay(v.el));
}

// ── Leaving the page ───────────────────────────────────────────────────────

function pauseForHide() {
  stopStingers();
  // Finish any fade now: only the wanted track comes back.
  voices.filter(v => v.target === 0).forEach(park);
  voices = voices.filter(v => v.target > 0);
  voices.forEach(v => {
    v.gain = v.target;
    applyVolume(v);
    if (!v.el.paused) {
      v.el.pause();
      pausedByHide = true;
    }
  });
  layers?.update(null, 0);
}

function resumeAfterHide() {
  if (!pausedByHide) return;
  pausedByHide = false;
  if (!enabled) return;
  voices.forEach(v => { tryPlay(v.el); applyVolume(v); });
}

if (typeof document !== 'undefined' && typeof window !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') pauseForHide();
    else resumeAfterHide();
  });
  window.addEventListener('pagehide', pauseForHide);
  window.addEventListener('pageshow', () => {
    if (!pageHidden()) resumeAfterHide();
  });
}
