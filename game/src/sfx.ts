import { effectOutput, effectsHidden } from './effectsBus';
import { MODIFIER_IDS } from './gameCoreLite';
import { getSoundOptions, playRecorded } from './sound';

/**
 * Sounds for modifier events and check (art-direction.md section 14).
 *
 * Most sounds are recorded: assets/sfx/mod-<name>.mp3, cut from the Sonniss
 * picks (docs/audio/sonniss-picks.md) and played through sound.ts. A name
 * with no file plays its Web Audio recipe below instead: the coos (the
 * bundle has no pigeons) and the check warning. Every sound stays under
 * 1.5 seconds, and every
 * sound has a visual twin (the event banner and the match feed), so the
 * game is fully playable muted.
 */

let ctx: AudioContext | null = null;
let noise: AudioBuffer | null = null;

export function audio(): AudioContext | null {
  if (typeof window === 'undefined' || !('AudioContext' in window)) return null;
  try {
    if (!ctx || ctx.state === 'closed') ctx = new AudioContext();
    if (ctx.state === 'suspended') void ctx.resume().catch(() => {});
  } catch {
    // Web Audio can be present but unavailable during mobile audio interruptions.
    return null;
  }
  return ctx;
}

function noiseBuffer(ac: AudioContext): AudioBuffer {
  if (noise) return noise;
  noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return noise;
}

type Env = { at?: number; attack?: number; hold?: number; release: number; peak?: number };

/** A gain node shaped as attack, hold, then exponential release. */
function envelope(ac: AudioContext, out: AudioNode, { at = 0, attack = 0.005, hold = 0, release, peak = 1 }: Env) {
  const g = ac.createGain();
  const t = ac.currentTime + at;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + attack);
  g.gain.setValueAtTime(peak, t + attack + hold);
  g.gain.exponentialRampToValueAtTime(0.0001, t + attack + hold + release);
  g.connect(out);
  return { node: g, start: t, end: t + attack + hold + release };
}

function tone(
  ac: AudioContext,
  out: AudioNode,
  freq: number,
  env: Env,
  { type = 'sine' as OscillatorType, to, vibrato = 0 }: { type?: OscillatorType; to?: number; vibrato?: number } = {},
) {
  const e = envelope(ac, out, env);
  const osc = ac.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, e.start);
  if (to) osc.frequency.exponentialRampToValueAtTime(to, e.end);
  if (vibrato) {
    const lfo = ac.createOscillator();
    const depth = ac.createGain();
    lfo.frequency.value = vibrato;
    depth.gain.value = freq * 0.04;
    lfo.connect(depth).connect(osc.frequency);
    lfo.start(e.start);
    lfo.stop(e.end);
  }
  osc.connect(e.node);
  osc.start(e.start);
  osc.stop(e.end + 0.02);
}

function hiss(
  ac: AudioContext,
  out: AudioNode,
  env: Env,
  { type = 'bandpass' as BiquadFilterType, freq = 1000, to, q = 1 }: { type?: BiquadFilterType; freq?: number; to?: number; q?: number } = {},
) {
  const e = envelope(ac, out, env);
  const src = ac.createBufferSource();
  src.buffer = noiseBuffer(ac);
  const filter = ac.createBiquadFilter();
  filter.type = type;
  filter.Q.value = q;
  filter.frequency.setValueAtTime(freq, e.start);
  if (to) filter.frequency.exponentialRampToValueAtTime(to, e.end);
  src.connect(filter).connect(e.node);
  src.start(e.start, Math.random());
  src.stop(e.end + 0.02);
}

type Recipe = (ac: AudioContext, out: AudioNode) => void;

