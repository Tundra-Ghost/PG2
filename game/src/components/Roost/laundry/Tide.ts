import { effectOutput, effectsHidden } from '../../../effectsBus';
import { audio } from '../../../sfx';
import { getSoundOptions } from '../../../sound';
import { strike, type Stitch } from './TideCues';
import { Ensemble } from './TideInstruments';
import { beat, pulse, type Movement } from './TideScore';

export type { Stitch, Movement };
export type Scene = Movement | 'silent';
const fader = (value: number) => (Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0);

// A touch grants activation on pointerup, a mouse on pointerdown.
const gestures = ['pointerdown', 'pointerup', 'keydown'] as const;
const sounds = new Map<Ensemble, { cue: Stitch; start: number }>();
const waitingForInput = () =>
  typeof navigator !== 'undefined' && navigator.userActivation?.hasBeenActive === false;

function hush() {
  for (const sound of sounds.keys()) sound.close(0);
}

/** Short effects also work on their own in the shop. They share the
 * game's single cuttable SFX output, never the score's fader. */
export function stitch(cue: Stitch, step = 0) {
  const { sfxEnabled, sfxVolume } = getSoundOptions();
  const level = sfxEnabled ? fader(sfxVolume) : 0;
  if (!level || effectsHidden() || waitingForInput()) return;
  const ctx = audio();
  if (!ctx || ctx.state !== 'running') return;
  let voice: Ensemble | undefined;
  try {
    // Capturing a formation can produce many identical events in one
    // frame. Start a single impact, with headroom left for different cues.
    const start = ctx.currentTime;
    for (const [sound, hit] of sounds) {
      if (sound.ctx !== ctx) sound.close(0);
      else if (cue === hit.cue && start - hit.start < 0.03) return;
    }
    if (sounds.size >= 5) {
      const [first, oldest] = sounds.entries().next().value!;
      const burst = start - oldest.start < 0.03;
      if (burst && cue !== 'gate' && cue !== 'home' && cue !== 'sink') return;
      sounds.delete(first);
      first.close(burst ? 0 : 0.006);
    }
    const mix = 0.9 / (1 + sounds.size * 0.56);
    const part = new Ensemble(ctx, effectOutput(ctx), level * mix, () => sounds.delete(part));
    voice = part;
    sounds.set(part, { cue, start });
    strike(part, cue, step, ctx.currentTime + 0.006);
  } catch {
    voice?.close(0);
  }
}

export function tide() {
  let scene: Scene = 'silent';
  let index = 0;
  let next = 0;
  let band: Ensemble | undefined;
  let tail: Ensemble | undefined;
  let ctx: AudioContext | null = null;
  let timer: ReturnType<typeof setInterval> | undefined;
  let disposed = false;
  let away = false;
  let disabled = false;

  function release(fade = 0) {
    tail?.close(0);
    tail = fade > 0 ? band : undefined;
    band?.close(fade);
    band = undefined;
    next = 0;
  }
  function stop() {
    if (timer !== undefined) clearInterval(timer);
    timer = undefined;
    release();
  }

  function schedule(gesture = false) {
    if (disposed || away || scene === 'silent' || effectsHidden() || disabled || waitingForInput()) return;
    const { bgmEnabled, bgmVolume } = getSoundOptions();
    const level = bgmEnabled ? fader(bgmVolume) : 0;
    if (!level) {
      release(0.008);
      return;
    }
    try {
      // A locked phone gets a single attempt on scene entry, then one
      // per real gesture. Never queue a backlog on a frozen audio clock.
      if (!ctx || ctx.state === 'closed' || (gesture && ctx.state === 'suspended')) {
        release();
        ctx = audio();
        if (!ctx) {
          stop();
          disabled = true;
          return;
        }
      }
      if (ctx.state !== 'running') {
        release();
        return;
      }
      const now = ctx.currentTime;
      if (!band) band = new Ensemble(ctx, ctx.destination, level);
      else band.volume(level);
      if (next < now - 0.048) next = now + 0.023;
      while (next <= now + 0.205) {
        beat(band, scene, index, Math.max(now + 0.003, next));
        next += pulse(scene, index++);
      }
    } catch {
      disabled = true;
      stop();
    }
  }
  function wake() {
    if (disposed || scene === 'silent' || away || effectsHidden() || waitingForInput()) return;
    disabled = false;
    schedule(true);
    if (!disabled && timer === undefined) timer = setInterval(schedule, 55);
  }
  function hide() {
    stop();
    hush();
  }
  function visibility() {
    if (effectsHidden()) hide();
    else wake();
  }
  function leave() {
    away = true;
    hide();
  }
  function enter() {
    away = false;
    wake();
  }
  if (typeof window !== 'undefined') {
    document.addEventListener('visibilitychange', visibility);
    window.addEventListener('pagehide', leave);
    window.addEventListener('pageshow', enter);
    for (const event of gestures) window.addEventListener(event, wake, true);
  }
  return {
    conduct(nextScene: Scene) {
      if (disposed || nextScene === scene) return;
      scene = nextScene;
      index = 0;
      if (scene === 'silent') {
        stop();
        return;
      }
      release(0.124);
      disabled = false;
      if (typeof window !== 'undefined') wake();
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      hide();
      if (typeof window !== 'undefined') {
        document.removeEventListener('visibilitychange', visibility);
        window.removeEventListener('pagehide', leave);
        window.removeEventListener('pageshow', enter);
        for (const event of gestures) window.removeEventListener(event, wake, true);
      }
    },
  };
}
