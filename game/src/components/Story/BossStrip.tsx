import { useState } from 'react';
import { BLOC_DEFS, BLOCS, FOOTNOTES, PRETEND_RULES, getFlockView, getArchivistView, getDiplomatView, getGroundskeeperView, getProdigyView, type BossChoice, type GameState } from '@pigeon-chess/game-core';
import type { BoardArrow } from '../Board/Board';
import styles from './BossStrip.module.css';
import { useWrenMotion } from './wrenMotion';

/**
 * The boss strip under or beside the board: the phase and what the boss has
 * announced, with its marked squares. Text, never colour alone. Lines wrap in
 * full; they are never cut short (#337).
 */
export default function BossStrip({ state, onBossChoice, lastLife }: { state: GameState; onBossChoice?: (choice: BossChoice) => void; lastLife?: boolean }) {
  if (getArchivistView(state)) return <ArchivistStrip state={state} />;
  if (getDiplomatView(state)) return <DiplomatStrip key={getDiplomatView(state)!.treaty?.laidRound ?? 'none'} state={state} onBossChoice={onBossChoice} lastLife={lastLife} />;
  if (getGroundskeeperView(state)) return <GroundskeeperStrip state={state} />;
  if (getFlockView(state)) return <FlockStrip state={state} />;
  if (!getProdigyView(state)) return null;
  return <ProdigyStrip state={state} />;
}

/**
 * Wren's fight (tower-1.md section 9): the phase, Margaret and the Pretend Rule
 * card. The card drops in when a rule is announced and stamps down when it
 * starts; a small bell rings when the phase changes and stays for that phase. 150 to 500 ms, transform
 * and opacity only, never on a reload, and off with Reduce Motion.
 */
function ProdigyStrip({ state }: { state: GameState }) {
  const view = getProdigyView(state)!;
  const motion = useWrenMotion(state);
  const shown = view.active ?? view.plan;
  const def = shown ? PRETEND_RULES[shown.rule] : null;
  let when = '';
  if (view.active) when = 'Now';
  else if (view.plan) when = view.plan.roundsLeft > 1 ? `In ${view.plan.roundsLeft} rounds` : 'Next round';
  return (
    <section className={styles.strip} aria-label="Boss fight">
      <p className={`${styles.phase} ${motion.bell ? styles.phaseNew : ''}`}>
        {motion.bell && <BellGlyph key={motion.bell} />}
        Phase {view.phase} · {view.phaseName} · Round {view.round}
        {/* Squares stay lowercase in the capitals line, and stay on the name's line (Story audit). */}
        {view.margaretSquare ? <> · Margaret{'\u00a0'}<span className={styles.square}>{view.margaretSquare}</span></> : ' · Margaret on the beams'}
      </p>
      <p className={styles.rule} aria-live="polite">
        {/* The card inside the live region is keyed by the rule, so a new rule drops in fresh while the region stays put for screen readers. */}
        <span
          key={shown ? `${shown.rule}-${shown.startRound}` : 'none'}
          className={`${styles.ruleCard} ${motion.rule?.kind === 'announce' ? styles.ruleAnnounce : motion.rule?.kind === 'start' ? styles.ruleStart : ''}`}
        >
          {def ? (
            <>
              <strong>{when}: {def.name}</strong> {def.effect}
              {shown!.squares.length > 0 && <strong className={styles.marked}> Marked: {shown!.squares.join(', ')}.</strong>}
            </>
          ) : (
            'No Pretend Rule yet. Wren is thinking.'
          )}
        </span>
      </p>
    </section>
  );
}