const RECIPES = {
  /** Sizzle and a low thud as a piece burns. */
  lava(ac, out) {
    tone(ac, out, 90, { release: 0.35, peak: 0.45 }, { to: 40 });
    hiss(ac, out, { attack: 0.02, release: 0.7, peak: 0.3 }, { type: 'highpass', freq: 3000 });
    hiss(ac, out, { at: 0.05, release: 0.5, peak: 0.25 }, { freq: 800, to: 300, q: 2 });
  },
  /** Glassy crackle: frost and ice. */
  freeze(ac, out) {
    [2093, 2637, 3136, 4186].forEach((f, i) =>
      tone(ac, out, f, { at: i * 0.04, release: 0.5, peak: 0.12 }, { type: 'triangle' }));
    hiss(ac, out, { release: 0.15, peak: 0.3 }, { type: 'highpass', freq: 6000 });
  },
  /** Distant thunder. */
  storm(ac, out) {
    hiss(ac, out, { attack: 0.05, hold: 0.1, release: 1.2, peak: 0.9 }, { type: 'lowpass', freq: 400, to: 80 });
    hiss(ac, out, { release: 0.12, peak: 0.4 }, { type: 'highpass', freq: 2000 });
  },
  /** A low rolling rumble: earthquakes. */
  rumble(ac, out) {
    hiss(ac, out, { attack: 0.08, hold: 0.25, release: 0.9, peak: 0.8 }, { type: 'lowpass', freq: 220, to: 60 });
    tone(ac, out, 48, { attack: 0.05, hold: 0.2, release: 0.8, peak: 0.35 }, { vibrato: 9 });
  },
  /** A heavy slash. */
  berserker(ac, out) {
    hiss(ac, out, { attack: 0.03, release: 0.18, peak: 0.6 }, { freq: 600, to: 3000, q: 3 });
    tone(ac, out, 110, { at: 0.12, release: 0.3, peak: 0.7 }, { type: 'sawtooth', to: 55 });
  },
  /** Cannon boom. */
  cannon(ac, out) {
    tone(ac, out, 150, { release: 0.6, peak: 0.5 }, { to: 35 });
    hiss(ac, out, { release: 0.9, peak: 0.4 }, { type: 'lowpass', freq: 1500, to: 100 });
  },
  /** Rising whoosh: teleports, swaps, dashes. */
  whoosh(ac, out) {
    hiss(ac, out, { attack: 0.15, release: 0.35, peak: 1 }, { freq: 300, to: 4000, q: 4 });
    tone(ac, out, 300, { attack: 0.1, release: 0.3, peak: 0.25 }, { to: 1200 });
  },
  /** Wet squelch: swamp and fungus. */
  squelch(ac, out) {
    hiss(ac, out, { attack: 0.02, release: 0.25, peak: 0.6 }, { freq: 500, to: 180, q: 6 });
    tone(ac, out, 180, { attack: 0.01, release: 0.18, peak: 0.3 }, { to: 90 });
  },
  /** A wave washing in: the tide. */
  splash(ac, out) {
    hiss(ac, out, { attack: 0.25, hold: 0.1, release: 0.8, peak: 0.6 }, { type: 'lowpass', freq: 900, to: 2500 });
    hiss(ac, out, { at: 0.2, release: 0.5, peak: 0.25 }, { type: 'highpass', freq: 4000 });
  },
  /** Machine whirr: belts, roundabouts, the Roomba. */
  whirr(ac, out) {
    tone(ac, out, 140, { attack: 0.05, hold: 0.25, release: 0.2, peak: 0.18 }, { type: 'sawtooth', vibrato: 18 });
    hiss(ac, out, { attack: 0.05, hold: 0.25, release: 0.2, peak: 0.15 }, { freq: 1200, q: 3 });
  },
  /** Gerald coos. Also the flock, the statue and every pigeon. */
  coo(ac, out) {
    tone(ac, out, 520, { attack: 0.04, hold: 0.08, release: 0.15, peak: 0.25 }, { to: 380, vibrato: 28 });
    tone(ac, out, 470, { at: 0.3, attack: 0.04, hold: 0.12, release: 0.2, peak: 0.25 }, { to: 340, vibrato: 28 });
  },
  /** Bright shimmer when an ability fires. */
  ability(ac, out) {
    [659, 880, 1175, 1568].forEach((f, i) =>
      tone(ac, out, f, { at: i * 0.05, release: 0.35, peak: 0.25 }, { type: 'triangle' }));
  },
  /** A soft glint: something is shown or revealed. */
  reveal(ac, out) {
    tone(ac, out, 1568, { release: 0.3, peak: 0.12 }, { type: 'triangle' });
    tone(ac, out, 2349, { at: 0.07, release: 0.35, peak: 0.08 }, { type: 'triangle' });
  },
  /** A low swell: fog, smoke, the dark. */
  fog(ac, out) {
    hiss(ac, out, { attack: 0.35, hold: 0.1, release: 0.6, peak: 0.35 }, { type: 'lowpass', freq: 600, to: 300 });
    tone(ac, out, 196, { attack: 0.3, release: 0.6, peak: 0.08 }, { type: 'triangle', to: 185 });
  },
  /** Cartoon boing: YEET, seagulls, sneezes, lag. */
  boing(ac, out) {
    tone(ac, out, 220, { release: 0.4, peak: 0.3 }, { type: 'triangle', to: 660, vibrato: 14 });
  },
  /** Two dice on wood. */
  dice(ac, out) {
    [0, 0.07, 0.15, 0.21].forEach((at, i) =>
      hiss(ac, out, { at, release: 0.05, peak: 0.5 - i * 0.08 }, { freq: 2500, q: 5 }));
  },
  /** Coins: buying, bribing, taxes. */
  coin(ac, out) {
    tone(ac, out, 1976, { release: 0.25, peak: 0.18 }, { type: 'square' });
    tone(ac, out, 2637, { at: 0.08, release: 0.4, peak: 0.14 }, { type: 'square' });
  },
  /** Falling minor stinger. */
  traitor(ac, out) {
    [440, 415, 330].forEach((f, i) =>
      tone(ac, out, f, { at: i * 0.12, release: 0.35, peak: 0.3 }, { type: 'sawtooth' }));
  },
  /** Low gong for the biggest events. */
  gong(ac, out) {
    [65, 98, 131, 175].forEach((f, i) =>
      tone(ac, out, f * (1 + i * 0.003), { attack: 0.01, release: 1.4, peak: 0.35 / (i + 1) }));
  },
  /** Two-note warning for check. */
  check(ac, out) {
    tone(ac, out, 880, { release: 0.15, peak: 0.2 }, { type: 'square' });
    tone(ac, out, 698, { at: 0.12, release: 0.22, peak: 0.2 }, { type: 'square' });
  },
  /** Soft chime for curses and rule changes that need no sound of their own. */
  chime(ac, out) {
    tone(ac, out, 784, { release: 0.5, peak: 0.3 });
    tone(ac, out, 1175, { at: 0.06, release: 0.5, peak: 0.15 });
  },
} satisfies Record<string, Recipe>;

