import {Door} from '../Lantern/Door';
import { Trace } from '../Mural/Trace';
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import {
  Camera,
  Bell,
  Music2,
  Volume2,
  VolumeX,
  Settings,
  Play,
  Crown,
  Globe2,
  Puzzle,
  Sun,
  Moon,
  Flame,
  Users,
  Layers,
  GraduationCap,
  Shirt,
  Ellipsis,
  Trophy,
  Ticket,
  RotateCcw,
  X,
  Medal,
  Map,
  Trees,
  List,
  Album,
  Link,
  Shield,
  ChevronRight,
  MessageCircle,
  History,
} from 'lucide-react';
import type { ParkMenuProps } from './ParkMenu';
import { useModalSheet } from '../../a11y/useModalSheet';
import { DISCORD_INVITE_URL } from '../../community';
import { DEFAULT_AVATAR_BODY } from '../../gameCoreLite';
import portrait from '../../assets/menu/pigeon.webp';
import PigeonAvatar from '../PigeonAvatar/PigeonAvatar';
import { playChime, playSky, playRail } from '../../sfx';
import { playClick, playPageTurn } from '../../sound';
import { skyChoice, rememberSky, type ParkLens } from './ParkLens';
import { useParkOverlay } from './useParkOverlay';
import ParkCamera from './ParkCamera';
import s from './Clubhouse.module.css';

import { discover, useFinds } from '../NightLine/finds';
const SignalLight = lazy(() => import('../NightLine/Lantern').then((m) => ({ default: m.Lantern })));
const Ride = lazy(() => import('../NightLine/Ride'));
const Belfry = lazy(() => import('../Belfry/Belfry'));
const Station = lazy(() => import('../NightLine/Station'));
const Park = lazy(() => import('./ParkMenu'));
const Tableau = lazy(() => import('./Tableau').catch(() => ({ default: () => <></> })));

const offKey = 'pigeon-chess:aurora:off';
function wantLights() {
  try {
    return localStorage.getItem(offKey) !== '1';
  } catch {
    return true;
  }
}

type Props = ParkMenuProps & { covered?: boolean; sound: boolean; toggleSound: () => void };

