import { useEffect, useRef, useState, type MutableRefObject } from 'react';
import {
  Camera,
  X,
  Mountain,
  RotateCcw,
  Bird,
  Crown,
  ArrowDownToLine,
  Volume2,
  Sun,
  Moon,
  Flame,
  Minus,
  Plus,
} from 'lucide-react';
import { useModalSheet } from '../../a11y/useModalSheet';
import { develop } from '../NightLine/exposures';
import { useFinds } from '../NightLine/finds';
import { playRail, playShutter } from '../../sfx';
import { playClick } from '../../sound';
import type { ParkLens, Subject } from './ParkLens';
import s from './ParkCamera.module.css';

type Props = {
  lens: MutableRefObject<ParkLens | undefined>;
  sky: number;
  ready: boolean;
  cycle: () => void;
  exit: () => void;
  proof: boolean;
  preview: () => void;
  retake: () => void;
  station: () => void;
};

const shots = [
  [-1, 'Courier', Bird],
  [0, 'Table', Mountain],
  [1, 'Crown', Crown],
] as const;

export default function ParkCamera({
  lens,
  sky,
  ready,
  cycle,
  exit,
  proof,
  preview,
  retake,
  station,
}: Props) {
  const finds = useFinds();
  const [imprint, print] = useState('');
  const [subject, choose] = useState<Subject>(0);
  const [zoom, magnify] = useState(1);
  const [image, show] = useState('');
  const [error, warn] = useState(false);
  const [saved, mark] = useState(false);
  const back = proof ? retake : exit;
  const panel = useModalSheet(true, back, { restore: false });
  const shutter = useRef<HTMLButtonElement>(null);
  const download = useRef<HTMLAnchorElement>(null);
  const hadPhoto = useRef(false);
  useEffect(() => {
    if (proof) download.current?.focus({ preventScroll: true });
    else if (hadPhoto.current) {
      shutter.current?.focus({ preventScroll: true });
      mark(false);
      show('');
    }
    hadPhoto.current = proof;
  }, [proof]);
  const Weather = [Sun, Moon, Flame][sky];
  const time = ['Sunrise', 'Nightfall', 'Autumn'][sky];
  useEffect(() => {
    if (ready) lens.current?.frame({ subject, zoom });
  }, [ready, lens, subject, zoom]);
  useEffect(
    () => () => {
      lens.current?.frame(null);
    },
    [lens],
  );
  function capture() {
    let result: string | undefined;
    try {
      result = lens.current?.snapshot();
    } catch {
      /* Surface loss or a restricted canvas. */
    }
    if (!result?.startsWith('data:image/jpeg')) {
      warn(true);
      return;
    }
    playShutter();
    const plate = develop(subject, sky);
    print(plate?.title ?? '');
    if (plate) playRail('relay', sky + 3);
    warn(false);
    show(result);
    preview();
  }
  return (
    <div
      role="dialog"
      aria-label="Park camera"
      aria-modal="true"
      className={s.camera}
      ref={panel}
      onKeyDown={(ev) => {
        if (proof) return;
        const dir: Record<string, [number, number]> = {
          ArrowLeft: [-0.08, 0],
          ArrowRight: [0.08, 0],
          ArrowDown: [0, -0.25],
          ArrowUp: [0, 0.25],
        };
        if (Object.prototype.hasOwnProperty.call(dir, ev.key)) {
          ev.preventDefault();
          lens.current?.turn(...dir[ev.key]);
        }
      }}
    >
      {proof && (
        <div className={s.proof}>
          <img src={image} alt={'Park photograph · ' + time} />
        </div>
      )}
      <header>
        <button type="button" aria-label={proof ? 'Back to camera' : 'Close camera'} onClick={back}>
          <X />
        </button>
        <span>{proof ? 'Your photo' : 'Park camera'}</span>
        {!proof && (
          <button aria-label="Change lighting" onClick={cycle}>
            <Weather />
            {time}
          </button>
        )}
      </header>
      <section aria-label="Camera controls">
        {proof ? (
          <>
            {(imprint || finds.has('ticket')) && (
              <button
                className={s.developed}
                aria-label={(imprint ? imprint + ' recovered · ' : '') + 'Lost & Found'}
                onClick={station}
              >
                <span role="status">{imprint ? imprint + ' recovered · ' : ''}Lost &amp; Found ›</span>
              </button>
            )}
            <div className={s.row}>
              <button onClick={back}>Retake</button>
              <a
                ref={download}
                className={s.shutter}
                href={image}
                download={'Pigeon-Chess-' + time + '.jpg'}
                onClick={() => mark(true)}
              >
                <ArrowDownToLine />
                Save photo
              </a>
              {saved && <button onClick={exit}>Done</button>}
            </div>
          </>
        ) : (
          <>
            <p role="status">
              {error
                ? 'Couldn’t take that photo. Try another view.'
                : !ready
                  ? 'Waiting for the park…'
                  : 'Drag or use arrow keys to look around'}
            </p>
            <div className={s.row}>
              {shots.map(([id, name, Icon]) => (
                <button
                  key={id}
                  aria-pressed={id === subject}
                  onClick={() => {
                    playClick();
                    choose(id);
                    magnify(1);
                    lens.current?.frame({ subject: id, zoom: 1 }, true);
                  }}
                >
                  <Icon />
                  {name}
                </button>
              ))}
            </div>
            <div className={s.row}>
              <button
                aria-label="Zoom out"
                disabled={zoom <= 0.9}
                onClick={() => magnify(Math.round(zoom * 10 - 1) / 10)}
              >
                <Minus />
              </button>
              <button
                aria-label="Zoom in"
                disabled={zoom >= 1.4}
                onClick={() => magnify(Math.round(zoom * 10 + 1) / 10)}
              >
                <Plus />
              </button>
              <button
                ref={shutter}
                className={s.shutter}
                aria-label="Take photo"
                onClick={capture}
                disabled={!ready}
              >
                <Camera />
                <span>{zoom.toFixed(1)}×</span>
              </button>
              <button
                aria-label="Call pigeon"
                disabled={!ready}
                onClick={() => lens.current?.pose(subject || -1)}
              >
                <Volume2 />
              </button>
              <button
                aria-label="Reset framing"
                onClick={() => {
                  magnify(1);
                  choose(0);
                  lens.current?.frame({ subject: 0, zoom: 1 }, true);
                }}
              >
                <RotateCcw />
              </button>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