export type SfxName = keyof typeof RECIPES;
export const SFX_NAMES = Object.keys(RECIPES) as SfxName[];

/**
 * Starts the audio context. Call it from a tap or click: Safari only lets
 * a page start sound inside a user gesture.
 */
export function unlockSfx() {
  if (getSoundOptions().sfxEnabled) audio();
}

/** One short gesture per weather change, distinct from the Play button. */
export function playSky(sky: number) {
  const { sfxEnabled, sfxVolume } = getSoundOptions();
  if (!sfxEnabled || !sfxVolume || effectsHidden()) return;
  const ac = audio();
  if (!ac) return;
  const out = effectOutput(ac);
  if (sky === 2) {
    // Ember sky: a bell falling into a gust.
    tone(ac, out, 294, { release: 0.78, peak: 0.18 * sfxVolume }, { to: 73, type: 'triangle' });
    hiss(ac, out, { attack: 0.14, release: 0.62, peak: 0.17 * sfxVolume }, { freq: 450, to: 3600 });
  } else if (sky === 1) {
    // Night: a pair of distant glass bells.
    [880, 659].forEach((hz, i) => {
      const at = i * 0.16;
      tone(ac, out, hz, { at, attack: 0.022, release: 0.69, peak: 0.102 * sfxVolume });
      tone(ac, out, hz * 2.72, { at, release: 0.31, peak: 0.027 * sfxVolume });
    });
  } else {
    // Morning: a breeze and two answering whistles.
    hiss(ac, out, { attack: 0.18, release: 0.58, peak: 0.087 * sfxVolume }, { freq: 3200, to: 900 });
    tone(ac, out, 990, { at: 0.058, attack: 0.04, release: 0.165, peak: 0.055 * sfxVolume }, { to: 1670 });
    tone(ac, out, 1480, { at: 0.25, attack: 0.029, release: 0.23, peak: 0.043 * sfxVolume }, { to: 1175 });
  }
}

