import { DamageLab } from './DamageLab';
import { useState } from 'react';
import { defeatReason, label, lossSummary, square, threats } from './scouting';
import { relics, traits } from './lore';
import type { Battle } from './types';
import s from './Recap.module.css';

export function Recap({ b, inline = false }: { b: Battle; inline?: boolean }) {
  const deaths = b.deaths ?? [];
  const ally = deaths.filter((x) => !x.enemy);
  if (inline && !ally.length && b.phase !== 'lost') return null;
  return (
    <div className={s.recap}>
      {b.phase === 'lost' && <strong>{defeatReason(b)}</strong>}
      {deaths.length > 0 && (
        <details open={!inline}>
          <summary>
            {inline ? lossSummary(b) || 'Battle recap' : 'Battle recap · ' + ally.length + ' lost'}
          </summary>
          {[...deaths].reverse().map((d, i) => (
            <div key={i} data-ally={!d.enemy}>
              <b>
                Turn {d.turn} · {d.enemy ? 'Rival' : 'Your'} {d.target} on {square(b, d.at)}
              </b>
              <span>
                {d.source} · {d.reason}
              </span>
            </div>
          ))}
        </details>
      )}
    </div>
  );
}
export function FieldGuide({ b }: { b: Battle }) {
  const [choice, choose] = useState<number>();
  return (
    <div className={s.guide}>
      <Recap b={b} />
      {b.spec.material && (
        <>
          <h3>Hearts & captures</h3>
          <p>
            Pawn 1 · Knight 3 · Bishop 3 · Rook 5 · Queen 9 HP. Kings start at 3. A shield absorbs one hit.
          </p>
          <p>
            Wound a rival and you stay put. Take its last heart to take its square. Use Preview to check
            damage before you move.
          </p>
          <DamageLab />
        </>
      )}
      <h3>Before you move</h3>
      <p>
        Tap your piece to see its moves. <b>!</b> means risk. <b>×</b> means a friendly piece falls before the
        rival moves. A <b>skull</b> means defeat. Tap Preview and a square to see why. Tap the same square
        again to play.
      </p>
      <p>
        Tap a visible rival to see where it can move or capture. Rivals get one move unless a double reply is
        announced.
      </p>
      {b.units
        .filter((u) => !u.enemy)
        .map((u) => {
          const rivals = threats(b, u.at);
          const hazard = b.danger.includes(u.at) ? b.warning : '';
          return rivals.length || hazard ? (
            <p key={u.id}>
              <b>{label(b, u)}</b> ·{' '}
              {[hazard, ...rivals.map((r) => 'In reach of ' + label(b, r))].filter(Boolean).join(' · ')}
            </p>
          ) : null;
        })}
      <p>
        Red tiles resolve after your last action, before the rival moves.{' '}
        {b.spec.material
          ? 'The Underground train starts on turn 3, then runs every fifth turn unless Mayhem changes the forecast. Even a surprise express leaves four train-free turns.'
          : 'A shield absorbs a hit. Most pieces have just 1 HP. Attacking a tougher piece can leave you on your original square.'}
      </p>
      <p>
        Hazards can move pieces and open new attacks. The marks show visible risks, so watch for hidden
        rivals, new arrivals and explosions too.
      </p>
      <details>
        <summary>Try a turn · dodge a strike</summary>
        <p>
          A train will hit the red track.{b.spec.material ? ' Your knight has 3 HP.' : ''} Move the knight to
          a highlighted square or pass to see what happens.
        </p>
        <div className={s.demo}>
          {Array.from({ length: 15 }, (_, i) => (
            <span data-red={i >= 5 && i <= (b.spec.material ? 8 : 9)} key={i}>
              {i === 7 && (choice === undefined || (b.spec.material && choice === -1)) ? (
                '♞'
              ) : [0, 4, 10, 14].includes(i) ? (
                <button onClick={() => choose(i)} aria-label={'Jump to ' + squareNameForDemo(i)}>
                  {choice === i ? '♞' : '●'}
                </button>
              ) : null}
            </span>
          ))}
        </div>
        <button onClick={() => choose(choice === undefined ? -1 : undefined)}>
          {choice === undefined ? 'Pass in demo' : 'Reset demo'}
        </button>
        <p role="status">
          {choice === undefined
            ? 'This practice turn won’t affect your run.'
            : choice === -1
              ? b.spec.material
                ? 'The train dealt 1 damage. The knight survives with 2 HP. A pawn would lose its only heart.'
                : 'The knight stayed on red. The train dealt 1 damage and took its last HP.'
              : 'Your knight jumped clear. The train missed.'}
        </p>
      </details>
      <details>
        <summary>Why pawns explode</summary>
        <p>
          At 50% chaos, a fallen pawn on either side deals a hit to every neighbour, even diagonally. A knight
          can take it from outside the blast. Kamikaze pawns can explode even below 50%.
          {b.spec.material &&
            ' Blasts deal 2. A pawn detonated by a blast deals 3 to ordinary rivals and 2 to your flock. Kings, bosses and marked targets take 1 before bonuses.'}
        </p>
      </details>
      <details>
        <summary>Terrain and reserves</summary>
        <p>
          Holes and walls block movement. A portal leads to its free partner. Seal a grate or grave by landing
          on it to stop a return there. Bread pays two crumbs.
        </p>
        <p>
          After a win, fallen regulars can rest on the bench for a fight when you have reserves. Your king
          stays in the lineup. Temporary recruits disappear.
        </p>
      </details>
      {b.spec.relics.map((id) => (
        <p key={id}>
          <b>{relics[id][0]}</b> · {relics[id][1]}
        </p>
      ))}
      {b.spec.units.map(
        (u) =>
          u.evo && (
            <p key={u.id}>
              <b>{traits[u.evo][0]}</b> · {traits[u.evo][1]}
            </p>
          ),
      )}
    </div>
  );
}
function squareNameForDemo(i: number) {
  return 'abcde'[i % 5] + (3 - Math.floor(i / 5));
}
