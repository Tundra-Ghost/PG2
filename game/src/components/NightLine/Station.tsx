import { useState } from 'react';
import { Bird, Camera, Check, Crown, Flame, Moon, Mountain, Sun, TrainFront, X } from 'lucide-react';
import { useModalSheet } from '../../a11y/useModalSheet';
import { playRail } from '../../sfx';
import { playPageTurn } from '../../sound';
import { useFinds, isTemporary } from './finds';
import { exposures, develop } from './exposures';
import { LastPost } from './LastPost';
import Courier from './Courier';
import { readRoute, replayStop } from './waybill';
import Switchyard from './Switchyard';
import s from './Night.module.css';
import type { Subject } from '../ParkMenu/ParkLens';

type Props = { board: () => void; exit: () => void; camera: () => void; ready: boolean };
const subjects = ['Courier', 'Table', 'Crown'];
const skies = ['Sunrise', 'Nightfall', 'Autumn'];

function Darkroom() {
  const [subject, setSubject] = useState<Subject>(0);
  const [sky, setSky] = useState(0);
  const [report, say] = useState('');
  function print() {
    const image = develop(subject, sky);
    playRail(image ? 'relay' : 'point', sky);
    say(image ? image.title + ' recovered.' : 'Nothing new on the glass.');
  }
  return (
    <div className={s.darkroom}>
      <p>Make a rubbing of the old glass plates here.</p>
      <div>
        <button onClick={() => setSubject(subject === 0 ? 1 : subject === 1 ? -1 : 0)}>
          {subjects[subject + 1]}
        </button>
        <button onClick={() => setSky((sky + 1) % 3)}>{skies[sky]}</button>
        <button onClick={print}>Print</button>
      </div>
      <p role="status">{report}</p>
    </div>
  );
}