/** A short mallet chord for opening play and a two-note camera cue. */
export function playChime(cue: 'play' | 'tilt') {
  const { sfxEnabled, sfxVolume } = getSoundOptions();
  if (!sfxEnabled || !sfxVolume || effectsHidden()) return;
  const ac = audio();
  if (!ac) return;
  const notes = cue === 'play' ? [392, 493.88, 587.33, 784] : [523.25, 659.25];
  notes.forEach((hz,i) => {
    const at = i * .067;
    tone(ac,effectOutput(ac),hz,{at,peak:.13*sfxVolume,release:.39},{type:'triangle'});
    tone(ac,effectOutput(ac),hz*2.005,{at,peak:.05*sfxVolume,release:.17});
  });
}

export function playSynth(name: SfxName) {
  const { sfxEnabled, sfxVolume } = getSoundOptions();
  if (!sfxEnabled || sfxVolume <= 0) return;
  if (playRecorded(name)) return;
  const ac = audio();
  if (!ac) return;
  const master = ac.createGain();
  master.gain.value = sfxVolume;
  master.connect(effectOutput(ac));
  RECIPES[name](ac, master);
}

const M = MODIFIER_IDS;

/**
 * The sound for each card's events. Every card is listed, so a new card
 * needs a deliberate choice (the test checks this). null means silent:
 * cards that fire on almost every move, where a sound would wear thin.
 */
