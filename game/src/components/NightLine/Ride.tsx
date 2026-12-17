import { saveReplay, replayStop } from './waybill';
import {
  useState,
  useEffect,
  useRef,
  useLayoutEffect,
  type MutableRefObject,
  type CSSProperties,
} from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, ArrowRight, Check, Ticket, TrainFront } from 'lucide-react';
import { useModalSheet } from '../../a11y/useModalSheet';
import { loadSettings } from '../../settings';
import { menuTrackFor, setMusic } from '../../music';
import { playRail } from '../../sfx';
import { playPageTurn } from '../../sound';
import { roostMusic } from '../Roost/audio';
import { blank, type Run } from '../Roost/campaign';
import { districtStyle } from '../Roost/ArenaArt';
import { Performance } from '../Roost/Cast';
import { defeatReason, lossSummary } from '../Roost/scouting';
import { DraftHand } from '../Roost/DraftHand';
import { Combat } from '../Roost/Combat';
import { discover, isTemporary, useFinds } from './finds';
import { departure, line, type StationIndex } from './service';
import r from '../Roost/Roost.module.css';
import s from './Ride.module.css';

const scenes = [
  [
    [
      5,
      'The Magpie',
      'I used to steal shiny things. One night I stole a little pigeon out of a cage. She fit in my mailbag.',
    ],
    [0, 'Pip', 'The ticket in the park. You left it for her.'],
    [
      5,
      'The Magpie',
      'I left it for anyone who could get this line running again. Keep the platform light on. The others will find it.',
    ],
  ],
  [
    [9, 'The Rat Regent', 'Single fare. One passenger. No exceptions.'],
    [
      5,
      'The Magpie',
      'Those were your words that night. I flew along the tracks until the blood froze on my wings.',
    ],
    [0, 'Pip', 'Then I’ll walk. Let’s see you collect a fare for that.'],
  ],
  [
    [
      16,
      'Keeper Moss',
      'Every year a magpie rides past my window. Every year she calls for a bird with no name.',
    ],
    [5, 'The Magpie', 'She had a white feather under her left wing. She was afraid of the dark.'],
    [
      16,
      'Keeper Moss',
      'She learned to keep the lights on. Beat me at my own table and I’ll show you who she became.',
    ],
  ],
] as const;
const finale = [
  [
    16,
    'Keeper Moss',
    'The first word I ever read was on your bag. MOSS STREET. So that’s the name I wrote on the back.',
  ],
  [5, 'The Magpie', 'I kept a space for you by the window. All these years.'],
  [
    16,
    'Keeper Moss',
    'I know. I could see it each time the train went by. But who was going to wait here for the next bird?',
  ],
] as const;
const curtain = {
  east: [
    16,
    'Keeper Moss',
    'Two seats. One by the window, one on the aisle. Pip, keep the lamp burning for me.',
  ],
  west: [
    5,
    'The Magpie',
    'Leave my seat empty. From now on, the first thing a lost bird sees will be two faces in the window.',
  ],
} as const;

