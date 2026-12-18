import type { Bookmark, Screening } from './FilmShelf';
import { useHoldResultMoment } from '../GameStatus/resultHold';
import type { Cover } from '../Arcana/Corner';
import { Theatre } from '../Arcana/Theatre';
import { Aftermath } from './Aftermath';
import { Expedition } from './Expedition';
import { DraftHand } from './DraftHand';
import { Recap } from './Recap';
import { playSigils } from './SigilAudio';
import { SigilBadge } from './SigilBadge';
import { sigils, type Sigil } from './sigils';
import { lazy, Suspense, useEffect, useRef, useState, type CSSProperties } from 'react';
import { ArrowLeft, ArrowRight, Backpack, BookOpen, Feather, Heart, Settings, Wheat } from 'lucide-react';
import { useClaimSettingsCorner } from '../SettingsGear/SettingsGear';
import type { AppSettings } from '../../settings';
import { setMusic, menuTrackFor, stopMusic } from '../../music';
import { playClick } from '../../sound';
import { roostMusic, roostCue } from './audio';
import { canUpgrade, district, ending, finale, journey, launch, stop, type Mode, type Run } from './campaign';
import { heroes, districts, modes } from './lore';
import { Performance, Portrait } from './Cast';
import { Library, time } from './Library';
import { Flock } from './Flock';
import { Combat } from './Combat';
import s from './Roost.module.css';
const Short = lazy(() => import('../Rush/Rush'));
import { Epilogue } from './Epilogue';
import { Decisions } from './Decisions';
import { districtStyle } from './ArenaArt';
import { advanceScene, sequence } from './Chapter';
import { loadArchive, saveArchive, archiveChanged, type Archive } from './archive';
const FlightReview = lazy(() => import('./FlightReview'));
const Cinema = lazy(() => import('./Cinema'));
const Journal = lazy(() => import('./Journal'));
type Props = {
  settings: AppSettings;
  onMenu: () => void;
  onClassic: () => void;
  onSettings: () => void;
  paused: boolean;
};
function Scene({ r, onNext }: { r: Run; onNext: () => void }) {
  const d = district(r),
    captain = heroes[r.hero],
    zone = districts[d];
  const intro = r.phase === 'intro',
    duel = r.phase === 'duel';
  const threats = [
    'One crumb from every bird. That’s the price of a perch in my city.',
    'Keep digging, little bird. The last train leaves at midnight.',
    'I own every ledge in this city. Even the one you’re standing on.',
    'A neon sign and a little misdirection. That’s all it takes to hide a fortune.',
    'That bell hasn’t rung since the day I put on the crown.',
    'I can see your whole flock from up here. They look so small.',
  ];
  const lines: [number, string][] = intro
    ? [
        [13, threats[d]],
        [
          r.hero,
          r.chapter === 0 && r.mode === 'campaign'
            ? captain[3]
            : [
                'Take the gate. I’ll draw the broom.',
                'Stay off the rails. Listen for the whistle.',
                'Buy the ledger. Steal it if you have to.',
                'I know these lights. Don’t trust the reflections.',
                'Keep away from the graves. They’re stirring.',
                'No more gates. Just us and the wind.',
              ][d],
        ],
      ]
    : duel
      ? [
          [8 + d, zone[3]],
          [
            r.hero,
            [
              'I’m here to take down the sign.',
              'The rats have voted. You’re off the schedule.',
              'I brought a move you can’t afford.',
              'Look closely. The trick is in the feet.',
              'We’re done waiting. Ring the bell.',
              'Every last one of us.',
            ][d],
          ],
        ]
      : [
          [
            8 + d,
            [
              'Fine. But you’re cleaning up.',
              'Take the express. I’ll tell the rats to look away.',
              'I should have shorted the Crown.',
              'For my last trick, I disappear.',
              'I’d forgotten how that sounded.',
              'I never learned to share.',
            ][d],
          ],
          [
            r.hero,
            finale(r)
              ? captain[4]
              : [
                  'Tell the flock. The park is ours again.',
                  'The platform is clear. Last train’s for the hungry.',
                  'I tore up every deed. Nobody owns the air.',
                  'The lights are back. Leave a lamp on for the late shift.',
                  'Hear that? The bells are calling everyone home.',
                  zone[4],
                ][d],
          ],
        ];
  const [beat, cue] = useState(0);
  const [id, words] = lines[beat];
  return (
    <section className={s.scene}>
      <div className={s.brand}>
        <small>{intro ? 'Chapter ' + (r.chapter + 1) : duel ? 'District boss' : 'District freed'}</small>
        <h1>{duel ? zone[1] : zone[0]}</h1>
      </div>
      <div className={s.cast} data-side={id >= 8}>
        <Performance id={id} key={beat} />
      </div>
      <div className={s.speech}>
        <div aria-live="polite">
          <small>{id >= 8 ? districts[id - 8][1] : captain[0]}</small>
          {words}
        </div>
        <button className={s.gold} onClick={() => (beat === 0 ? cue(1) : onNext())}>
          {beat === 0
            ? 'Next'
            : intro
              ? 'Open map'
              : duel
                ? 'Challenge'
                : finale(r)
                  ? 'Claim the crown'
                  : 'Next district'}{' '}
          <ArrowRight size={18} />
        </button>
        {beat === 0 && <button onClick={onNext}>Skip</button>}
      </div>
    </section>
  );
}
export default function Roost(props: Props) {
  useClaimSettingsCorner();
  const [instance, reset] = useState(0);
  return <Session key={instance} {...props} reload={() => reset((i) => i + 1)} />;
}

