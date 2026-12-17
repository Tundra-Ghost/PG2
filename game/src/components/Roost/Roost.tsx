import { DraftHand } from './DraftHand';
import { Recap } from './Recap';
import { playSigils } from './SigilAudio';
import { SigilBadge } from './SigilBadge';
import { sigils, type Sigil } from './sigils';
import { lazy, Suspense, useEffect, useRef, useState, type CSSProperties } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Backpack,
  BookOpen,
  Feather,
  Heart,
  Settings,
  Skull,
  Wheat,
} from 'lucide-react';
import { useClaimSettingsCorner } from '../SettingsGear/SettingsGear';
import type { AppSettings } from '../../settings';
import { setMusic, menuTrackFor } from '../../music';
import { playCardFlip, playClick } from '../../sound';
import { roostMusic, roostCue } from './audio';
import {
  note,
  trade,
  canUpgrade,
  deals,
  district,
  ending,
  enter,
  finale,
  journey,
  launch,
  next,
  route,
  stop,
  type Meta,
  type Mode,
  type Run,
} from './campaign';
import { heroes, districts, stops, goals, modes } from './lore';
import type { Goal } from './types';
import { Treasure } from './Treasure';
import { Performance, Portrait } from './Cast';
import { Library, Flock, glyph, time } from './Library';
import RouteMap from './RouteMap';
import { Combat } from './Combat';
import s from './Roost.module.css';
const Short = lazy(() => import('../Rush/Rush'));
import { Epilogue } from './Epilogue';
import { Decisions } from './Decisions';
import { districtStyle } from './ArenaArt';
import { advanceScene, sequence } from './Chapter';
import { loadArchive, saveArchive, type Archive } from './archive';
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
  const [{ archive: initial, blocked }] = useState(loadArchive);
  const [archive, save] = useState(initial);
  const [journal, read] = useState(false);
  const [films, filmList] = useState(false);
  function openJournal() {
    filmList(false);
    read(true);
  }
  const [replay, watch] = useState<{ scene: string; hero: number; beat: number }>();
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
  const paused = (journal && !replay) || open || props.paused || !visible;
  const phase = r?.phase === 'fight' && r.draft ? 'draft' : r?.phase;
  const boss = r?.battle?.spec.goal === 'boss' || phase === 'duel';
  const chaos =
    phase === 'fight' && r?.battle
      ? r.battle.fx.some((f) => f.type === 'mayhem')
        ? 100
        : r.battle.meter
      : 0;
  useEffect(() => {
    function change() {
      show(!document.hidden);
      then.current = Date.now();
    }
    document.addEventListener('visibilitychange', change);
    return () => document.removeEventListener('visibilitychange', change);
  }, []);
  useEffect(() => {
    if (!short && !cinematic) roostMusic(d, boss, chaos, r?.hero, paused);
  }, [short, d, boss, chaos, r?.hero, paused, cinematic]);
  useEffect(() => () => setMusic(menuTrackFor(new Date().getHours())), []);
  useEffect(() => {
    root.current?.scrollTo(0, 0);
    if (phase === 'duel') roostCue('boss');
    if (phase === 'map') roostCue('travel');
  }, [phase, r?.step]);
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
      version: 2,
      meta,
      slots: { ...archive.slots, [mode]: record },
      checkpoint:
        mode === 'campaign' && record.phase === 'intro' && !record.winter?.detour && !record.cinema
          ? record
          : archive.checkpoint,
    };
    save(data);
    error(blocked || !saveArchive(data));
  }
  if (short)
    return (
      <Suspense fallback={null}>
        <Short {...props} onMenu={() => legacy(false)} />
      </Suspense>
    );
  const node = r ? stop(r) : null;
  const shop = node && node.kind in stops ? stops[node.kind as keyof typeof stops] : null;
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
    const finish = () => {
      if (replay) watch(undefined);
      else if (r) commit(...advanceScene(r, archive.meta));
    };
    return (
      <main ref={root} className={s.root} style={art} data-phase={replay ? 'replay' : phase}>
        <Suspense fallback={<div className={s.wait}>Preparing the scene…</div>}>
          <Cinema
            key={cinematic}
            scene={cinematic}
            hero={replay?.hero ?? r?.hero ?? 0}
            paused={paused}
            beat={replay?.beat ?? r?.cinema?.beat ?? 0}
            onBeat={(beat) => {
              if (replay) watch({ ...replay, beat });
              else if (r) commit({ ...r, cinema: { index: r.cinema?.index ?? 0, beat } });
            }}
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
      {journal && (
        <Suspense fallback={null}>
          <Journal
            meta={archive.meta}
            r={archive.slots.campaign}
            close={() => read(false)}
            films={films}
            play={(scene, hero) => {
              filmList(true);
              watch({ scene, hero, beat: 0 });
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
            commit(x);
            enterRun(true);
            roostCue('travel');
          }}
          classic={props.onClassic}
          short={() => legacy(true)}
          mode={mode}
          choose={choose}
        />
      ) : phase === 'decision' ? (
        <Decisions r={r} meta={archive.meta} commit={commit} />
      ) : phase === 'draft' ? (
        <DraftHand r={r} commit={commit} />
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
        <section className={s.explore}>
          <div className={s.map}>
            <RouteMap
              rows={route(r)}
              current={r.step}
              path={r.path}
              selected={r.choice}
              onSelect={(choice) => {
                playClick();
                commit({ ...r, choice });
              }}
              district={d}
            />
          </div>
          <div className={s.panel}>
            <div className={s.landscape}>
              <div className={s.rival}>
                <Portrait id={d + 8} />
              </div>
            </div>
            <small>
              {r.winter?.detour
                ? 'Secret district'
                : r.mode === 'campaign'
                  ? 'District ' + (r.chapter + 1) + ' / 6'
                  : modes[r.mode][0]}{' '}
              · {r.wins} wins
            </small>
            <h2>{node.title}</h2>
            <p>
              {node.event !== undefined
                ? note(r)
                : node.fugitive
                  ? 'A secret bounty. Hit the teleporting thief three times to unlock moonstone pieces.'
                  : shop
                    ? shop[1]
                    : node.kind === 'boss'
                      ? zone[2]
                      : goals[node.kind as Goal][1]}
            </p>
            {node.event === undefined && note(r) && <p className={s.forecast}>{note(r)}</p>}
            {node.elite && (
              <strong>
                <Skull size={17} /> Elite guard · +18 crumbs
              </strong>
            )}
            {!shop && (
              <label className={s.bet}>
                <input
                  type="checkbox"
                  checked={r.wager}
                  onChange={(e) => commit({ ...r, wager: e.target.checked })}
                />
                Double payout for a flawless win. Otherwise lose half your crumbs.
              </label>
            )}
            <button
              className={s.gold}
              onClick={() => {
                inspect('');
                playCardFlip();
                const arrival = enter(r);
                commit(arrival.phase === 'duel' && d >= 8 ? launch(arrival) : arrival);
              }}
            >
              {shop ? 'Visit' : node.kind === 'boss' ? 'Face the boss' : 'Start battle'}
              <ArrowRight size={18} />
            </button>
            <button className={s.pieces} aria-label="Manage flock" onClick={() => inventory(true)}>
              {r.squad.map((u) => (
                <span key={u.id} data-ready={canUpgrade(u)} data-rest={r.injured.includes(u.id)}>
                  {glyph[u.kind]}
                </span>
              ))}
            </button>
            <small>{r.squad.some(canUpgrade) ? '✦ Upgrade ready' : 'Choose a stop on the map'}</small>
          </div>
        </section>
      ) : phase === 'loot' || phase === 'shop' ? (
        <section className={s.market}>
          <div className={s.brand}>
            <small>{phase === 'loot' ? 'Victory · Choose one reward' : zone[0]}</small>
            <h1>{phase === 'loot' ? 'Table freed' : node.title}</h1>
          </div>
          {r.receipt && (
            <p className={s.receipt} aria-live="polite">
              {r.receipt}
            </p>
          )}
          {phase === 'shop' && note(r) && <p className={s.receipt}>{note(r)}</p>}
          {phase === 'loot' && r.battle && <Recap b={r.battle} inline />}
          {phase === 'shop' && ['nest', 'statue', 'alley'].includes(node.kind) && (
            <div className={s.chips}>
              {r.squad.map((p) => (
                <button key={p.id} aria-pressed={liveId === p.id} onClick={() => inspect(p.id)}>
                  {glyph[p.kind]} {p.kind} · {p.xp} XP
                </button>
              ))}
            </div>
          )}
          <div className={s.rewards}>
            {deals(r, liveId).map((deal, i) => {
              return (
                <button
                  key={deal.id}
                  disabled={!!deal.blocked || deal.cost > r.crumbs}
                  onClick={() => {
                    if (!(deal.id in sigils) || deal.id === 'train') roostCue('buy');
                    commit(...trade(r, archive.meta, liveId, deal.id));
                  }}
                >
                  <Treasure id={deal.id} />
                  <strong>{deal.title}</strong>
                  <p>{deal.desc}</p>
                  <small>
                    {deal.blocked ||
                      (deal.cost
                        ? deal.cost + ' crumbs'
                        : phase === 'loot'
                          ? 'Claim'
                          : deal.id === 'trade'
                            ? 'Sacrifice'
                            : 'Free')}
                  </small>
                </button>
              );
            })}
          </div>
          <div className={s.row}>
            <button onClick={() => inventory(true)}>
              {r.squad.some(canUpgrade) ? '✦ Upgrade a piece' : 'Review flock'}
            </button>
            <button onClick={() => commit(next(r))}>
              {phase === 'loot' ? 'Skip reward' : 'Leave'}
              <ArrowRight size={16} />
            </button>
          </div>
        </section>
      ) : (
        <div className={s.market}>
          <div className={s.brand}>
            <small>
              {modes[r.mode][0]} · {time(r.elapsed)} · {r.wins} wins
            </small>
            <h1>
              {phase === 'victory'
                ? r.mode === 'campaign'
                  ? ending(r)
                  : 'Victory'
                : phase === 'lost'
                  ? 'Table lost'
                  : 'Run over'}
            </h1>
          </div>
          {phase === 'victory' && <Epilogue r={r} />}
          <div className={s.panel}>
            <small>{r.receipt || zone[0]}</small>
            {r.battle && (
              <p>
                {r.battle.progress} · {r.battle.kills} taken
              </p>
            )}
            {r.battle && <Recap b={r.battle} inline />}
            {phase === 'lost' ? (
              <>
                <p>{r.life} lives left. Retry this fight or choose a different route.</p>
                <button className={s.gold} onClick={() => commit(launch(r))}>
                  Retry
                </button>
                <button onClick={() => commit({ ...r, phase: 'map', battle: undefined, wager: false })}>
                  Change route
                </button>
              </>
            ) : (
              <>
                {r.mode === 'campaign' && phase === 'defeated' && !r.difficulty && archive.checkpoint && (
                  <button className={s.gold} onClick={() => commit(archive.checkpoint!)}>
                    Restart district
                  </button>
                )}
                <button onClick={back}>Run menu</button>
              </>
            )}
          </div>
        </div>
      )}
      {open && r && <Flock r={r} meta={archive.meta} set={commit} close={() => inventory(false)} />}
    </main>
  );
}
