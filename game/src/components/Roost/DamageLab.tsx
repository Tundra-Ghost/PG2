import { useState } from 'react';
import { ArrowRight, Bomb, Flame, RotateCcw, Swords } from 'lucide-react';
import { playCapture, playMove } from '../../sound';
import { playSigils } from './SigilAudio';
import { blastHit, material, materialHit } from './material';
import { PiecePortrait } from './PiecePortrait';
import type { Kind } from './types';
import s from './DamageLab.module.css';

const pieces = Object.keys(material) as Kind[];

export function DamageLab({ initial = 'knight', target = 'queen' }: { initial?: Kind; target?: Kind }) {
  const [from, attack] = useState(initial);
  const [to, defend] = useState(target);
  const [damage, record] = useState(0);
  const [pulse, animate] = useState(false);
  const blast = to === 'king' ? 1 : blastHit(true, false);
  const chain = to === 'king' ? 1 : blastHit(true, true);
  const power = materialHit(from, to);
  const hp = material[to];
  const remaining = Math.max(0, hp - damage);
  const done = remaining === 0;
  function sting(source: 'strike' | 'powder' | 'chain', amount: number) {
    if (source !== 'strike') playSigils([source]);
    else if (amount >= remaining) playCapture();
    else playMove();
    animate(source !== 'strike');
    record(damage + amount);
  }
  const fighter = (kind: Kind, change: (k: Kind) => void, role: string) => (
    <label>
      <PiecePortrait unit={{ kind }} size={54} />
      {role}
      <select
        value={kind}
        aria-label={role}
        onChange={(e) => {
          change(e.currentTarget.value as Kind);
          record(0);
        }}
      >
        {pieces.map((k) => (
          <option value={k} key={k}>
            {k} · {material[k]} HP
          </option>
        ))}
      </select>
    </label>
  );
  return (
    <details className={s.lab}>
      <summary>Try a strike · damage practice</summary>
      <p>No shields or bonuses. Practice costs no turns.</p>
      <div className={s.match}>
        {fighter(from, attack, 'Attacker')}
        <ArrowRight aria-hidden size={18} />
        {fighter(to, defend, 'Target')}
      </div>
      <div key={damage} className={s.meter} data-hit={damage > 0} aria-hidden>
        {Array.from({ length: hp }, (_, i) => (
          <i key={i} data-state={i >= remaining ? 'lost' : i >= remaining - power ? 'next' : 'kept'} />
        ))}
      </div>
      <p role="status">
        <b>
          {remaining} / {hp} HP ·{' '}
        </b>
        {done
          ? pulse
            ? 'Blast finished the target.'
            : 'Captured. The attacker takes the square.'
          : damage
            ? 'Wounded. Try a follow-up.'
            : power >= hp
              ? 'One hit takes the square.'
              : 'A hit leaves ' + (hp - power) + ' HP.'}
      </p>
      {done ? (
        <button type="button" onClick={() => record(0)}>
          <RotateCcw size={18} />
          Reset practice
        </button>
      ) : (
        <div className={s.actions}>
          <button type="button" onClick={() => sting('strike', power)}>
            <Swords size={18} />
            Strike for {power}
          </button>
          <button type="button" onClick={() => sting('powder', blast)}>
            <Bomb size={16} />
            Blast · {blast}
          </button>
          <button type="button" onClick={() => sting('chain', chain)}>
            <Flame size={16} />
            Chain · {chain}
          </button>
        </div>
      )}
      <p>Blasts deal 2. Set off a second pawn to deal 3 to rivals. Your flock still takes 2.</p>
      <p>
        Strikes average both values, rounded up to at least 3. Kings attack as 3. Kings and marked targets
        take 1 before bonuses.
      </p>
      <p>
        Extra HP and copied moves don’t change value. A pawn reaching the far rank becomes a queen and gains 8
        HP.
      </p>
    </details>
  );
}
