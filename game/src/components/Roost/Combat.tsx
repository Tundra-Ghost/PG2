import { DamageLab } from './DamageLab';
import { materialHit, protectedTarget } from './material';
import { favourDetails, favourLeft, favourPrompt } from './royalFavour';
import { showBriefing } from './showBriefing';
import { TableBriefing } from './TableBriefing';
import briefStyle from './TableBriefing.module.css';
import { powerScout, thunderScout } from './PowerScout';
import { thunderAimed, stormWide, stormDeal } from './thunder';
import { guardedLoaf, keepsSteps } from './battle';
import { rushWon } from './victory';
import { MissionCard, MissionBrief } from './Mission';
import { mission, objectiveHint, finishLine } from './objectives';
import { StolenMinute } from './StolenMinute';
import { canRewind, minuteAvailable, rememberTurn, rewind } from './reprise';
import { HandList } from './DraftHand';
import { playSigils } from './SigilAudio';
import { SigilBadge, SigilIcon } from './SigilBadge';
import { activations, titleOf, heroSigils } from './sigils';
import { prefersCalm } from '../../settings';
import { ArenaQuality } from './ArenaQuality';
import { stop, note } from './campaign';
import { challenges, bonusProgress } from './bonus';
import { combos, modifiers } from './winterRules';
import { illustration } from '../ModCard/illustration';
import { FieldGuide } from './Recap';
import { clockNotice, lastLoss, lossSummary, square, threats, label } from './scouting';
import { scout, lesson, fallout } from './ArenaScout';
import readout from './CombatReadout.module.css';
import { legal, bossStepHint, cardBlock } from './battle';
import { lazy, useMemo, Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowRight, SkipForward, ScrollText, Orbit, Flag, Skull } from 'lucide-react';
import { act, enemyTurn, tickTimeout, moves, powerTargets, powerHint, usePower, useCard } from './battle';
import { heroes, districts, cards, traits } from './lore';
import { settle, type Run, type Meta, type Card } from './campaign';
import { Portrait } from './Cast';
import type { Battle } from './types';
import { focusImpact, roostCue } from './audio';
import { combatSignals } from './CombatSignals';
import { playResult } from '../../sound';
import type { AppSettings } from '../../settings';
import s from './Roost.module.css';
const ArenaInspect = lazy(() => import('./ArenaInspect'));
const Arena = lazy(() => import('./Arena'));
export function Combat({
  r,
  meta,
  commit,
  onFinish,
  paused,
  settings,
}: {
  r: Run;
  meta: Meta;
  commit: (run: Run, meta?: Meta) => void;
  onFinish?: (b: Battle) => void;
  paused: boolean;
  settings: AppSettings;
}) {
  const b = r.battle!,
    boss = b.spec.goal === 'boss',
    d = b.spec.district;
  const briefing = useMemo(() => mission(b), [b]);
  const end = finishLine(b);
  const node = stop(r);
  const challenge = node.challenge === undefined ? undefined : challenges[node.challenge];
  const activeCombo = combos(b.rules)[0];
  const calm = settings.reduceMotion || prefersCalm();
  const impact = focusImpact(b.fx);
  const signals = Array.from(new Set(activations(b).map((f) => f.cue)));
  const opened = useRef(false);
  useEffect(() => {
    // Opening relics trigger before the first action. Never replay a past move
    // because the user reopened the battle log or changed camera tilt.
    if (!opened.current && !paused && b.seq === 0) {
      opened.current = true;
      playSigils(signals);
    }
  }, [b.seq, paused]);
  const [selected, pick] = useState<number | null>(null);
  const [rival, inspect] = useState<number | null>(null);
  const [power, aim] = useState<false | 'captain' | 'lightning'>(false);
  const lightning = power === 'lightning';
  const [angle, tilt] = useState(50);
  const [sheet, open] = useState<
    'mission' | 'log' | 'hand' | 'quit' | 'phase' | 'piece' | 'powder' | 'loss' | 'fatal' | 'forfeit' | null
  >(null);
  const [pending, hold] = useState<{
    before: Battle;
    action: Battle;
    hand: Run['hand'];
    risk: NonNullable<ReturnType<typeof fallout>>;
  }>();
  const [consumable, offerItem] = useState<Card>();
  const risksBonus = challenge?.noItems && !b.usedCards?.length && !b.spec.blitz;
  const sheetRef = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const modal = sheetRef.current;
    if (!modal) return;
    showBriefing(modal);
    return () => modal.close();
  }, [sheet]);
  const [offerMinute, showMinute] = useState(false);
  const [hint, tell] = useState('');
  const [remaining, seconds] = useState(r.clock ?? 12);
  const own = b.phase === 'player';
  const enabled = own && !paused && !sheet;
  const [expired, setExpired] = useState(false);
  const [sounds] = useState(() => combatSignals(b));
  useLayoutEffect(() => sounds.stop, [sounds]);
  useLayoutEffect(() => {
    if (paused || sheet) sounds.stop();
  }, [sounds, paused, sheet]);
  useLayoutEffect(() => {
    if (enabled) return sounds.forecast(b);
  }, [sounds, b, enabled]);
  const powerSquares = useMemo(() => powerTargets(b), [b]);
  const powers = useMemo(
    () => lightning ? thunderScout(b) : power ? powerScout(b, powerSquares) : undefined,
    [lightning, power, b, powerSquares],
  );
  const targets = lightning && powers ? Object.keys(powers).map(Number) : power ? powerSquares : selected !== null ? moves(b, selected) : [];
  const unit = b.units.find((p) => p.at === selected);
  const [alsoArmed, setAlsoArmed] = useState(false);
  const teachingSheet = sheet === 'phase' || sheet === 'powder';
  const bossUnit = b.units.find((u) => u.boss && u.enemy && !u.hidden);
  const { risk, forecasts } = useMemo(() => scout(b, selected), [b, selected]);
  // Scouting is opt-in on touch. A normal tap still plays immediately.
  const [preview, setPreview] = useState(false);
  const [pinned, setPinned] = useState<number | null>(null);
  const [hover, setHover] = useState<number | null>(null);
  const look = preview ? (pinned ?? hover) : hover;
  const advice = look !== null ? powers?.[look] : undefined;
  const teaching = lightning
    ? stormWide(b) ? '50% chaos · hit every grunt' : 'Hit a row + column · all grunts at 50%'
    : power && powers && Object.values(powers).some((x) => x.cover)
      ? '◆ Blocks a visible attack'
      : power && b.spec.hero === 5 && !b.used?.includes('pilferGuard')
        ? 'Once · Steal a shield or copy a pawn for cover'
        : power && b.spec.hero === 7 && !b.used?.includes('diceGuard')
          ? 'First dropped loaf collected grants a shield'
          : powerHint(b);
  const prediction = look !== null && enabled && unit ? forecasts[look] : undefined;
  const clearPreview = () => {
    setPinned(null);
    setHover(null);
    setPreview(false);
  };
  const examined = b.units.find((u) => u.at === rival && u.enemy && !u.hidden);
  const study = examined ?? unit ?? bossUnit ?? b.units.find((u) => u.id === b.leader);
  const trail = examined ? legal(b, examined) : undefined;
  const loss = lastLoss(b);
  const justLost = loss && loss.turn >= b.turn - 1;
  const recent = (b.deaths ?? []).filter((d) => !d.enemy && d.turn === loss?.turn);
  const exposed = unit ? threats(b, unit.at) : [];
  const atStake = !!unit && !power && targets.some((at) => forecasts[at]?.terminal);
  const casualty = !!unit && !power && targets.some((at) => forecasts[at]?.loss);
  const counter = !atStake && !power && !preview && (
    (bossUnit && forecasts[bossUnit.at]?.counter) || targets.map((at) => forecasts[at]?.counter).find(Boolean)
  );
  const explainLoss = justLost && !casualty && !counter;
  const favour = b.spec.hero === 1 && own && !examined && !preview && !power && !hint && favourPrompt(b, unit);
  const targetsAtRisk = targets.filter((at) => risk[at]);
  const tutorial = examined
    ? 'Red rings show this rival’s moves and captures'
    : unit && exposed.length
      ? 'In reach of ' + exposed.map((u) => label(b, u)).join(', ')
      : unit && targetsAtRisk.length
        ? '! ' +
          square(b, targetsAtRisk[0]) +
          ' · ' +
          risk[targetsAtRisk[0]] +
          (targetsAtRisk.length > 1 ? ' + ' + (targetsAtRisk.length - 1) + ' more' : '')
        : b.charged
          ? 'Pawns explode on death · keep allies apart'
          : b.turn === 1 && !unit
            ? 'Tap your piece, then a lit square'
            : 'Tap a rival to see its moves';

  function resolve(
    next: Battle,
    hand = r.hand,
    reason: 'action' | 'concede' | 'confirm' | 'timeout' = 'action',
  ) {
    if (next === b) return;
    // Only interrupt an otherwise certain defeat. Blitz keeps its running
    // clock, and a normal sacrifice, rewind or concealed move stays one tap.
    if (reason === 'action' && !b.spec.blitz && own) {
      const risk = fallout(b, next);
      if (risk?.terminal) {
        hold({ before: b, action: next, hand, risk });
        open('fatal');
        roostCue('warning');
        return;
      }
    }
    const triggered = Array.from(new Set(activations(next).map((f) => f.cue)));
    if (triggered.length && next.seq !== b.seq) {
      next = { ...next, log: [...next.log.slice(-17), triggered.map(titleOf).join(' · ')] };
    }
    if (!paused && rushWon(next)) roostCue('colours');
    if (challenge && reason !== 'concede') {
      const before = bonusProgress(challenge, b);
      const after = bonusProgress(challenge, next);
      if (before.state !== after.state) {
        next = { ...next, log: [...next.log.slice(-17), challenge.title + ' · ' + after.label] };
        if (!paused && after.state === 'ready' && next.phase !== 'lost') roostCue('stamp');
      }
    }
    setExpired(reason === 'timeout');
    if (!paused) sounds.action(b, next, triggered, calm, reason === 'timeout');
    if (!b.spec.blitz && r.mode === 'campaign') {
      if (next.bossPhase === 2 && b.bossPhase === 1 && !['lost', 'won'].includes(next.phase)) {
        // Both thresholds may cross on one move. Keep the existing single
        // interruption and teach the bands before their seen flag persists.
        setAlsoArmed(!b.charged && !!next.charged && !meta.seen?.includes('powder-seen'));
        open('phase');
      } else if (
        !b.charged &&
        next.charged &&
        !meta.seen?.includes('powder-seen') &&
        !['lost', 'won'].includes(next.phase)
      )
        open('powder');
    }
    clearPreview();
    inspect(null);
    pick(null);
    aim(false);
    tell('');
    const clock = next.phase === 'player' && b.phase === 'player' ? remaining : 12;
    seconds(clock);
    commit(
      { ...r, battle: next, hand, clock, lastTurn: rememberTurn(r, next, reason === 'concede') },
      !b.charged && next.charged && r.mode === 'campaign' && !meta.seen?.includes('powder-seen')
        ? { ...meta, seen: [...(meta.seen ?? []), 'powder-seen'] }
        : meta,
    );
  }
  function finish() {
    playResult(b.phase === 'won' ? 'win' : 'loss');
    if (onFinish) return onFinish(b);
    const [after, achievements] = settle(r, meta);
    commit(after, achievements);
  }
  function takeMinute() {
    showMinute(false);
    roostCue('rewind');
    commit(rewind(r));
  }
  useEffect(() => {
    if (paused || sheet || own || offerMinute) return;
    const t = setTimeout(
      () => {
        if (b.phase === 'enemy') resolve(enemyTurn(b));
        else if (canRewind(r)) showMinute(true);
        else finish();
      },
      b.phase === 'enemy' ? 630 : 940,
    );
    return () => clearTimeout(t);
  }, [paused, sheet, b, offerMinute]);
  useEffect(() => {
    if (!b.spec.blitz || !enabled) return;
    const timer = setTimeout(() => {
      if (remaining <= 1) resolve(tickTimeout(b), r.hand, 'timeout');
      else {
        sounds.second(remaining - 1);
        seconds(remaining - 1);
        commit({ ...r, clock: remaining - 1 });
      }
    }, 1000);
    return () => clearTimeout(timer);
  }, [enabled, b, remaining]);
  function previewRoute(from: number, to: number) {
    aim(false);
    inspect(null);
    tell('');
    pick(from);
    setHover(null);
    setPreview(true);
    setPinned(to);
    open(null);
  }
  function tap(at: number) {
    if (!enabled) return;
    inspect(null);
    if (targets.includes(at)) {
      if (power) {
        if (preview && pinned !== at) {
          setPinned(at);
          return;
        }
        if (lightning) {
          if (risksBonus) {
            offerItem('blast');
            open('forfeit');
          } else cast('blast');
        } else resolve(usePower(b, at));
      } else if (selected !== null) {
        if (preview && pinned !== at) {
          setPinned(at);
          return;
        }
        resolve(act(b, selected, at));
      }
      return;
    }
    clearPreview();
    if (power) {
      aim(false);
      return;
    }
    const u = b.units.find((p) => p.at === at);
    if (u && u.enemy) {
      inspect(at);
      tell(u.hidden ? 'Masked rival' : u.kind + ' · ' + u.hp + ' HP' + (u.shield ? ' · shielded' : ''));
      pick(null);
      return;
    }
    tell(
      !u && b.danger.includes(at)
        ? b.warning
        : !u && b.delayed?.includes(at)
          ? clockNotice(b, at)
          : !u && b.bread.includes(at)
            ? guardedLoaf(b, at)
              ? 'First dropped loaf · shield + 2 crumbs'
              : 'Bread · collect for 2 crumbs'
            : objectiveHint(b, at),
    );
    pick(selected === at || !u ? null : at);
  }
  function cast(id: Card) {
    const index = r.hand.indexOf(id);
    const next = useCard(b, id, id === 'blast' ? pinned ?? undefined : undefined);
    if (next === b) return;
    resolve(
      next,
      r.hand.filter((_, i) => i !== index),
    );
  }
  const instruction = power
    ? powerHint(b)
    : hint ||
      (unit
        ? [
            unit.evo ? traits[unit.evo]?.[0] : unit.kind,
            unit.hp + ' HP',
            targets.length ? targets.length + ' moves' : 'Blocked',
          ].join('  ·  ')
        : b.phase === 'enemy'
          ? expired
            ? 'Time up · Rival turn'
            : 'Rival turn'
          : b.phase === 'won'
            ? rushWon(b) ? 'All three flags!' : 'Table secured'
            : b.phase === 'lost'
              ? 'Table lost'
              : b.bonus
                ? 1 + b.bonus + ' actions left'
                : b.volley
                  ? 'Extra action · last move'
                  : 'Your move');
  const status = (
    <div className={s.turn} aria-live="polite" data-extra={own && !!(b.bonus || b.volley)}>
      <span className={s.speaker} aria-hidden="true" key={b.phase}>
        <Portrait id={b.phase === 'enemy' ? (b.spec.fugitive ? 5 : 8 + d) : r.hero} />
      </span>
      {power ? (
        <b className={readout.prompt}>
          {lightning
            ? pinned === null ? 'Tap a rival to aim' : 'Tap ' + square(b, pinned) + ' again to strike'
            : preview
            ? pinned === null
              ? 'Tap a tile to preview'
              : 'Tap ' + square(b, pinned) + ' again to cast'
            : 'Tap a lit tile to cast'}
        </b>
      ) : preview && unit ? (
        <b className={readout.prompt}>
          {pinned === null ? 'Tap a move to preview' : 'Tap ' + square(b, pinned) + ' again to play'}
        </b>
      ) : study && (unit || examined || bossUnit) && own ? (
        <button className={s.study} aria-label="Inspect piece" onClick={() => open('piece')}>
          {instruction} · Inspect ›
        </button>
      ) : (
        <b>{instruction}</b>
      )}
      <span
        className={readout.count}
        data-final={own && (briefing.remaining === 1 || (b.spec.blitz && remaining <= 3))}
      >
        {briefing.remaining === 1 && own
          ? 'Last turn'
          : (rushWon(b) ? b.turn - 1 : Math.min(b.turn, b.limit)) + ' / ' + b.limit}
        {b.spec.blitz && own ? ' · ' + remaining + 's' : ''}
      </span>
    </div>
  );
  return (
    <div className={s.combat} data-chaos={b.meter >= 75 || b.fx.some((e) => e.type === 'mayhem')}>
      <div
        role="status"
        aria-atomic="true"
        style={{ position: 'absolute', width: 1, height: 1, clipPath: 'inset(50%)', overflow: 'hidden' }}
      >
        {own && b.warning && <span>{b.warning}. </span>}
        {impact && (
          <span key={b.seq}>
            {impact.label} on {square(b, impact.at)}
          </span>
        )}
      </div>
      <div className={s.left}>
        <div className={s.player}>
          <div>
            <Portrait id={b.spec.fugitive ? 5 : 8 + d} />
          </div>
          <section>
            <small>{boss ? 'District boss' : 'Rival flock'}</small>
            {b.spec.fugitive ? 'Silver thief' : boss ? districts[d][1] : districts[d][0]}
            {bossUnit && <b> · {bossUnit.hp} HP</b>}
          </section>
        </div>
        <div className={s.events}>
          <small>Table events</small>
          {!b.log.length && <p className={s.firstTip}>{briefing.lesson}</p>}
          {b.log
            .slice(-7)
            .reverse()
            .map((item, i) => (
              <div key={i}>{item}</div>
            ))}
        </div>
        <div className={s.player}>
          <div>
            <Portrait id={r.hero} />
          </div>
          <section>
            <small>Your flock</small>
            {heroes[r.hero][0]}
            <b> · {b.kills} taken</b>
          </section>
        </div>
        <div className={s.tools}>
          <button
            title="Change camera angle"
            aria-label="Change camera angle"
            onClick={() => tilt(angle === 35 ? 50 : angle === 50 ? 0 : 35)}
          >
            <Orbit size={17} />
            {angle === 0 ? 'Top' : angle === 35 ? 'Mid' : 'Low'}
          </button>
          <button aria-label="Battle log and rules" onClick={() => open('log')}>
            <ScrollText size={17} /> Log
          </button>
          <button aria-label="Concede" onClick={() => open('quit')} disabled={!own}>
            <Flag size={18} />
          </button>
        </div>
      </div>
      {offerMinute && canRewind(r) && (
        <StolenMinute run={r} calm={calm} onTake={takeMinute} onAccept={finish} />
      )}
      <div className={s.table}>
        {status}
        <div className={s.arena}>
          <Suspense fallback={<div className={s.wait}>Setting the table…</div>}>
            <Arena
              paused={!!sheet || paused || offerMinute}
              risk={power || examined ? undefined : risk}
              onCancelPower={
                power
                  ? () => {
                      clearPreview();
                      aim(false);
                    }
                  : undefined
              }
              powers={powers}
              lightning={lightning}
              inspect={advice?.sites ?? trail}
              inspectLabel={advice?.label}
              forecasts={forecasts}
              onPreview={setHover}
              preview={prediction || advice ? look : null}
              attackers={prediction?.attackers}
              battle={b}
              selected={selected}
              legal={targets}
              onPick={tap}
              settings={settings}
              tilt={angle}
            />
          </Suspense>
          {signals.length > 0 && <SigilBadge ids={signals} key={'cast' + b.seq} calm={calm} />}
          {!calm && b.fx.some((f) => f.type === 'mayhem') && (
            <strong className={s.burst} key={b.seq}>
              Flocking mayhem
            </strong>
          )}
        </div>
        <div className={s.meter} data-warning={!!b.warning && !end} data-inspecting={!!(prediction || advice)}>
          <div>
            <b>Chaos · {b.meter}%</b>
            <span>
              {!end && !b.warning && !prediction && !power && b.roundKills > 1
                ? '×' + b.roundKills + ' combo · '
                : ''}
              {(end && (b.combo > 1 ? 'Best combo ×' + b.combo : b.kills + ' taken')) ||
                b.warning ||
                (lightning && (risksBonus ? 'Costs the bonus' : 'Thunderclap · keeps your move')) ||
                (power && (preview ? 'Choose a target · no charge spent' : 'One tap casts')) ||
                (prediction
                  ? prediction.attackers.length
                    ? 'Red outlines show threats'
                    : 'After your action'
                  : unit && targetsAtRisk.length
                    ? 'Preview a square to see why'
                    : unit && targets.length && !exposed.length
                      ? 'Choose a lit square'
                      : tutorial)}
            </span>
          </div>
          <div className={s.bar}>
            <i style={{ width: b.meter + '%' }} />
          </div>
          <div className={readout.readout}>
            {power ? (
              <div className={readout.result} data-loss={!!advice?.danger?.length} role="status">
                {advice?.text ?? teaching}
              </div>
            ) : prediction ? (
              <div className={readout.result} data-loss={prediction.loss} role="status">
                {square(b, look!)} · {prediction.summary}
                {prediction.risk ? <strong> · {prediction.risk}</strong> : ' · No visible threat'}
              </div>
            ) : (
              <button
                className={s.recapLink}
                data-loss={!!(explainLoss || atStake || counter)}
                onClick={() => open(counter ? 'piece' : explainLoss ? 'loss' : 'log')}
                aria-live="polite"
              >
                <span>
                  {end ? (
                    end
                  ) : counter ? (
                    counter
                  ) : casualty ? (
                    <>
                      {atStake && (
                        <>
                          <Skull size={16} aria-hidden style={{ verticalAlign: 'middle' }} /> Defeat ·{' '}
                        </>
                      )}
                      × Casualty · ! Risk
                    </>
                  ) : explainLoss ? (
                    lossSummary(b) + (recent.length > 1 ? ' + ' + (recent.length - 1) + ' more' : '')
                  ) : favour && !exposed.length && (favourLeft(b, unit) || !briefing.risk) ? (
                    favour
                  ) : unit && targets.length ? (
                    preview ? (
                      b.spec.blitz ? (
                        'Preview is on. The clock still runs.'
                      ) : (
                        'Check a move without committing'
                      )
                    ) : exposed.length ? (
                      'In reach of ' + label(b, exposed[0])
                    ) : (
                      b.spec.material ? 'Preview damage and landing' : 'Preview a move before playing it'
                    )
                  ) : briefing.risk ? (
                    'King · ' + briefing.risk
                  ) : b.warning ? (
                    tutorial
                  ) : b.turn === 1 && b.spec.goal === 'hunt' ? (
                    '! = risk · Red tiles trigger before rivals move'
                  ) : (
                    briefing.caption + ' · ' + briefing.clock
                  )}
                </span>
                <b>{counter || explainLoss ? 'Why?' : 'Guide'} ›</b>
              </button>
            )}
            {(unit || power) && targets.length > 0 && own && (
              <button
                type="button"
                className={readout.preview}
                aria-pressed={preview}
                onClick={() => {
                  if (power && preview) {
                    clearPreview();
                    aim(false);
                    return;
                  }
                  setPinned(null);
                  setHover(null);
                  setPreview(!preview);
                }}
              >
                {preview ? 'Cancel' : 'Preview'}
              </button>
            )}
          </div>
        </div>
      </div>
      <aside className={s.right}>
        <MissionCard b={b} briefing={briefing} bonus={challenge} open={() => open('mission')} />
        {b.rules && (
          <button className={s.handButton} aria-label="Active modifiers" onClick={() => open('hand')}>
            <span className={s.shorthand}>
              {b.rules.map((id) => (
                <SigilIcon id={id} key={id} />
              ))}
              {activeCombo?.name ?? 'Hand'}
            </span>
            <span className={s.faceUp} aria-hidden="true">
              {b.rules.map((id) => (
                <span key={id}>
                  <span style={illustration('MOD-' + modifiers[id][3])} />
                  <b>{modifiers[id][0]}</b>
                </span>
              ))}
              <small>{activeCombo ? 'Combo · ' + activeCombo.name : 'Active hand'} ›</small>
            </span>
          </button>
        )}
        <div className={s.commands}>
          <button
            className={s.power}
            aria-pressed={power === 'captain'}
            disabled={!enabled || !powerSquares.length}
            aria-describedby="captain-power"
            onClick={() => {
              clearPreview();
              inspect(null);
              aim(power === 'captain' ? false : 'captain');
              if (power !== 'captain' && !b.spec.blitz && [3, 5, 6].includes(b.spec.hero)) setPreview(true);
              pick(null);
              tell('');
            }}
          >
            <SigilIcon id={heroSigils[r.hero]} />
            {heroes[r.hero][1]} · {b.power}
          </button>
          <p id="captain-power">{power && !preview ? 'Tap the power again to cancel.' : powerHint(b)}</p>
          <div className={s.tools}>
            {[...new Set(r.hand)].map((id) => {
              const blocked = cardBlock(b, id);
              const bolt = id === 'blast' && thunderAimed(b);
              const help = bolt ? stormDeal : cards[id][1];
              return (
                <button
                  disabled={!enabled || !!blocked}
                  key={id}
                  title={help}
                  aria-pressed={bolt ? lightning : undefined}
                  aria-haspopup={risksBonus && !bolt ? 'dialog' : undefined}
                  aria-label={[cards[id][0], help, blocked || (risksBonus && 'Costs the bonus')]
                    .filter(Boolean)
                    .join(' · ')}
                  onClick={() => {
                    if (bolt) {
                      clearPreview();
                      pick(null);
                      inspect(null);
                      tell('');
                      aim(lightning ? false : 'lightning');
                      setPreview(!lightning);
                      return;
                    }
                    if (!risksBonus) return cast(id);
                    offerItem(id);
                    open('forfeit');
                  }}
                >
                  <SigilIcon id={id} />
                  <span>
                    {cards[id][0]}
                    {r.hand.filter((c) => c === id).length > 1
                      ? ' ×' + r.hand.filter((c) => c === id).length
                      : ''}
                    <span className={s.cardHelp}>
                      {blocked ||
                        (id === 'heal'
                          ? 'Shield allies'
                          : id === 'time'
                            ? b.spec.goal === 'survive'
                              ? 'Skip 3 waves'
                              : '+3 turns'
                            : bolt && !stormWide(b)
                              ? 'Row + column'
                              : 'Hit all grunts')}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
          <button
            title={b.bonus ? 'End this turn and give up ' + (1 + b.bonus) + ' actions' : 'End your turn'}
            disabled={!enabled}
            onClick={() => resolve(tickTimeout(b))}
          >
            <SkipForward size={16} />
            Pass
          </button>
        </div>
      </aside>
      {sheet && (
        <dialog
          key={sheet}
          ref={sheetRef}
          className={s.dialog + ' ' + readout.sheet + (teachingSheet ? ' ' + briefStyle.briefing : '')}
          data-lesson={teachingSheet ? sheet : undefined}
          aria-labelledby={teachingSheet ? 'roost-table-lesson' : undefined}
          data-fatal={sheet === 'fatal' || undefined}
          aria-label={
            sheet === 'mission'
              ? 'Mission details'
              : sheet === 'fatal'
                ? 'Certain defeat'
                : sheet === 'forfeit'
                  ? 'Spend a consumable'
                  : 'Battle options'
          }
          onCancel={(e) => {
            e.preventDefault();
            open(null);
          }}
        >
          {sheet === 'forfeit' && consumable && challenge ? (
            <>
              <small>{challenge.title} · Optional</small>
              <h2>Give up the bonus?</h2>
              <p>
                {cards[consumable][0]} costs you the extra {challenge.crumbs} crumbs and 3 feathers. You can
                still win this fight. Your power and drafted modifiers are safe.
              </p>
              <button
                onClick={() => {
                  open(null);
                  cast(consumable);
                }}
              >
                Use {cards[consumable][0]}
              </button>
            </>
          ) : sheet === 'fatal' && pending ? (
            <>
              <small>
                Turn {b.turn} · {pending.risk.environmental ? 'Before the rival moves' : 'Immediate effect'}
              </small>
              <h2>This loses the fight</h2>
              <p>
                {pending.risk.kingGone ? 'Your king falls.' : 'Your last piece falls.'} You can still choose
                another action.
              </p>
              {pending.risk.fallen.map((death, i) => (
                <div key={i} className={readout.fall}>
                  <b>{square(b, death.at)}</b>
                  <div>
                    <b>{death.target}</b>
                    <span>{death.source}</span>
                    <small>{death.reason}</small>
                  </div>
                </div>
              ))}
              <p>{lesson(pending.risk.decisive.reason)}</p>
              <button
                disabled={pending.before !== b}
                onClick={() => {
                  open(null);
                  hold(undefined);
                  if (pending.before === b) resolve(pending.action, pending.hand, 'confirm');
                }}
              >
                Play anyway
              </button>
            </>
          ) : sheet === 'mission' ? (
            <MissionBrief show={previewRoute} b={b} briefing={briefing} bonus={challenge} />
          ) : sheet === 'loss' && loss ? (
            <>
              <small>Turn {loss.turn} · Your flock</small>
              <h2>
                {recent.length === 1 ? 'Why your ' + loss.target + ' fell' : recent.length + ' pieces lost'}
              </h2>
              {recent.map((death, i) => (
                <div className={readout.fall} key={i}>
                  <b>{square(b, death.at)}</b>
                  <div>
                    <b>{death.target}</b>
                    <span>{death.source}</span>
                    <small>{death.reason}</small>
                  </div>
                </div>
              ))}
              {[...new Set(recent.map((death) => lesson(death.reason)))].map((advice) => (
                <p key={advice}>{advice}</p>
              ))}
              <button onClick={() => open('log')}>Full battle log</button>
            </>
          ) : teachingSheet ? (
            <TableBriefing b={b} topic={sheet === 'phase' && alsoArmed ? 'both' : sheet} calm={calm} />
          ) : sheet === 'piece' && study ? (
            <>
              <small>
                {study.enemy ? 'Rival' : 'Your flock'} · {square(b, study.at)} · {study.hp} / {study.maxHp} HP{' '}
                {study.shield ? ' · Shielded' : ''}
              </small>
              <h2>{study.boss ? districts[d][1] : study.kind}</h2>
              {b.spec.material && (
                <>
                  <p>
                    {protectedTarget(b, study)
                      ? 'This piece takes 1 damage per hit before bonuses.'
                      : 'Base damage against a knight · ' + materialHit(study.kind, 'knight') +
                        ' · against a queen · ' + materialHit(study.kind, 'queen')}
                    {' '}A surviving target stops the attacker. A shield blocks one hit.
                  </p>
                  <DamageLab initial={study.enemy ? 'knight' : study.kind} target={study.enemy && !study.boss && !b.spec.fugitive ? study.kind : 'queen'} />
                </>
              )}
              {!!favourLeft(b, study) && (
                <p><b>Royal favour · </b>{favourDetails(b, study)}</p>
              )}
              <Suspense fallback={<p>Preparing the piece…</p>}>
                <ArenaInspect
                  unit={study}
                  settings={settings}
                  phase={study.boss ? b.bossPhase : undefined}
                  finish={r.finish}
                />
              </Suspense>
              {study.boss && (
                <>
                  <strong>{b.bossPreview}</strong>
                  {bossStepHint(b) && <p>{bossStepHint(b)}</p>}
                  <p>{districts[d][2]}</p>
                </>
              )}
              {[study.evo, study.mutation].map((id) =>
                id && traits[id] ? (
                  <p key={id}>
                    <strong>{traits[id][0]}</strong> · {traits[id][1]}
                  </p>
                ) : null,
              )}
              {study.movement && (
                <p>
                  Moves like a {study.movement}
                  {keepsSteps(b, study) ? ' and a king' : ''}
                </p>
              )}
              {b.danger.includes(study.at) && <strong>{b.warning}</strong>}
              {b.delayed?.includes(study.at) && (
                <p>Blue clock · {clockNotice(b, study.at)}. Move off this square before it strikes.</p>
              )}
              {counter && (
                <p>
                  Marked squares resolve before the rival moves. If the target survives your strike, your king
                  stays put. Use Preview to check the landing square and see which rivals could hit you there.
                  The rival chooses who moves.
                </p>
              )}
              {targetsAtRisk.map((at) => (
                <p key={at}>
                  <b>{square(b, at)}</b> · {forecasts[at]?.summary} · {risk[at]}
                </p>
              ))}
            </>
          ) : sheet === 'hand' ? (
            <HandList b={b} />
          ) : sheet === 'log' ? (
            <>
              <header className={s.dismissGuide}>
                <h2>Field guide</h2>
                <button autoFocus onClick={() => open(null)}>
                  Close guide
                </button>
              </header>
              {r.winter && r.mode === 'campaign' && (
                <p>
                  <b>Stolen minute · </b>
                  {minuteAvailable(r)
                    ? 'Once per district, rewind the turn that cost you the battle. Conceding skips the rewind.'
                    : 'Used in this district. Your next district grants another rewind.'}
                </p>
              )}
              {b.spec.hero === 1 && (
                <p>
                  <b>Royal favour · </b>The pink hourglass counts turns under your control, including this one.
                  After the last reply the piece changes sides again. Extra actions keep the same count.
                  {b.spec.goal === 'clear' && ' A charmed rival still counts toward clearing the board.'}
                </p>
              )}
              {b.bossPreview && <strong>{b.bossPreview}</strong>}
              {r.winter && note(r) && <p>{note(r)}</p>}
              <p>
                Select a piece and tap Preview. Tap a destination to check the strike and the landing square.
                Tap it again to play. A × means your action costs a piece. A ! means possible danger. Hidden
                attackers and the rival’s next decision stay unknown.
              </p>
              <FieldGuide b={b} />
              <ArenaQuality />
              <HandList b={b} />
              <h3>Table rules</h3>
              <p>
                Check does not apply. Check the heart on your king for its remaining health. Losing it costs
                the battle, except in Feeding Frenzy and Stampede. Gold marks objectives. Red warns of danger.
              </p>
              <p>
                Chaos rises with moves and captures. At 25% bread drops, at 50% pawns explode, at 75% you
                recover a power charge. At 100% a disaster hits the table.
              </p>
              {boss && <p>{districts[d][2]}</p>}
              {Object.values(cards).map(([label, text]) => (
                <div key={label}>
                  {label} · {label === cards.blast[0] && thunderAimed(b) ? stormDeal : text}
                </div>
              ))}
              {b.spec.relics.length > 0 && <p>Relics · {b.spec.relics.map(titleOf).join(' · ')}</p>}
              <h3>Recent events</h3>
              {b.log.map((line, i) => (
                <p key={i}>{line}</p>
              ))}
            </>
          ) : (
            <>
              <h2>Leave this table?</h2>
              <p>
                {b.spec.rail
                  ? 'You can retry this stop for free. Previous stops stay open.'
                  : r.mode === 'sandbox'
                    ? 'End this practice fight.'
                    : 'Conceding costs one life. Return to the park instead to save your place.'}
              </p>
              <button
                onClick={() => {
                  open(null);
                  resolve({ ...b, phase: 'lost' }, r.hand, 'concede');
                }}
              >
                Concede <ArrowRight />
              </button>
            </>
          )}
          <button autoFocus={sheet !== 'log'} className={s.gold} onClick={() => open(null)}>
            {sheet === 'fatal'
              ? 'Choose another action'
              : sheet === 'forfeit'
                ? 'Keep the bonus'
                : 'Back to fight'}
          </button>
        </dialog>
      )}
    </div>
  );
}
