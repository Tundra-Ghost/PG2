import { reliefNews } from './winterLights';
import { Skyline } from './Skyline';
import { Portrait } from './Cast';
import { heroes } from './lore';
import { rivals } from './winter';
import { captainAftermath } from './CaptainAftermath';
import type { Run } from './campaign';
import s from './Epilogue.module.css';

const articles = [
  'From sunrise, neighbours brought their own cups and divided the winter store by beak count.',
  'A new seal gleams on the hatch. The first queue formed three hours before opening.',
  'For the first time, a pigeon from each ward watched the scales as the grain came in.',
  'Along the southern railway, stationmasters are counting miles of wings.',
  'The city has woken on a Wednesday. No one can explain the empty space in the museum where the crown should be.',
];

export function Epilogue({ r }: { r: Run }) {
  const w = r.winter;
  if (!w || r.verdict === undefined) return null;
  const exile = r.verdict === 3,
    reset = r.verdict === 4;
  const news = reliefNews(r);
  const reports = [
    w.route[1] === 6
      ? 'The Widow’s glass gardens now shelter ' +
        (exile ? 'the last seedlings for the journey.' : 'a row of snoring night porters.')
      : 'The underground platforms filled with ' +
        (exile ? 'blankets for the last train south.' : 'a rat orchestra rehearsing for spring.'),
    w.route[3] === 7
      ? 'Admiral Gull has waived the fare for anyone shorter than a bollard.'
      : 'The Magician’s street lamps blink the names of the missing in gold.',
  ];
  return (
    <article className={s.paper}>
      <header>
        <small>Winter edition</small>
        <h2>The Park Gazette</h2>
        <small>One crumb</small>
      </header>
      <div className={s.lead}>
        <div className={s.portrait}>
          <Portrait id={r.hero} />
        </div>
        <div>
          <h3>{heroes[r.hero][0]}</h3>
          <p>{captainAftermath(r.hero, r.verdict)}</p>
          <p>{articles[r.verdict]}</p>
        </div>
      </div>
      {news && (
        <section className={s.dispatch}>
          <Skyline route={w.route} lit={w.lights!} />
          <small>{news.headline}</small>
          <p>{news.story}</p>
          <p>
            “{news.letter}” <b>— {news.witness}</b>
          </p>
        </section>
      )}
      <footer>
        <div>
          <small>{reset ? 'An old clipping' : 'District news'}</small>
          {reports.map((text) => (
            <p key={text}>{text}</p>
          ))}
          <p>
            <b>Lost property</b> · A damp ticket turned up between the pages of your Journal.
            Ask for the night porter.
          </p>
        </div>
        <div>
          <small>{reset ? 'Letters without a date' : 'Letters to the editor'}</small>
          {rivals.map((bird, i) => {
            const allied = w.allies.includes(i);
            const hostile = w.foes.includes(i);
            if (!allied && !hostile) return null;
            const letters = allied
              ? [
                  'The east gate will stay open for your flock. You kept your word first.',
                  'I’ve saved you a seat on the first train. Bring something to read.',
                  'For your kindness, one small bell. Ring it if you ever need me.',
                ]
              : [
                  'Try the west gate next time.',
                  'You owe me a fare and an explanation.',
                  'Some debts ring longer than bells.',
                ];
            return (
              <p key={i}>
                “{letters[i]}” <b>— {bird.name}</b>
              </p>
            );
          })}
          {!w.allies.length && !w.foes.length && (
            <p>
              “We are still waiting for a reply to our sealed letters.” <b>— Vesper, Rook &amp; Finch</b>
            </p>
          )}
        </div>
      </footer>
    </article>
  );
}