export const EVENT_SOUNDS: Record<string, SfxName | null> = {
  // A · Board Mutations
  [M.cordycepticSpread]: 'squelch',
  [M.floorIsLava]: 'lava',
  [M.ventTiles]: 'whoosh',
  [M.winterIsComing]: 'freeze',
  [M.stormClosesIn]: 'storm',
  [M.thisIsMySwamp]: 'squelch',
  [M.gravitationalAnomaly]: 'gong',
  [M.bandersnatch]: null, // mirrors nearly every move; the mirrored move is the visual
  [M.theBirds]: 'coo',
  [M.factoryMustGrow]: 'whirr',
  [M.thinkingWithPortals]: 'whoosh',
  [M.letItGo]: 'freeze',
  [M.magicRoundabout]: 'whirr',
  [M.minesweeper]: 'cannon',
  [M.theRoomba]: 'whirr',
  [M.monumentToGerald]: 'coo',
  [M.tideGoesIn]: 'splash',
  [M.shakeItOff]: 'rumble',
  [M.cropCircles]: 'reveal',
  [M.oneWayStreet]: 'chime',
  // B · Cursed
  [M.youDied]: 'gong',
  [M.gerald]: 'coo',
  [M.noIDontThinkIWill]: 'chime',
  [M.heavyIsTheCrown]: 'chime',
  [M.fiftyFirstMoves]: 'fog',
  [M.traitor]: 'traitor',
  [M.conscientiousObjector]: 'chime',
  [M.reginaldBeak]: null, // reviews every move
  [M.speedrun]: 'chime',
  [M.mainCharacterSyndrome]: 'chime',
  [M.caseOfTheMondays]: 'chime',
  [M.blessYou]: 'boing',
  [M.deathAndTaxes]: 'coin',
  [M.imposterSyndrome]: 'boing',
  [M.commitmentIssues]: 'chime',
  [M.lunchBreak]: 'chime',
  [M.mine]: 'boing',
  [M.rubberBanding]: 'boing',
  [M.peerPressure]: 'chime',
  [M.rollForInitiative]: 'dice',
  [M.whackAMole]: 'boing',
  // C · Active Abilities
  [M.noFlyZone]: 'ability',
  [M.forgiveMe]: 'ability',
  [M.didIDoThat]: 'ability',
  [M.retaliatorySwipe]: 'ability',
  [M.quietQuitting]: 'ability',
  [M.forTheEmperor]: 'cannon',
  [M.theSnap]: 'ability',
  [M.bankedEnPassant]: 'ability',
  [M.yeet]: 'boing',
  [M.leapOfFaith]: 'whoosh',
  [M.getOverHere]: 'whoosh',
  [M.freakyFriday]: 'whoosh',
  [M.holdMyBread]: 'ability',
  [M.runForrestRun]: 'whoosh',
  [M.ctrlZ]: 'ability',
  [M.bulletTime]: 'whoosh',
  [M.getOffMyLawn]: 'boing',
  [M.dirtHut]: 'ability',
  [M.everyoneHasAPrice]: 'coin',
  [M.gottaGoFast]: 'whoosh',
  // D · Fog of War
  [M.darkAndScared]: 'fog',
  [M.ghosts]: 'reveal',
  [M.smokeCloud]: 'fog',
  [M.knownUnknowns]: 'fog',
  [M.sus]: 'reveal',
  [M.catMode]: 'reveal',
  [M.recalculating]: 'boing',
  [M.bigBeak]: 'reveal',
  [M.invisibilityCloak]: 'reveal',
  [M.nightShift]: 'fog',
  [M.footprints]: 'reveal',
  [M.flashlight]: 'reveal',
  [M.pokerFace]: 'chime',
  [M.shellGame]: 'reveal',
  [M.camouflage]: 'reveal',
  [M.jumpScare]: 'fog', // its events include "Lights on", which is no scare
  [M.crystalBall]: 'reveal',
  [M.tells]: 'reveal',
  [M.spoilerAlert]: 'chime',
  [M.masquerade]: 'reveal',
  // E · Asymmetric Armies
  [M.hatofulGambit]: 'coo',
  [M.smallCouncil]: 'chime',
  [M.threeKings]: 'chime',
  [M.chancellor]: 'chime',
  [M.twinTelepathy]: 'whoosh',
  [M.berserker]: 'berserker',
  [M.rejectQueen]: 'berserker',
  [M.moneyball]: 'coin',
  [M.slayQueen]: 'chime',
  [M.holyKnight]: 'chime',
  [M.lawrenceOfArabia]: 'chime',
  [M.hopscotch]: 'chime',
  [M.overseasHire]: 'cannon',
  [M.crabRave]: 'chime',
  [M.stonks]: 'coin',
  [M.hatchery]: 'coo',
  [M.theBodyguard]: 'whoosh',
  [M.zergRush]: 'chime',
  [M.knightRider]: 'whoosh',
  [M.elephantInTheRoom]: 'chime',
  [M.respawn]: 'chime',
};

/** Big moments always sound, even right after another of the same card. Highest first. */
const ALWAYS: SfxName[] = ['gong', 'traitor', 'cannon', 'lava', 'berserker', 'storm', 'rumble'];

/** A card's ordinary sound waits this many moves (3 rounds) before it plays again. */
export const REPEAT_GAP = 6;

/** Events that arrived together never play more than this many sounds. */
export const MAX_SOUNDS = 2;