function Session(props: Props & { reload: () => void }) {
  const [{ archive: initial, blocked, source }] = useState(loadArchive);
  const saved = useRef(source);
  const [changed, conflict] = useState(false);
  const [archive, save] = useState(initial);
  const [journal, read] = useState(false);
  const [cover, display] = useState<Cover>();
  const [films, filmList] = useState<Bookmark>();
  function openJournal() {
    filmList(undefined);
    read(true);
  }
  const [replay, watch] = useState<Screening & { beat: number }>();
  const [mode, choose] = useState<Mode>('campaign');
  const [inside, enterRun] = useState(false);
  const [short, legacy] = useState(false);
  const [open, inventory] = useState(false);
  const [focus, inspect] = useState('');
  const [pickup, announce] = useState<{ id: Sigil; n: number }>();
  const [failed, error] = useState(blocked);
  const [visible, show] = useState(!document.hidden);
  const root = useRef<HTMLElement>(null);
  const then = useRef(Date.now());
  const r = inside ? archive.slots[mode] : undefined;
  const d = r ? district(r) : 0;
  const activeScene = r ? sequence(r)[r.cinema?.index ?? 0] : undefined;
  const cinematic = replay?.scene ?? activeScene;
  const paused = !!cover || changed || (journal && !replay) || open || props.paused || !visible;
  const phase = r?.phase === 'fight' && r.draft ? 'draft' : r?.phase;
  // A queued award may open another screen. Leave the objective, the
  // speaking actor and the live positions uninterrupted until a break.
  useHoldResultMoment(
    paused || !!cinematic || phase === 'draft' || phase === 'fight' || phase === 'duel' || phase === 'intro',
  );
  const boss = r?.battle?.spec.goal === 'boss' || phase === 'duel';
  const chaos =
    phase === 'fight' && r?.battle
      ? r.battle.fx.some((f) => f.type === 'mayhem')
        ? 100
        : r.battle.meter
      : 0;
  useEffect(() => {
    if (blocked || changed) return;
    function check() {
      if (archiveChanged(saved.current)) conflict(true);
    }
    // Beta storage is namespaced. Check the filtered store instead of
    // trusting the event key, including after a clear or a restored tab.
    window.addEventListener('storage', check);
    window.addEventListener('pageshow', check);
    window.addEventListener('focus', check);
    document.addEventListener('visibilitychange', check);
    check();
    return () => {
      window.removeEventListener('storage', check);
      window.removeEventListener('pageshow', check);
      window.removeEventListener('focus', check);
      document.removeEventListener('visibilitychange', check);
    };
  }, [blocked, changed]);
  useEffect(() => {
    function change() {
      show(!document.hidden);
      then.current = Date.now();
    }
    document.addEventListener('visibilitychange', change);
    return () => document.removeEventListener('visibilitychange', change);
  }, []);
  useEffect(() => {
    if (cover) stopMusic();
    else if (!short && !cinematic) roostMusic(d, boss, chaos, r?.hero, paused);
  }, [cover, short, d, boss, chaos, r?.hero, paused, cinematic]);
  useEffect(() => () => setMusic(menuTrackFor(new Date().getHours())), []);
  useEffect(() => {
    root.current?.scrollTo(0, 0);
    if (phase === 'duel') roostCue('boss');
    if (phase === 'map') roostCue('travel');
  }, [phase, r?.step]);
  // Isolated practice costs no run time. Keep the portion of the draft
  // already played, even if the phone sleeps while the lesson is open.
  function pauseForPractice() {
    const spent = Math.max(0, Date.now() - then.current);
    return () => { then.current = Date.now() - spent; };
  }
  function commit(run: Run, meta = archive.meta) {
    if (r && run.seed === r.seed && run.phase !== 'fight') {
      const gained =
        run.relics.find((key) => !r.relics.includes(key)) ??
        run.hand.find(
          (id) => run.hand.filter((c) => c === id).length > r.hand.filter((c) => c === id).length,
        ) ??
        run.squad.find((u) => u.mutation && !r.squad.find((p) => p.id === u.id)?.mutation)?.mutation ??
        run.squad.find((u) => u.evo && !r.squad.find((p) => p.id === u.id)?.evo)?.evo;
      if (gained && Object.prototype.hasOwnProperty.call(sigils, gained)) {
        const id = gained as Sigil;
        announce((old) => ({ id, n: (old?.n ?? 0) + 1 }));
        playSigils([id]);
      }
    }
    const now = Date.now();
    const record = {
      ...run,
      cinema: r?.phase === 'decision' && run.phase !== 'decision' ? undefined : run.cinema,
      elapsed: run.elapsed + (r && !paused ? Math.max(0, Math.round((now - then.current) / 1000)) : 0),
    };
    then.current = now;
    const data: Archive = {
      previous: archive.previous,
      version: 2,
      meta,
      slots: { ...archive.slots, [mode]: record },
      checkpoint:
        mode === 'campaign' && record.phase === 'intro' && !record.winter?.detour && !record.cinema
          ? record
          : archive.checkpoint,
    };
    persist(data);
  }
  function persist(data: Archive) {
    if (changed) return;
    if (!blocked) {
      const result = saveArchive(data, saved.current);
      if (result.status === 'changed') {
        conflict(true);
        return;
      }
      if (result.status === 'saved') saved.current = result.source;
      error(result.status === 'failed');
    }
    save(data);
  }
  if (changed)
    return (
      <main className={s.root} data-phase="conflict">
        <section className={s.conflict} aria-labelledby="roost-changed" role="alert">
          <BookOpen size={37} />
          <h1 id="roost-changed">Save changed</h1>
          <p>
            Another tab changed or cleared your runs. This tab has stopped saving to protect the latest
            progress.
          </p>
          {failed && <p>Unsaved moves in this tab will be lost when you load the latest save.</p>}
          <button className={s.gold} onClick={props.reload}>
            Load latest save
          </button>
          <button onClick={props.onMenu}>Back to park</button>
        </section>
      </main>
    );
  if (short)
    return (
      <Suspense fallback={null}>
        <Short {...props} onMenu={() => legacy(false)} />
      </Suspense>
    );
  const node = r ? stop(r) : null;
  const liveId = r?.squad.find((u) => u.id === focus)?.id ?? r?.squad[1].id ?? '';
  function back() {
    if (open) inventory(false);
    else if (inside) {
      if (r) commit(r);
      enterRun(false);
    } else props.onMenu();
  }
  const art = {
    ...districtStyle(d),
    '--accent': [
      '#ffce72',
      '#69eee1',
      '#ffc782',
      '#f69bff',
      '#baa7ff',
      '#ff927c',
      '#a7ffc4',
      '#8ae6ff',
      '#cdabff',
      '#ffdf85',
    ][d],
  } as CSSProperties;
  const zone = districts[d];
  if (cinematic && (r || replay)) {
    const finish = (reading?: string) => {
      if (replay) watch(undefined);
      else if (r) commit(...advanceScene(r, archive.meta, reading));
    };
    return (
      <main ref={root} className={s.root} style={art} data-phase={replay ? 'replay' : phase}>
        <Suspense fallback={<div className={s.wait}>Preparing the scene…</div>}>
          <Cinema
            key={cinematic}
            scene={cinematic}
            sequence={replay?.sequence}
            hero={replay?.hero ?? r?.hero ?? 0}
            paused={paused}
            beat={replay?.beat ?? r?.cinema?.beat ?? 0}
            onBeat={(beat) => {
              if (replay) watch({ ...replay, beat });
              else if (r) commit({ ...r, cinema: { index: r.cinema?.index ?? 0, beat } });
            }}
            history={replay ? undefined : archive.meta.seen ?? []}
            onDone={finish}
            onExit={replay ? finish : back}
          />
        </Suspense>
      </main>
    );
  }
  return (
    <main ref={root} className={s.root} style={art} data-phase={phase ?? 'hub'}>
      {pickup && <SigilBadge ids={[pickup.id]} claim key={pickup.n} calm={props.settings.reduceMotion} />}
      <header className={s.header}>
        <button onClick={back} aria-label={inside ? 'Run menu' : 'Park'}>
          <ArrowLeft />
          <span>{inside ? 'Runs' : 'Park'}</span>
        </button>
        <strong>{r ? zone[0] : import.meta.env.VITE_ROOST_BETA === '1' ? 'Playtest' : 'Pigeon Chess'}</strong>
        {r ? (
          <>
            <span>
              <Heart fill="currentColor" />
              {r.life}
            </span>
            <span>
              <Wheat />
              {r.crumbs}
            </span>
            <button onClick={() => inventory(true)} aria-label="Your flock">
              <Backpack />
              <span>Flock</span>
              {r.squad.some(canUpgrade) && <b>✦</b>}
            </button>
          </>
        ) : (
          <span>
            <Feather />
            {archive.meta.feathers}
          </span>
        )}
        {!r && (
          <button aria-label="Journal" onClick={openJournal}>
            <BookOpen />
            <span>Journal</span>
          </button>
        )}
        <button aria-label="Settings" onClick={props.onSettings}>
          <Settings />
        </button>
      </header>
      {failed && (
        <aside className={s.alert}>Storage is full or unavailable. This run is only in memory.</aside>
      )}
      {cover && (
        <Theatre cover={cover} settings={props.settings} pause={pauseForPractice} close={() => display(undefined)} />
      )}
      {journal && (
        <Suspense fallback={null}>
          <Journal
            onOpen={display}
            archive={archive}
            settings={props.settings}
            pause={pauseForPractice}
            volatile={failed}
            mark={(washBook) => persist({ ...archive, meta: { ...archive.meta, laundry: true, washBook } })}
            apply={
              blocked
                ? undefined
                : (next) => {
                    const result = saveArchive(next, saved.current);
                    if (result.status === 'changed') conflict(true);
                    if (result.status !== 'saved') return false;
                    saved.current = result.source;
                    props.reload();
                    return true;
                  }
            }
            meta={archive.meta}
            r={archive.slots.campaign}
            close={() => read(false)}
            films={films}
            play={(movie, back) => {
              filmList(back);
              watch({ ...movie, beat: 0 });
            }}
          />
        </Suspense>
      )}
      {!r || !node ? (
        <Library
          onJournal={openJournal}
          slots={archive.slots}
          meta={archive.meta}
          onStart={(x) => {
            if (x !== archive.slots[mode]) commit(x);
            else if (!blocked && archiveChanged(saved.current)) {
              conflict(true);
              return;
            } else then.current = Date.now();
            enterRun(true);
            if (x.phase !== 'map') roostCue('travel');
          }}
          classic={props.onClassic}
          short={() => legacy(true)}
          mode={mode}
          choose={choose}
        />
      ) : phase === 'decision' ? (
        <Decisions r={r} meta={archive.meta} commit={commit} />
      ) : phase === 'draft' ? (
        <DraftHand r={r} commit={commit} settings={props.settings} pauseForPractice={pauseForPractice} />
      ) : phase === 'fight' ? (
        <Combat r={r} paused={paused} settings={props.settings} meta={archive.meta} commit={commit} />
      ) : phase === 'intro' || phase === 'duel' || phase === 'ending' ? (
        <Scene
          key={phase + d}
          r={r}
          onNext={() => {
            playClick();
            commit(phase === 'intro' ? { ...r, phase: 'map' } : phase === 'duel' ? launch(r) : journey(r));
          }}
        />
      ) : phase === 'map' ? (
        <Expedition r={r} commit={commit} inspect={inspect} inventory={inventory} />
      ) : phase === 'loot' || phase === 'shop' ? (
        <Aftermath
          onOpen={display}
          calm={props.settings.reduceMotion}
          key={node.id + phase}
          r={r}
          meta={archive.meta}
          focus={liveId}
          inspect={inspect}
          inventory={() => inventory(true)}
          commit={commit}
        />
      ) : (phase === 'lost' || phase === 'defeated') && r.battle ? (
        <Suspense fallback={<div className={s.market}>Reviewing the table…</div>}>
          <FlightReview
            run={r} settings={props.settings} paused={paused} commit={commit} back={back}
            restart={r.mode === 'campaign' && phase === 'defeated' && !r.difficulty && archive.checkpoint
              ? () => commit(archive.checkpoint!) : undefined}
          />
        </Suspense>
      ) : (
        <div className={s.market}>
          <div className={s.brand}>
            <small>
              {modes[r.mode][0]} · {time(r.elapsed)} · {r.wins} wins
            </small>
            <h1>{phase === 'victory' ? r.mode === 'campaign' ? ending(r) : 'Victory' : 'Run over'}</h1>
          </div>
          {phase === 'victory' && <Epilogue r={r} />}
          <div className={s.panel}>
            <small>{r.receipt || zone[0]}</small>
            {r.battle && <p>{r.battle.progress} · {r.battle.kills} taken</p>}
            {r.battle && <Recap b={r.battle} inline />}
            <button onClick={back}>Run menu</button>
          </div>
        </div>
      )}
      {open && r && <Flock settings={props.settings} r={r} meta={archive.meta} set={commit} close={() => inventory(false)} />}
    </main>
  );
}