export default function Station({ board, exit, camera, ready }: Props) {
  const finds = useFinds();
  const panel = useModalSheet(true, exit);
  const ticket = finds.has('ticket');
  const replay = finds.has('conductor') ? replayStop() : undefined;
  const arrived = finds.has('east') || finds.has('west');
  const full = exposures.every(({ id }) => finds.has(id));
  const [page, select] = useState<'glass' | 'signal' | 'mail' | 'courier' | 'collection'>(
    !ticket ? 'collection' : finds.has('signal') ? 'mail' : 'glass',
  );
  const [hint, showHint] = useState(false);
  const [printing, setPrinting] = useState(false);
  const to = (where: typeof page) => {
    select(where);
    playPageTurn();
  };
  const media = exposures.map((plate, i) => {
    const Icon = [Mountain, Bird, Crown][i];
    const Weather = [Moon, Flame, Sun][i];
    const done = finds.has(plate.id);
    return (
      <li key={plate.id} data-developed={done || undefined}>
        <div style={{ color: plate.tint }} aria-hidden="true">
          {done || hint ? (
            <>
              <Icon size={24} />
              <Weather size={17} />
            </>
          ) : (
            <span>{['I', 'II', 'III'][i]}</span>
          )}
        </div>
        <section>
          <h4 style={{ color: plate.tint }}>
            {plate.title}
            {done && <Check aria-label="Developed" size={16} />}
          </h4>
          <p>
            {done
              ? plate.letter
              : hint
                ? subjects[plate.subject + 1] + ' at ' + skies[plate.sky]
                : plate.clue}
          </p>
        </section>
      </li>
    );
  });
  return (
    <div className={s.veil} onClick={exit}>
      <section
        ref={panel}
        className={s.case}
        role="dialog"
        aria-modal="true"
        aria-labelledby="station-label"
        onClick={(e) => e.stopPropagation()}
      >
        <header>
          <div>
            <small>Municipal transit · 00</small>
            <h2 id="station-label">Lost &amp; Found</h2>
          </div>
          <button type="button" onClick={exit} aria-label="Close Lost & Found">
            <X />
          </button>
        </header>
        {ticket && (
          <nav aria-label="Lost and found">
            <button aria-pressed={page === 'glass'} onClick={() => to('glass')}>
              Ticket
            </button>
            {full && (
              <button aria-pressed={page === 'signal'} onClick={() => to('signal')}>
                Signal
              </button>
            )}
            {finds.has('signal') && (
              <button aria-pressed={page === 'mail' || page === 'courier'} onClick={() => to('mail')}>
                Mail
              </button>
            )}
            <button aria-pressed={page === 'collection'} onClick={() => to('collection')}>
              Relics
            </button>
          </nav>
        )}
        <div className={s.body} key={page}>
          {page === 'glass' && (
            <div className={s.negative}>
              <div className={s.transfer}>
                <TrainFront size={31} strokeWidth={1.6} />
                <div>
                  <small>Single journey</small>
                  <h3>The Last Local</h3>
                </div>
                <b>00</b>
              </div>
              <p>
                {full
                  ? 'Three exposures. One letter. The return address has been scratched out.'
                  : 'Three images lost to the light. Find them with the park camera. No need to save the photos.'}
              </p>
              <ol className={s.plates}>{media}</ol>
              {finds.has('mail') && !finds.has('fare') && (
                <p className={s.stub}>Fare XIII · Rule the Roost → Legacy. Turn over the dealer’s ticket at the five seats.</p>
              )}
              {full ? (
                <button className={s.action} onClick={() => to('signal')}>
                  {finds.has('signal') ? 'Visit the circuit' : 'Trace the line'}
                </button>
              ) : (
                <>
                  {ready && (
                    <button className={s.action} onClick={camera}>
                      <Camera size={18} />
                      Open park camera
                    </button>
                  )}
                  <div className={s.assist}>
                    <button onClick={() => showHint(!hint)}>{hint ? 'Read riddles' : 'Show hints'}</button>
                    {ready && (
                      <button onClick={() => setPrinting(!printing)}>
                        {printing ? 'Put away plates' : 'Use glass plates'}
                      </button>
                    )}
                  </div>
                  {(!ready || printing) && <Darkroom />}
                </>
              )}
            </div>
          )}
          {page === 'signal' && <Switchyard next={() => to('mail')} />}
          {page === 'courier' && <Courier back={() => to('mail')} />}
          {page === 'mail' && (
            <div className={s.negative}>
              {arrived ? (
                <LastPost east={finds.has('east')} west={finds.has('west')} exit={exit} />
              ) : (
                <div className={s.letter}>
                  <small>Dead letter office · Platform 00</small>
                  <h3>To the night porter</h3>
                  <p>The little one is still on the platform. She thinks I left without her.</p>
                  <p>
                    I flew back along the tracks, but they’d taken the station off the map. I’ve ridden the
                    same line every night since.
                  </p>
                  <p>Please light the return signal. Ask the conductor who rode for free.</p>
                  <p>— The courier</p>
                </div>
              )}
              {!arrived && finds.has('mail') && (
                <p>
                  {finds.has('fare')
                    ? 'Paid in full. A platform opens under the park.'
                    : 'The fare is THIRTEEN. In Rule the Roost → Legacy, wake the five paper birds. Turn the dealer’s ticket over there.'}
                </p>
              )}
              {finds.has('fare') && (
                <button className={s.action} onClick={board}>
                  <TrainFront size={18} />
                  {replay !== undefined
                    ? 'Restart stop ' + (replay + 1)
                    : arrived
                      ? 'Revisit the ending'
                      : 'Board the last local'}
                </button>
              )}
              <button className={s.action} onClick={() => to('courier')}>
                {readRoute().length > 1
                  ? 'Resume delivery'
                  : finds.has('mail')
                    ? 'Replay the route'
                    : 'Follow the courier'}
              </button>
            </div>
          )}
          {page === 'collection' && (
            <div className={s.relics}>
              {finds.has('east') && (
                <article>
                  <h3>The amber lamp</h3>
                  <p>Pip keeps watch at the park table. On a clear night the light reaches Moss Street.</p>
                </article>
              )}
              {finds.has('west') && (
                <article>
                  <h3>The blue lamp</h3>
                  <p>A signal for the last bird out. Find it on the park table by the crown.</p>
                </article>
              )}
              {ticket && (
                <article>
                  <h3>Brass transfer</h3>
                  <p>A one-way ticket that keeps coming back.</p>
                </article>
              )}
              {!ticket &&
                exposures
                  .filter((plate) => finds.has(plate.id))
                  .map((plate) => (
                    <article key={plate.id}>
                      <h3>{plate.title} negative</h3>
                      <p>{plate.letter}</p>
                    </article>
                  ))}
              {finds.has('aerial') && (
                <article>
                  <h3>Brass aerial</h3>
                  <p>Seventeen roofs, all listening. Sometimes the city answers back.</p>
                </article>
              )}
              {finds.has('extra') && (
                <article>
                  <h3>Midnight edition</h3>
                  <p>The courier has ink on both feet. Tomorrow’s news is still wet.</p>
                </article>
              )}
              {finds.has('cabinet') && (
                <article>
                  <h3>Clockwork feather</h3>
                  <p>The pawnbroker waited years for a customer with pockets.</p>
                </article>
              )}
              {finds.has('nightline') && (
                <article>
                  <h3>Five paper birds</h3>
                  <p>The dealer’s ticket reads “At midnight the lens sees what the eye forgets.”</p>
                </article>
              )}
              {finds.has('encore') && (
                <article>
                  <h3>Chalk dust</h3>
                  <p>Five lessons and an encore. The coach knew the tune all along.</p>
                </article>
              )}
              {finds.has('fare') && (
                <article>
                  <h3>Four punches</h3>
                  <p>Thirteen in brass. The ink never dries.</p>
                </article>
              )}
              {finds.has('signal') && (
                <article>
                  <h3>Switch key</h3>
                  <p>Cast from the bells of three closed stations.</p>
                </article>
              )}
              {!ticket && <p>In the park after dark, something hangs from the table.</p>}
            </div>
          )}
          <footer>
            {isTemporary()
              ? 'Storage blocked · discoveries last for this visit.'
              : 'Kept on this device · separate from your run'}
          </footer>
        </div>
      </section>
    </div>
  );
}