/** Card events that stay silent although the card has a sound, by event title: a skipped Rubber Banding lag is not a snap. */
const SILENT_TITLES: Readonly<Record<string, readonly string[]>> = {
  [M.rubberBanding]: ['LAG SKIPPED'],
};

/** The sound for a card's event, or null for a silent one. Unknown ids (engine notices) chime. */
export function getEventSound(modifierId: string, title?: string): SfxName | null {
  if (title && SILENT_TITLES[modifierId]?.includes(title)) return null;
  return modifierId in EVENT_SOUNDS ? EVENT_SOUNDS[modifierId] : 'chime';
}

/**
 * The sounds for events that just arrived. `lastPly` remembers, per card,
 * the move its sound last played on; it is updated here. One sound per
 * kind, big moments first, at most MAX_SOUNDS in all.
 */
export function pickEventSounds(
  events: readonly { modifierId: string; ply: number; title?: string }[],
  lastPly: Map<string, number>,
  options: { check?: boolean; ability?: string; selected?: Set<string> } = {},
): SfxName[] {
  // Preserve provenance through both limits. A displaced hit did not play,
  // and a quiet sibling sharing its sample should not sing by accident.
  const candidates = new Map<SfxName, (typeof events)[number]>();
  for (const event of events) {
    const sound = getEventSound(event.modifierId, event.title);
    if (!sound) continue;
    const last = lastPly.get(event.modifierId);
    const tooSoon = last !== undefined && event.ply >= last && event.ply - last < REPEAT_GAP;
    const deliberate = event.modifierId === options.ability;
    if (tooSoon && !deliberate && !ALWAYS.includes(sound)) continue;
    if (deliberate || !candidates.has(sound)) candidates.set(sound, event);
  }
  const rank = (s: SfxName) => (ALWAYS.includes(s) ? ALWAYS.indexOf(s) : ALWAYS.length);
  const sounds = [...candidates.keys()].sort((a, b) => rank(a) - rank(b)).slice(0, MAX_SOUNDS);
  if (options.check && !sounds.includes('check')) sounds.splice(MAX_SOUNDS - 1, sounds.length, 'check');
  for (const sound of sounds) {
    const event = candidates.get(sound);
    if (!event) continue;
    lastPly.set(event.modifierId, event.ply);
    options.selected?.add(event.modifierId);
  }
  return sounds;
}

/** What a board remembers between updates, to decide which sounds are new. */
export interface SoundTracker {
  gameId: string | null;
  plies: number;
  heard: Set<string> | null;
  lastPly: Map<string, number>;
}

export function createSoundTracker(): SoundTracker {
  return { gameId: null, plies: 0, heard: null, lastPly: new Map() };
}

export interface SoundUpdate {
  gameId: string;
  plies: number;
  events: readonly { id: string; modifierId: string; ply: number; title?: string }[];
  /** Either side is in check now. */
  inCheck: boolean;
  active: boolean;
  /** A replay or preview: track events, play nothing. */
  silent?: boolean;
  /** Events this player may not see right now (50 First Moves blackout): no sound. */
  hidden?: (event: { modifierId: string }) => boolean;
}

/**
 * The sounds a board update should play, updating the tracker. The first
 * update of a game only records what is already there, so a resumed game
 * does not replay old events. Going back in moves (a puzzle retry, an
 * undo) lets every card sound again.
 */
export function soundsForUpdate(
  tracker: SoundTracker,
  update: SoundUpdate,
  options: { ability?: string; selected?: Set<string> } = {},
): SfxName[] {
  if (!tracker.heard || tracker.gameId !== update.gameId) {
    tracker.gameId = update.gameId;
    tracker.plies = update.plies;
    tracker.heard = new Set(update.events.map(event => event.id));
    tracker.lastPly.clear();
    return [];
  }
  if (update.plies < tracker.plies) tracker.lastPly.clear();
  const moved = update.plies > tracker.plies;
  tracker.plies = update.plies;
  const heard = tracker.heard;
  const fresh = update.events.filter(event => !heard.has(event.id));
  fresh.forEach(event => heard.add(event.id));
  if (update.silent) return [];
  const audible = update.hidden ? fresh.filter(event => !update.hidden!(event)) : fresh;
  return pickEventSounds(audible, tracker.lastPly, {
    ...options,
    check: moved && update.active && update.inCheck,
  });
}