/** The belfry bell, rung once on a phase change. Decoration only: the phase text says what changed. */
function BellGlyph() {
  return (
    <svg className={styles.bell} viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
      <path d="M8 1.5c-.6 0-1 .4-1 1v.4C4.9 3.4 3.6 5.2 3.6 7.4v2.8L2.3 12h11.4l-1.3-1.8V7.4c0-2.2-1.3-4-3.4-4.5v-.4c0-.6-.4-1-1-1Z" fill="var(--ui-gold)" stroke="#5a4210" strokeWidth="1" strokeLinejoin="round" />
      <circle cx="8" cy="13.6" r="1.4" fill="#5a4210" />
    </svg>
  );
}

/** The Archivist's fight (tower-2.md section 9): Chapter, Script, Footnote, Prophecy. */
function ArchivistStrip({ state }: { state: GameState }) {
  const view = getArchivistView(state)!;
  const { script, footnote, active } = view;
  let main: React.ReactNode;
  if (active) {
    main = <><strong>Now: {FOOTNOTES[active.id].name}.</strong> {FOOTNOTES[active.id].effect}</>;
  } else if (view.writing) {
    main = <strong>The Archivist is writing his next moves…</strong>;
  } else if (script) {
    const left = script.labels.map((label, i) => (i < script.index ? `${i + 1}. ${label} (played)` : `${i + 1}. ${label}`)).join(' · ');
    main = (
      <>
        <strong>Script:</strong> {left}.{' '}
        <strong>Footnote after move {script.moves.length}: {FOOTNOTES[script.footnote.id].name}{script.underlined ? ' (Underlined)' : ''}.</strong>{' '}
        {FOOTNOTES[script.footnote.id].effect}
        {script.footnote.squares.length > 0 && script.footnote.squares.length <= 6 && <strong className={styles.marked}> Marked: {script.footnote.squares.join(', ')}.</strong>}
        {script.prophecy && script.prophecyResult === 'pending' && <> Prophecy: “You will play {script.prophecy.to}.”</>}
      </>
    );
  } else if (footnote) {
    const when = footnote.roundsLeft === null ? 'Soon' : footnote.roundsLeft <= 0 ? 'Now' : footnote.roundsLeft === 1 ? 'Next round' : `In ${footnote.roundsLeft} rounds`;
    main = (
      <>
        <strong>{when}: {FOOTNOTES[footnote.id].name}.</strong> {FOOTNOTES[footnote.id].effect}
        {footnote.squares.length > 0 && footnote.squares.length <= 6 && <strong className={styles.marked}> Marked: {footnote.squares.join(', ')}.</strong>}
      </>
    );
  } else {
    main = view.chapter === 3 ? 'No more Scripts. He improvises.' : 'No Script yet. He is reading ahead.';
  }
  return (
    <section className={styles.strip} aria-label="Boss fight">
      <p className={styles.phase}>
        Chapter {view.chapter} · {view.chapterName} · Round {view.round} · Scripts broken {view.stats.broken}
      </p>
      <p className={styles.rule} aria-live="polite">{main}</p>
    </section>
  );
}

/** The Groundskeeper's fight (tower-3.md section 9): Season, the row, the Fairy Ring, tramples. */
function GroundskeeperStrip({ state }: { state: GameState }) {
  const view = getGroundskeeperView(state)!;
  const { row, ring } = view;
  const when = (n: number) => (n <= 0 ? 'now' : n === 1 ? 'next round' : `in ${n} rounds`);
  let main: React.ReactNode;
  if (row?.stage === 'planned') main = <><strong>Planned seedlings:</strong> {row.squares.join(', ')}, planted {when(row.roundsLeft)}.</>;
  else if (row?.stage === 'seedling') main = <><strong>Seedlings on {row.squares.join(', ')}:</strong> they grow into hedges {when(row.roundsLeft)}. Land on one to trample it.</>;
  else if (row?.stage === 'hedge') main = <><strong>Hedges on {row.squares.join(', ')}:</strong> nothing lands on or crosses them. They wilt {when(row.roundsLeft)}.</>;
  else if (row?.stage === 'compost') main = <><strong>Compost on {row.squares.join(', ')}:</strong> a piece that enters must stop; a knight there misses a move. Gone {when(row.roundsLeft)}.</>;
  else if (ring?.stage === 'warning') main = <><strong>Fairy Ring {when(ring.roundsLeft)}:</strong> {ring.squares[0]} to {ring.squares[8]}. Pieces inside cannot be captured.</>;
  else if (ring) main = <><strong>Fairy Ring on {ring.squares[0]} to {ring.squares[8]}:</strong> pieces inside cannot be captured. It fades {when(ring.roundsLeft)}.</>;
  else main = 'Nothing planted yet. She is choosing a spot.';
  return (
    <section className={styles.strip} aria-label="Boss fight">
      <p className={styles.phase}>
        Season {view.season} · {view.seasonName} · Round {view.round} · Trampled {view.trampledInSeason} of {view.trampleGoal} this Season
      </p>
      <p className={styles.rule} aria-live="polite">{main}</p>
    </section>
  );
}