export default function Clubhouse(p: Props) {
  const [sky, changeSky] = useState<number>(skyChoice);
  const Weather = [Sun, Moon, Flame][sky];
  const { overlay, open, close, retake, land, rideBack } = useParkOverlay();
  const station = overlay === 'station';
  const belfry = overlay === 'belfry';
  const ride = overlay === 'ride' || belfry;
  const [relics, returnToCase] = useState(false);
  useEffect(() => {
    if (!station && !belfry) returnToCase(false);
  }, [station, belfry]);
  const projector = useRef<HTMLButtonElement>(null);
  const [cinema, showCinema] = useState(false);
  const stamp = useRef<HTMLButtonElement>(null);
  const finds = useFinds();
  const [lights, setLights] = useState(wantLights);
  const bell = finds.has('bell');
  const aurora = sky === 1 && bell && lights;
  const toggleAurora = () => {
    playClick();
    setLights(!lights);
    try {
      if (lights) localStorage.setItem(offKey, '1');
      else localStorage.removeItem(offKey);
    } catch {
      /* Guest session only. */
    }
  };
  const more = overlay === 'more';
  const proof = overlay === 'proof';
  const photo = overlay === 'photo' || proof;
  const trigger = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(false);
  useEffect(() => {
    if (wasOpen.current && !photo) trigger.current?.focus({ preventScroll: true });
    wasOpen.current = photo;
  }, [photo]);
  const lens = useRef<ParkLens>();
  const [ready, setReady] = useState(false);

  const [park, explore] = useState(false);
  const sheet = useModalSheet(more, () => close());
  const cycleSky = () => {
    const next = (sky + 1) % 3;
    playSky(next);
    rememberSky(next);
    changeSky(next);
  };
  const go = (action: () => void) => () => {
    playClick();
    close(action);
  };
  if (park)
    return (
      <Park
        {...p}
        onClubhouse={() => explore(false)}
        onLostProperty={
          finds.size
            ? () => {
                explore(false);
                open('station');
              }
            : undefined
        }
      />
    );
  const badge = (active?: boolean) => active && <i className={s.dot} role="img" aria-label="New" />;
  const extras = [
    ['Achievements', Trophy, p.onAchievements],
    ['Replays', History, p.onReplays],
    ['Statistics', Medal, p.onStats],
    ['Scrapbook', Album, p.onScrapbook],
    ['Explore park', Trees, () => explore(true)],
    ['List menu', List, p.onList],
    ['Roadmap', Map, p.onRoadmap],
    ['Link account', Link, p.onLinkAccount],
    ['Admin', Shield, p.onAdmin],
  ] as const;
  return (
    <main
      className={s.home}
      data-photo={photo || undefined}
      data-sky={sky}
      data-aurora={aurora || undefined}
      data-covered={p.covered || cinema || station || ride || more || undefined}
      onPointerMove={(e) => {
        if (p.covered || overlay) return;
        e.currentTarget.style.setProperty('--x', e.clientX + 'px');
        e.currentTarget.style.setProperty('--y', e.clientY + 'px');
      }}
      aria-label="Park menu"
    >
      <div className={s.scene} aria-hidden="true">
        <div className={s.table}>
          <Suspense fallback={null}>
            <Tableau
              lamps={Number(finds.has('east')) + 2 * Number(finds.has('west'))}
              stamp={stamp}
              projector={projector}
              matinee={finds.has('matinee')}
              aurora={aurora}
              sky={sky}
              paused={!!p.covered || cinema || station || ride || more || proof}
              lens={lens}
              ready={setReady}
            />
          </Suspense>
        </div>
        {!ready && aurora && (
          <span className={s.auroraPlate}>
            <Music2 />
            <Music2 />
            <Music2 />
          </span>
        )}
        {!ready && (finds.has('east') || finds.has('west')) && (
          <Suspense fallback={null}>
            <span data-park-lights="" className={s.returning}>
              <span>{finds.has('east') && <SignalLight />}</span>
              <span>{finds.has('west') && <SignalLight blue />}</span>
            </span>
          </Suspense>
        )}
        {Array.from({ length: 32 }, (_, i) => (
          <i key={i} style={{ left: ((i * 37) % 100) + '%', animationDelay: -i * 1.71 + 's' }} />
        ))}
      </div>
      <header className={s.top} data-park-top="">
        <button className={s.profile} aria-label={'Profile: ' + p.profileName} onClick={go(p.onProfile)}>
          <span>
            {Object.values(p.pigeon).some((id) => id && id !== DEFAULT_AVATAR_BODY) ? (
              <PigeonAvatar parts={p.pigeon} size={44} />
            ) : (
              <img src={portrait} width="44" alt="" />
            )}
          </span>
          <b>{p.profileName}</b>
          <ChevronRight size={18} />
          {badge(p.newDots?.has('profile'))}
        </button>
        {p.ongoingCount > 0 && (
          <button onClick={go(p.onOngoing)} data-park-resume="" aria-label="Resume">
            <RotateCcw />
            <b>Resume</b>
          </button>
        )}
        {(ready || photo) && (
          <button
            data-park-camera=""
            ref={trigger}
            aria-label="Park camera"
            onClick={() => {
              playClick();
              open('photo');
            }}
          >
            <Camera />
          </button>
        )}
        <button aria-label="Change park scene" onClick={cycleSky}>
          <Weather />
        </button>
        <button aria-label={p.sound ? 'Mute sound' : 'Enable sound'} onClick={p.toggleSound}>
          {p.sound ? <Volume2 /> : <VolumeX />}
        </button>
        <button aria-label="Settings" onClick={go(p.onSettings)}>
          <Settings />
        </button>
      </header>
      <button className={s.spell} aria-label="Cast a spell to change the park" onClick={cycleSky} />
      <Door anchor={projector} flat={!ready} cover={showCinema} className={s.projector} />
      {sky === 1 && (
        <button
          ref={stamp}
          className={s.ticket}
          data-flat={!ready || undefined}
          aria-label="Inspect brass ticket"
          onClick={() => {
            discover('ticket');
            playRail('punch', 3);
            open('station');
          }}
        >
          {!ready && <span>00</span>}
        </button>
      )}
      <div className={s.main}>
        <h1 aria-label="Pigeon Chess">
          <span>Pigeon</span>
          <span>Chess</span>
        </h1>
        <nav aria-label="Play modes" className={s.actions}>
          <button
            className={s.play}
            aria-label="Rule the Roost"
            onClick={() => {
              playChime('play');
              p.onStory();
            }}
          >
            <Crown />
            Rule the Roost{badge(p.newDots?.has('story'))}
          </button>
          <button aria-label="Play" onClick={go(() => p.onPlay('run'))}>
            <Play fill="currentColor" />
            Play
          </button>
          <button onClick={go(p.onOnline)}>
            <Globe2 />
            Online
          </button>
          <button onClick={go(p.onPuzzles)}>
            <Puzzle />
            Puzzles
          </button>
        </nav>
      </div>
      <nav aria-label="Clubhouse" className={s.dock}>
        <button onClick={go(p.onTutorial)}>
          <GraduationCap />
          Learn{badge(p.coachDot || p.newDots?.has('coach'))}
        </button>
        <button onClick={go(p.onFriends)}>
          <Users />
          Friends{p.friendsBadge > 0 && <em>{p.friendsBadge}</em>}
        </button>
        <button onClick={go(p.onCollection)}>
          <Layers />
          Cards
        </button>
        {p.onSkins && (
          <button onClick={go(p.onSkins)}>
            <Shirt />
            Skins{badge(p.newDots?.has('skins'))}
          </button>
        )}
        <button
          data-park-more-button=""
          aria-expanded={more}
          onClick={() => {
            playPageTurn();
            open('more');
          }}
        >
          <Ellipsis />
          More{badge(p.newDots?.has('scrapbook'))}
        </button>
      </nav>
      {more && (
        <div className={s.scrim} onClick={() => close()}>
          <div
            data-park-sheet=""
            data-park-covers=""
            role="dialog"
            aria-modal="true"
            aria-label="More"
            ref={sheet}
            className={s.sheet}
            onClick={(e) => e.stopPropagation()}
          >
            <header>
              More
              <button
                aria-label="Close"
                onClick={() => {
                  playClick();
                  close();
                }}
              >
                <X />
              </button>
            </header>
            {p.weeklyCard && (
              <button className={s.weekly} onClick={go(() => p.onWeeklyCard?.(p.weeklyCard!.id))}>
                Weekly card · {p.weeklyCard.name}
              </button>
            )}
            {bell && (
              <button
                className={s.aurora}
                role="switch"
                aria-label="Aurora at Nightfall"
                aria-checked={lights}
                onClick={toggleAurora}
              >
                <Bell />
                Aurora at Nightfall
                <span>{lights ? 'On' : 'Off'}</span>
              </button>
            )}
            <Trace id="wall" label="The viaduct" />
            {finds.size > 0 && (
              <button
                onClick={() => {
                  playPageTurn();
                  open('station');
                }}
              >
                <Ticket />
                Lost &amp; Found
              </button>
            )}
            {extras.map(
              ([label, Icon, action]) =>
                action && (
                  <button key={label} onClick={go(action)}>
                    <Icon />
                    {label}
                    {label === 'Scrapbook' && badge(p.newDots?.has('scrapbook'))}
                  </button>
                ),
            )}
            <a href={DISCORD_INVITE_URL} target="_blank" rel="noreferrer">
              <MessageCircle />
              Discord
            </a>
          </div>
        </div>
      )}
      {ride && (
        <Suspense
          fallback={
            <div className={s.scrim}>
              <button onClick={land}>Return to the park</button>
            </div>
          }
        >
          {belfry ? (
            <Belfry
              exit={land}
              back={rideBack}
              night={() =>
                close(() => {
                  rememberSky(1);
                  changeSky(1);
                })
              }
            />
          ) : (
            <Ride exit={land} back={rideBack} />
          )}
        </Suspense>
      )}
      {station && (
        <Suspense
          fallback={
            <div className={s.scrim}>
              <button onClick={() => close()}>Back</button>
            </div>
          }
        >
          <Station
            relics={relics}
            ascend={() => {
              returnToCase(true);
              open('belfry');
            }}
            board={() => open('ride')}
            exit={() => close()}
            ready={ready}
            camera={() => open('photo')}
          />
        </Suspense>
      )}
      {photo && (
        <ParkCamera
          station={() => open('station')}
          lens={lens}
          sky={sky}
          ready={ready}
          cycle={cycleSky}
          exit={() => close()}
          proof={proof}
          preview={() => open('proof')}
          retake={retake}
        />
      )}
    </main>
  );
}