type Scene = 'story' | 'table' | 'lost' | 'end' | 'east' | 'west';
export default function Ride({
  exit,
  back,
}: {
  exit: () => void;
  back: MutableRefObject<(() => void) | undefined>;
}) {
  const finds = useFinds();
  const [resume] = useState(() => (finds.has('conductor') ? replayStop() : undefined));
  const [index, at] = useState<StationIndex>(
    resume ?? (finds.has('guard') ? 2 : finds.has('crossing') ? 1 : 0),
  );
  const [scene, cut] = useState<Scene>(resume === undefined && finds.has('conductor') ? 'end' : 'story');
  const [beat, cue] = useState(0);
  const [settings] = useState(loadSettings);
  const [meta] = useState(blank);
  const [trial, play] = useState<Run>();
  const [confirm, ask] = useState(false);
  const [practice, visit] = useState(false);
  const run = scene === 'table' && trial;
  const [hidden, cover] = useState(document.hidden);
  const close = () => (run ? ask(!confirm) : exit());
  useLayoutEffect(() => {
    if (run) back.current = () => ask((shown) => !shown);
    return () => {
      back.current = undefined;
    };
  }, [back, !!run]);
  const panel = useModalSheet<HTMLDivElement>(!practice && !confirm, close);
  const service = line[index];
  const phase = run ? (run.draft ? 'draft' : 'fight') : 'passage';
  const chaos = run ? run.battle!.meter : 0;
  const won = scene === 'end' || scene === 'east' || scene === 'west';
  const closing = scene === 'east' || scene === 'west';
  const district = won ? 1 : service.district;
  const act = scene === 'end' ? finale : scenes[index];
  const [id, speaker, text] = closing ? curtain[scene] : act[beat];
  const last = beat === act.length - 1;
  const paused = hidden || confirm || practice;
  const scroll = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const update = () => cover(document.hidden);
    document.addEventListener('visibilitychange', update);
    return () => document.removeEventListener('visibilitychange', update);
  }, []);
  useEffect(() => {
    roostMusic(district, !!run && index === 2, chaos, 0, paused);
  }, [district, phase, index, chaos, paused]);
  useEffect(() => () => setMusic(menuTrackFor(new Date().getHours())), []);
  useEffect(() => {
    if (panel.current) panel.current.scrollTop = 0;
    if (scroll.current) scroll.current.scrollTop = 0;
  }, [phase, scene, index, panel]);
  function start() {
    playRail('train', index + 2);
    play(departure(index));
    cut('table');
    cue(0);
  }
  function again(next: StationIndex) {
    playPageTurn();
    if (finds.has('conductor')) saveReplay(next);
    at(next);
    cue(0);
    cut('story');
    play(undefined);
  }
  function ending(direction: 'east' | 'west') {
    discover(direction);
    cue(0);
    cut(direction);
    playRail('train', direction === 'east' ? 4 : 2);
  }
  const frame = (
    <div
      ref={panel}
      role="dialog"
      aria-modal="true"
      aria-label="The last local"
      className={r.root + ' ' + s.ride}
      data-phase={phase}
      style={{ ...districtStyle(district), '--accent': '#98f0e8' } as CSSProperties}
    >
      <header className={r.header}>
        <button onClick={close} aria-label="Leave train">
          <ArrowLeft />
        </button>
        <strong>{won ? 'Return service' : service.name}</strong>
        <span>
          <Ticket aria-hidden /> {won ? '00' : index + 1 + ' / 3'}
        </span>
      </header>
      {run ? (
        run.draft ? (
          <DraftHand
            r={run}
            settings={settings}
            commit={play}
            pauseForPractice={() => {
              visit(true);
              return () => visit(false);
            }}
          />
        ) : (
          <Combat
            r={run}
            settings={settings}
            meta={meta}
            paused={paused}
            commit={(next) => {
              if (next.battle?.phase === 'won') {
                discover(service.id);
                if (index === 2) saveReplay(null);
                else if (finds.has('conductor')) saveReplay(index === 0 ? 1 : 2);
              }
              play(next);
            }}
            onFinish={(b) => {
              cue(0);
              if (b.phase === 'won') {
                discover(service.id);
                if (index === 2) cut('end');
                else again(index === 0 ? 1 : 2);
              } else cut('lost');
            }}
          />
        )
      ) : (
        <div className={s.aisle} ref={scroll}>
          <div className={s.scene} key={scene + '-' + index + '-' + beat}>
            <div className={s.window}>
              <div className={s.city} aria-hidden="true">
                {Array.from({ length: 24 }, (_, i) => (
                  <i key={i} style={{ height: 25 + ((i * 43) % 68) + '%' }} />
                ))}
              </div>
              <div className={s.bird}>
                <Performance id={scene === 'lost' ? 0 : id} speaking={scene !== 'lost' && !hidden} />
              </div>
              <strong className={s.plate}>{scene === 'lost' ? 'Pip' : speaker}</strong>
            </div>
            <section>
              <small>NO. 00 · {won ? 'End of the line' : 'Stop 0' + (index + 1)}</small>
              {scene === 'lost' && trial?.battle ? (
                <>
                  <h2>Missed connection</h2>
                  <p>
                    {trial.battle.turn > trial.battle.limit ||
                    !trial.battle.units.some((u) => u.id === trial.battle!.leader)
                      ? defeatReason(trial.battle)
                      : 'The train left without you.'}
                  </p>
                  {lossSummary(trial.battle) && <p>{lossSummary(trial.battle)}</p>}
                  <p className={s.call}>{service.call}</p>
                  <button className={r.gold} onClick={start}>
                    Retry this stop
                  </button>
                  <button onClick={exit}>Leave train</button>
                </>
              ) : (
                <>
                  <h2>{closing ? 'A window seat' : won ? 'Moss Street' : service.name}</h2>
                  <p aria-live="polite">{text}</p>
                  {closing ? (
                    <>
                      <p className={s.call}>
                        You earned a signal lamp for the park table. Find it in Lost &amp; Found.
                      </p>
                      <button className={r.gold} onClick={exit}>
                        Leave the train
                      </button>
                      <button onClick={() => again(0)}>Ride again</button>
                    </>
                  ) : !last ? (
                    <>
                      <button
                        className={r.gold}
                        onClick={() => {
                          playPageTurn();
                          cue(beat + 1);
                        }}
                      >
                        Next <ArrowRight size={18} />
                      </button>
                      <button onClick={() => cue(act.length - 1)}>Skip scene</button>
                    </>
                  ) : scene === 'end' ? (
                    <>
                      <button className={r.gold} onClick={() => ending('east')}>
                        Take Moss home
                      </button>
                      <button onClick={() => ending('west')}>Stay at the station</button>
                    </>
                  ) : (
                    <>
                      <p className={s.call}>{service.call}</p>
                      <button className={r.gold} onClick={start}>
                        <TrainFront size={18} />
                        Draft for this stop
                      </button>
                    </>
                  )}
                </>
              )}
            </section>
          </div>
          <footer>
            {line.map((station, i) => (
              <span data-lit={i === index || finds.has(station.id) || undefined} key={station.id}>
                {finds.has(station.id) && <Check size={15} />}
                {station.name}
              </span>
            ))}
          </footer>
          <div className={s.notice}>
            Free retries · {isTemporary() ? 'Progress lasts for this visit' : 'Saved after each stop'} ·
            Campaign untouched
          </div>
        </div>
      )}
      {confirm && <Leave stay={() => ask(false)} exit={exit} />}
    </div>
  );
  return createPortal(frame, document.body);
}
function Leave({ stay, exit }: { stay: () => void; exit: () => void }) {
  const ref = useModalSheet<HTMLDivElement>(true, stay);
  return (
    <div className={s.confirm}>
      <div role="dialog" aria-modal="true" aria-labelledby="train-leave" ref={ref}>
        <h2 id="train-leave">Get off here?</h2>
        <p>Leaving restarts this stop. Earlier stops stay complete.</p>
        <button className={r.gold} onClick={stay}>
          Keep playing
        </button>
        <button onClick={exit}>Leave this stop</button>
      </div>
    </div>
  );
}
