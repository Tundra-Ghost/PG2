import { useEffect, useMemo, useState } from 'react';
import { Play, RotateCcw } from 'lucide-react';
import type { AppSettings } from '../../settings';
import { prefersCalm, motionScale } from '../../settings';
import Arena from './Arena';
import { squareName } from './ArenaProjection';
import { rehearse } from './rehearsal';
import type { Unit } from './types';
import { playSigils } from './SigilAudio';
import { traits } from './lore';
import type { Sigil } from './sigils';
import s from './Flock.module.css';

// Describe the specific position on the board, including the cost of each
// trade. Tests verify that the actual activation is in the combat log.
const lesson: Record<string, string> = {
  bomb: 'The rook took your pawn. The blast hit nearby rivals and your own pawn.',
  shrapnel: 'The blast reached the pawn two files away. Your nearby pawn was caught too.',
  fireproof: 'The blast took out the nearby rival. Your own pawn survived.',
  pickpocket: 'That capture put 3 extra crumbs in the purse.',
  tip: 'One capture, 7 extra crumbs. Double dip stacks with Pickpocket.',
  cache: 'Landing on the bread added a shield as well as the capture payout.',
  mimic: 'Your pawn can now move like the rook it captured.',
  mask: 'The pawn copied the rook and gained a shield.',
  talons: 'Your pawn leapt like a knight and copied a rook. It keeps the jumps.',
  union: 'Both neighbouring pawns advanced into empty squares with their leader.',
  banner: 'Both neighbours gained a shield when they followed the march.',
  march: 'The leader stepped sideways. Its neighbour still marched forward.',
  phantom: 'The knight took its target, then returned to its starting square.',
  veil: 'Your knight returned with a shield after the capture.',
  wake: 'The knight returned and left bread where the rival fell.',
  berserker: 'You have another action before the rival can reply.',
  fury: 'That first kill restored a captain charge and earned a bonus action.',
  hide: 'Your knight starts with two hit points. This kill also earned another action.',
  stampede: 'The landing struck both neighbours of the captured pawn.',
  trample: 'Two points of blast damage took out the reinforced rook on the first landing.',
  hoard: 'Three kills earned 9 bonus crumbs, including the landing strikes.',
  pegasus: 'Your knight moved in a straight line to capture like a rook.',
  flight: 'Your knight slid two squares diagonally, an extra route to attack.',
  lance: 'A straight strike pierced the shield. A knight jump would have only broken it.',
  oracle: 'A bishop can use this knight jump to switch square colors.',
  vision: 'A straight two-square capture extends the bishop’s usual reach.',
  portent: 'The first knight jump earned an immediate extra action.',
  healer: 'The capture gave the nearby knight a shield.',
  salve: 'The bishop gained a shield alongside the knight it protected.',
  hymn: 'The shield reached both knights, including the one two squares away.',
  ghost: 'The bishop passed through a friendly pawn to make the capture.',
  wraith: 'The bishop passed through the wall. The wall stayed in place.',
  reap: 'The first kill summoned a new pawn to fight beside the bishop.',
  zealot: 'A single capture also struck both rivals beside the target.',
  martyr: 'The rook took your bishop. Its parting blast spared your pawn.',
  sunfire: 'The bishop pierced a shield on the direct hit and struck nearby rivals.',
  freight: 'The rook pushed its rival one square farther down the file.',
  brake: 'The rook gained a shield after the push.',
  ram: 'The wall stopped the push. The collision dealt two damage.',
  fortress: 'The rook ended its move beside the knight and gave it a shield.',
  bastion: 'The rook protected both allies, including the one two files away.',
  rampart: 'The rook starts with an extra hit point and shields its neighbour after moving.',
  sniper: 'The rook fired without moving. It must reload before another shot.',
  reload: 'The rook stayed in place. Its cooldown starts at two instead of three.',
  scope: 'The shot pierced a shield without moving the rook.',
  wrecking: 'The rook broke the wall it landed on and the one beside it.',
  salvage: 'Both walls fell. The rook earned 5 crumbs for each.',
  breach: 'The rook stepped diagonally into a wall and broke both obstacles.',
};

const fieldNotes: Record<string, string> = {
  hide: 'Thick hide raised your knight from 3 to 4 HP. The capture earned another action.',
  trample: 'Trample raised the first blast from 2 to 3, enough to finish the wounded rook.',
  mimic: 'The pawn took the rook’s last 3 HP and copied its movement. It still has 1 HP.',
  shrapnel: 'Black powder reached the wounded rook two ranks away. Your adjacent pawn was caught too.',
};

export function Drill({ unit, settings, campaign }: { unit: Unit; settings: AppSettings; campaign: boolean }) {
  const { kind, evo, mutation } = unit;
  const key = (mutation ?? evo)!;
  const trial = useMemo(
    () => rehearse({ kind, evo, mutation, xp: 0, id: 'example' }, campaign),
    [kind, evo, mutation, unit.id, campaign],
  );
  const [played, setPlayed] = useState<{ trial: typeof trial; step: number }>();
  const step = played?.trial === trial ? played.step : 0;
  const finished = step === trial.frames.length;
  const board = step ? trial.frames[step - 1] : trial.board;
  const [from, to] = [trial.from, trial.to].map((at) => squareName(at, 6, 6));
  function advance(next: number) {
    setPlayed({ trial, step: next });
    if (next) {
      const cues = trial.frames[next - 1].fx.flatMap((f) => (f.cue ? [f.cue as Sigil] : []));
      if (next === trial.frames.length && !cues.includes(key as Sigil)) cues.push(key as Sigil);
      playSigils(cues);
    }
  }
  useEffect(() => {
    if (!step || finished) return;
    const timer = window.setTimeout(
      () => advance(step + 1),
      prefersCalm() ? 650 : Math.max(750, 900 * motionScale(settings.animationSpeed)),
    );
    return () => window.clearTimeout(timer);
  }, [trial, step, finished, settings.animationSpeed]);
  return (
    <section className={s.drill} aria-label="Practice move">
      <div className={s.kicker}>Practice · {traits[key][0]}</div>
      <div className={s.board}>
        <Arena
          battle={board}
          selected={!step ? trial.from : null}
          legal={!step ? [trial.to] : []}
          onPick={(at) => {
            if (!step && at === trial.to) advance(1);
          }}
          tilt={35}
          settings={settings}
        />
      </div>
      <button
        type="button"
        className={s.play}
        disabled={!!step && !finished}
        onClick={() => advance(step ? 0 : 1)}
      >
        {step ? <RotateCcw size={16} aria-hidden /> : <Play size={16} aria-hidden />}
        {finished ? 'Reset example' : step ? 'Rival reply…' : 'Play ' + from + ' → ' + to}
      </button>
      <p role="status">
        {finished
          ? (campaign && fieldNotes[key]) || lesson[key]
          : step
            ? 'Watch the rook’s reply.'
            : trial.frames.length > 1
              ? 'Move into the rook’s path to see what happens on capture.'
              : 'Try this move on a separate board. Your run stays untouched.'}
      </p>
    </section>
  );
}