/** Two short, different transients for the opening and closing shutter. */
export function playShutter() {
  const { sfxEnabled, sfxVolume } = getSoundOptions();
  if (!sfxEnabled || !sfxVolume || effectsHidden()) return;
  const ac = audio();
  if (!ac) return;
  const out = effectOutput(ac);
  hiss(ac, out, { attack: 0.001, release: 0.07, peak: 0.26 * sfxVolume }, { freq: 4900, to: 1300 });
  tone(ac, out, 440, { attack: 0.001, release: 0.06, peak: 0.11 * sfxVolume }, { to: 140, type: 'triangle' });
  hiss(ac, out, { at: 0.078, attack: 0.002, release: 0.06, peak: 0.2 * sfxVolume }, { freq: 1900, to: 720 });
  tone(ac, out, 265, { at: 0.076, attack: 0.002, release: 0.055, peak: 0.095 * sfxVolume }, { to: 92 });
}

// The two birds speak in different registers, in time with the beak rig.
export function coo(raven:boolean){
 const {sfxEnabled,sfxVolume}=getSoundOptions()
 if(!sfxEnabled||!sfxVolume||effectsHidden())return
 const ac=audio()
 if(!ac)return
 const base=raven?224:374
 for(const [i,k] of [1,1.21,.9,1.04].entries()){
 const at=i*.205
 tone(ac,effectOutput(ac),base*k,{at,attack:.033,release:.16,peak:.115*sfxVolume},{to:base*k*.8,vibrato:18})
 tone(ac,effectOutput(ac),base*k*2,{at,attack:.02,release:.13,peak:.045*sfxVolume},{to:base*k*1.6})
 }
}

// A ratchet hitting brass, then the two pitches of the station signal.
export function playRail(cue: 'punch' | 'point' | 'relay' | 'train', index = 0) {
  const { sfxEnabled, sfxVolume } = getSoundOptions();
  if (!sfxEnabled || !sfxVolume || effectsHidden()) return;
  const ac = audio();
  if (!ac) return;
  const out = effectOutput(ac);
  const f = [294, 330, 392, 440, 523, 587, 659, 784, 880][index] || 294;
  tone(ac, out, f * 0.68, { attack: 0.002, release: 0.071, peak: 0.12 * sfxVolume }, { to: 74, type: 'triangle' });
  hiss(ac, out, { attack: 0.002, release: 0.047, peak: 0.14 * sfxVolume }, { freq: 1650, to: 710 });
  if (cue === 'point') return;
  if (cue === 'punch') {
    hiss(ac, out, { at: 0.135, attack: 0.002, release: 0.08, peak: 0.22 * sfxVolume }, { freq: 1050, to: 5400 });
  }
  for (const [i, ratio] of [1, 2.009, 3.18].entries()) {
    tone(ac, out, f * ratio, { at: 0.059, release: 0.8 / (1 + i), peak: 0.1 * sfxVolume / (1 + i * 2) });
  }
  if (cue !== 'train') return;
  hiss(ac, out, { at: 0.185, attack: 0.18, release: 0.67, peak: 0.11 * sfxVolume }, { freq: 1650, to: 330 });
  for (const pitch of [294, 349, 440]) {
    tone(ac, out, pitch, { at: 0.17, attack: 0.14, hold: 0.24, release: 0.82, peak: 0.046 * sfxVolume },
      { type: 'triangle', to: pitch * 0.93, vibrato: 6 });
  }
}
