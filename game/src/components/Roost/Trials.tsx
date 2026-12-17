import { useState } from 'react';
import { act, applyDraft, enemyTurn, moves, startBattle, tickTimeout, useCard, usePower } from './battle';
import { lossSummary, square } from './scouting';
import { glyph } from './Library';
import { playCapture, playMove } from '../../sound';
import type { Battle, Fighter } from './types';
import s from './Trials.module.css';

// Small, isolated snapshots use the actual battle resolver. No archive,
// consumable or run metadata is passed into the practice table.
export const drills = [
  [
    'Rescue',
    'Capture the marked pawn on c4 with the rook. Ignore the knight.',
    'Only the target matters here. Removing it wins immediately.',
  ],
  [
    'Hazard',
    'A broom will sweep c1. Move the rook or try passing.',
    'The broom resolves before the rival moves. Double replies are shown above the board.',
  ],
  [
    'Shield',
    'Play Aegis, then pass to protect the rook on red.',
    'A shield takes one hit. Aegis is spent for the fight.',
  ],
  [
    'Power',
    'Use Pip’s Wingbeat, then move. Watch whose turn it is.',
    'Wingbeat keeps the move with you. Extra actions are capped to stop infinite chains.',
  ],
  [
    'Chaos',
    'Capture on c4. Watch the golden band on your neighbour at d4.',
    'At 50% chaos a fallen pawn hits its neighbours. Keep the flock spread out.',
  ],
  [
    'Build',
    'Pair Bodyguard and Air raid shelter. Inspect the leader before and after.',
    'Citadel grants a shield as well as the health and shelter from your cards.',
  ],
  [
    'Supplies',
    'Move the rook onto the bread at c3.',
    'A loaf is worth two crumbs here. In Bread Heist, collect three and return home.',
  ],
  [
    'Mutation',
    'Move the sniper rook onto the marked pawn.',
    'A Sniper shoots without moving when ready. A trained piece can specialise at 6 XP and mutate at 14 XP.',
  ],
] as const;

export function practice(id: number): Battle {
  const u = (id: string, kind: Fighter['kind'], at: number, enemy = false): Fighter => ({
    id,
    kind,
    at,
    enemy,
    hp: kind === 'king' ? 3 : 1,
    maxHp: kind === 'king' ? 3 : 1,
    xp: 0,
  });
  const units = [
    u('captain', 'king', 20),
    u('rook', 'rook', 22),
    u('target', 'pawn', 7, true),
    u('guard', 'knight', 4, true),
  ];
  if (id === 4) units.push(u('friend', 'bishop', 8));
  if (id === 7) Object.assign(units[1], { evo: 'sniper', mutation: 'reload', xp: 14 });
  const base = startBattle({
    goal: 'hunt',
    seed: 123,
    level: 1,
    district: 0,
    difficulty: 0,
    elite: false,
    hero: 0,
    units: units.slice(0, 2),
    relics: [],
  });
  const sweep = id === 1 || id === 2;
  return {
    ...base,
    w: 5,
    h: 5,
    units,
    leader: 'captain',
    mark: 'target',
    danger: sweep ? [22] : [],
    terrain: {},
    holes: [],
    bread: id === 6 ? [12] : [],
    targets: [7],
    warning: sweep ? 'Broom sweep · 1 damage on red' : '',
    hazard: sweep ? 'sweep' : undefined,
    meter: id === 4 ? 50 : 0,
    charged: id === 4,
    log: [],
    fx: [],
  };
}
export function Trials() {
  const [id, select] = useState(0);
  const [b, set] = useState(() => practice(0));
  const [selected, pick] = useState(22);
  const [done, finish] = useState(false);
  const options = moves(b, selected);
  const leader = b.units.find((p) => p.id === b.leader);
  function reset(i: number) {
    select(i);
    set(practice(i));
    pick(22);
    finish(false);
  }
  function resolve(next: Battle) {
    if (next === b) return;
    const after = next.phase === 'enemy' ? enemyTurn(next) : next;
    if (after.deaths?.length) playCapture();
    else playMove();
    set(after);
    finish(true);
  }
  return (
    <div className={s.trials}>
      <small>Practice · No lives or supplies spent</small>
      <div>
        {drills.map(([title], i) => (
          <button key={title} aria-pressed={id === i} onClick={() => reset(i)}>
            {title}
          </button>
        ))}
      </div>
      <p>{drills[id][1]}</p>
      <section className={s.grid} aria-label="Practice board">
        {Array.from({ length: 25 }, (_, i) => {
          const piece = b.units.find((p) => p.at === i);
          const allowed = options.includes(i);
          return (
            <button
              key={i}
              data-ally={piece ? !piece.enemy : undefined}
              data-danger={b.danger.includes(i)}
              data-active={!done && i === selected}
              data-move={!done && allowed}
              data-mark={b.targets.includes(i)}
              aria-label={[
                square(b, i),
                piece ? (piece.enemy ? 'Rival ' : 'Your ') + piece.kind : '',
                allowed ? 'available' : '',
              ].join(' ')}
              onClick={() => {
                if (!done && allowed) resolve(act(b, selected, i));
                else if (!done && piece && !piece.enemy) pick(i);
              }}
            >
              {piece ? glyph[piece.kind] : b.bread.includes(i) ? '◆' : !done && allowed ? '•' : ''}
              {i % 5 === 0 && <span className={s.rank}>{5-Math.floor(i/5)}</span>}
              {i >= 20 && <span className={s.file}>{"abcde"[i % 5]}</span>}
              {!!piece?.shield && <sup>✦</sup>}
            </button>
          );
        })}
      </section>
      <p>
        King · {leader?.hp ?? 0} HP {leader?.shield ? ' + shield' : ''}　 Chaos · {b.meter}%
      </p>
      {!done && (
        <div>
          {id === 2 && (
            <button disabled={!!b.usedCards?.length} onClick={() => set(useCard(b, 'heal'))}>
              Aegis
            </button>
          )}
          {id === 3 && (
            <button disabled={!b.power} onClick={() => set(usePower(b, 22))}>
              Wingbeat
            </button>
          )}
          {id === 5 && (
            <button onClick={() => resolve(applyDraft(b, ['escort', 'bunker', 'overtime']))}>
              Pair the cards
            </button>
          )}
          {(id === 1 || id === 2) && <button onClick={() => resolve(tickTimeout(b))}>Pass</button>}
        </div>
      )}
      {done && (
        <p role="status">
          <b>
            {lossSummary(b) ||
              (b.phase === 'won' ? 'Target captured' : b.phase === 'player' ? 'Your move' : b.progress)}
          </b>
          <br />
          {drills[id][2]}
        </p>
      )}
      <div>
        <button onClick={() => reset(id)}>Reset</button>
        <button onClick={() => reset((id + 1) % drills.length)}>Next lesson →</button>
      </div>
    </div>
  );
}