/**
 * The Diplomat's fight (tower-4.md section 9): the Session, the Treaty card
 * with both outcomes in full, and what is running. Tapping a column shows its
 * marked squares; the answer buttons are at least 44 px tall.
 */
function DiplomatStrip({ state, onBossChoice, lastLife }: { state: GameState; onBossChoice?: (choice: BossChoice) => void; lastLife?: boolean }) {
  const view = getDiplomatView(state)!;
  const [look, setLook] = useState<'accept' | 'refuse' | null>(null);
  // Signing the Final Offer ends the match: it takes a second tap.
  const [signing, setSigning] = useState(false);
  const { treaty, effect } = view;
  const when = (n: number) => (n <= 0 ? 'now' : n === 1 ? 'next round' : `in ${n} rounds`);
  const marks = (squares: readonly string[]) => (squares.length ? (squares.length >= 8 && new Set(squares.map(x => x[0])).size === 1 ? ` Marked: the ${squares[0][0]}-file.` : ` Marked: ${[...new Set(squares)].join(', ')}.`) : '');
  let running: React.ReactNode = null;
  if (effect && effect.kind !== 'return') {
    running = effect.started
      ? <><strong>{effect.name} ({effect.answer === 'accept' ? 'accepted' : 'refused'}), ends {when(effect.roundsLeft)}:</strong> {effect.text}{marks(effect.squares)}</>
      : <><strong>{effect.name} ({effect.answer === 'accept' ? 'accepted' : 'refused'}) starts next round:</strong> {effect.text}{marks(effect.squares)}</>;
  }
  const session = `Session ${view.session} · ${view.sessionName} · Round ${view.round}`;
  const refusals = view.closed ? ' · No more Treaties' : view.session < 3 ? ` · Refused ${view.refusedInSession} of ${view.refusalGoal} this Session` : '';
  return (
    <section className={styles.strip} aria-label="Boss fight">
      <p className={styles.phase}>{session}{refusals}{view.extend ? ' · Noted: next Refuse +1 round' : ''}</p>
      {treaty ? (
        <div className={styles.treaty}>
          <p className={styles.rule} aria-live="polite">
            <strong>Treaty: {treaty.name}.</strong> “{treaty.line}”{' '}
            {treaty.due ? 'Answer before you move.' : 'You answer next round.'}
          </p>
          <div className={styles.columns}>
            {(['accept', 'refuse'] as const).map(answer => (
              <div key={answer} className={`${styles.column} ${look === answer ? styles.looking : ''}`}>
                <button type="button" className={styles.columnText} aria-pressed={look === answer} onClick={() => setLook(look === answer ? null : answer)}>
                  <strong>{answer === 'accept' ? 'Accept' : 'Refuse'}:</strong> {answer === 'accept' ? treaty.accept : treaty.refuse}
                  {answer === 'accept' && treaty.id === 'finalOffer' && lastLife && <strong> This ends your run.</strong>}
                  {look === answer && <span className={styles.columnMarks}>{marks(answer === 'accept' ? treaty.acceptSquares : treaty.refuseSquares) || ' Nothing marked.'}</span>}
                </button>
                {onBossChoice && (
                  <button
                    type="button"
                    className={styles.answer}
                    disabled={!treaty.due}
                    onClick={() => {
                      if (answer === 'accept' && treaty.id === 'finalOffer' && !signing) return setSigning(true);
                      onBossChoice({ id: 'BOSS-diplomat', data: { answer } });
                    }}
                  >
                    {answer === 'accept' ? (signing && treaty.id === 'finalOffer' ? 'Tap again to sign' : 'Accept') : 'Refuse'}
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      ) : (
        <p className={styles.rule} aria-live="polite">
          {running ?? (view.closed ? (view.masks === 2 ? 'The silver mask is off. The rest is plain chess.' : 'No more Treaties.') : 'No Treaty on the table. The Diplomat is writing.')}
        </p>
      )}
      {treaty && running && <p className={styles.rule}>{running}</p>}
    </section>
  );
}

/** Arrows for the board: the Archivist's Script, numbered, and the Prophecy, dashed. */
export function bossArrows(state: GameState): BoardArrow[] {
  const view = getArchivistView(state);
  if (!view?.script) return [];
  const { script } = view;
  const out: BoardArrow[] = script.moves.map((m, i) => ({ from: m.from, to: m.to, label: String(i + 1), ...(i < script.index ? { done: true } : {}) }));
  if (script.prophecy && script.prophecyResult === 'pending') out.push({ from: script.prophecy.from, to: script.prophecy.to, dashed: true });
  return out;
}

/** Badge glyphs for the blocs: an icon and a name, never colour alone (tower-5.md section 9). */
const BADGE: Record<string, string> = { doves: '🕊', hawks: '🦅', crumbs: '🥖' };

/** The Flock's fight (tower-5.md section 9): the tally, who leads and how they lean, the Motion, the Sitting. */
function FlockStrip({ state }: { state: GameState }) {
  const view = getFlockView(state)!;
  const m = view.motion;
  const when = m ? (m.started ? 'Now' : m.startRound - view.round > 1 ? `In ${m.startRound - view.round} rounds` : 'Next round') : '';
  return (
    <section className={styles.strip} aria-label="Boss fight">
      <p className={styles.phase}>
        Sitting {view.sitting} · {view.sittingName} · Round {view.round}
      </p>
      <p className={styles.rule}>
        <strong>Tally:</strong>{' '}
        {BLOCS.map(b => (
          <span key={b} className={b === view.leader && view.sitting < 3 ? styles.marked : undefined}>
            <span aria-hidden="true">{BADGE[b]}</span> {BLOC_DEFS[b].name} {view.tally[b]}{b === view.leader && view.sitting < 3 ? ' (leads)' : ''}
            {b !== 'crumbs' ? ' · ' : ''}
          </span>
        ))}
        . {view.lean}
        {view.sitting < 3 && view.leader === 'crumbs' && <> Bread square: <strong>{view.bread}</strong> <span aria-hidden="true">🍞</span>.</>}
      </p>
      <p className={styles.rule} aria-live="polite">
        {m ? (
          <>
            <strong>{when}: <span aria-hidden="true">{BADGE[m.bloc]}</span> {BLOC_DEFS[m.bloc].name} Motion, {m.name}{/[.!?]$/.test(m.name) ? '' : '.'}</strong> {m.text}
            {m.squares.length > 0 && m.squares.length <= 6 && <strong className={styles.marked}> Marked: {m.squares.join(', ')}.</strong>}
            {m.squares.length > 6 && <strong className={styles.marked}> {m.squares.length} squares marked.</strong>}
          </>
        ) : (
          'No Motion on the table. The Flock is conferring.'
        )}
      </p>
    </section>
  );
}
