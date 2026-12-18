import { playClockTick, playMove, playSound, soundQueue } from '../../sound';
import { roostCue, roostImpact } from './audio';
import { playSigils } from './SigilAudio';
import type { Sigil } from './sigils';
import type { Battle } from './types';

/** Only read the displayed forecast and the player's own exposed pieces.
 * The same wording can describe different ranks, including mid-turn rerolls. */
export function forecastSignal(b: Battle) {
  if (b.phase !== 'player' || !b.warning) return;
  const key = JSON.stringify([b.turn, b.warning, b.danger, b.delayed]);
  if (b.hazard === 'abandoned' || b.hazard === 'tax') return { key, cue: 'opportunity' } as const;
  const exposed = b.hazard && b.units.some((p) => !p.enemy && b.danger.includes(p.at));
  return { key, cue: exposed ? 'exposed' : 'watch' } as const;
}

/** One owner per table. Alerts describe the coming decision, independently
 * of the move or capture that ended the previous turn. */
export function combatSignals(initial: Battle) {
  const alerts = soundQueue();
  const hits = soundQueue();
  let announced = initial.seq ? forecastSignal(initial)?.key : undefined;

  return {
    forecast(b: Battle) {
      alerts.clear();
      const signal = forecastSignal(b);
      if (signal && signal.key !== announced) {
        alerts.after(245, () => {
          announced = signal.key;
          roostCue(signal.cue);
        });
      }
      return alerts.clear;
    },
    stop() {
      alerts.clear();
      hits.clear();
    },
    second(remaining: number) {
      if (remaining > 0 && remaining <= 3) playClockTick();
    },
    action(b: Battle, next: Battle, triggered: Sigil[], calm: boolean, expired: boolean) {
      alerts.clear();
      hits.clear();
      if (b.seq === next.seq) return;
      if (expired) roostCue('expired');
      if (triggered.length) playSigils(triggered, expired ? 0.42 : 1);
      const chaos = next.fx.some((e) => e.type === 'mayhem');
      const combo = next.combo > 1 && next.combo !== b.combo;
      const capture = next.fx.some((e) => e.type === 'strike' || e.type === 'boom');
      const moved = next.fx.some((e) => e.type === 'move');
      if (chaos) roostCue('chaos');
      else if (combo) roostCue('combo');
      const land = () => {
        roostImpact(next.fx, next.spec.hero, next.w, calm);
        if (chaos || combo || expired) return;
        if (capture) playSound('capture', triggered.length ? 0.57 : 0.72);
        else if (moved) playMove();
      };
      // ArenaFx starts the first impact ring 135 ms into a moving strike.
      if (capture && moved && !calm) hits.after(135, land);
      else land();
    },
  };
}
