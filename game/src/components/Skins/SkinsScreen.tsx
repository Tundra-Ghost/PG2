import { Trace } from '../Mural/Trace';
import { Hallmark } from '../PawnShop/Hallmark';
import { Bird, Crown, Grid2X2 } from 'lucide-react';
import { useState } from 'react';
import NewHere from '../NewHere/NewHere';
import type { UnlockNotice } from '../../unlocks';
import type { ProgressionSave } from '../../gameCoreLite';
import { playClick } from '../../sound';
import SetBuilder from '../Scrapbook/SetBuilder';
import AvatarEditor from '../Scrapbook/AvatarEditor';
import SkinsPanel from '../Settings/SkinsPanel';
import skin from './SkinsScreen.module.css';
import type { SessionState } from '../../online/useAccount';
import { savedLine } from '../../online/savedLine';
import { ParkTopBar } from '../ParkUI/ParkUI';

interface SkinsScreenProps {
  save: ProgressionSave;
  owned: Record<string, string>;
  /** Where the saved session stands: the sign-in line shows only once the player is known to be signed out. */
  session: SessionState;
  onChange: (change: (save: ProgressionSave) => ProgressionSave) => void;
  onBack: () => void;
  /** Opens the Scrapbook, where everything found is listed. */
  onScrapbook?: () => void;
  /** Profile > Edit profile > Dress your pigeon opens straight on the pigeon. */
  focusPigeon?: boolean;
  /** What was new here when the page opened: a line at the top and a tag on each. */
  newHere?: readonly UnlockNotice[];
}

/**
 * Skins (the bread stall): where you change your look. Piece sets (whole or mixed),
 * boards, move effects, Gerald and your pigeon. Ownership is checked again by the server.
 */
export default function SkinsScreen({
  save,
  owned,
  session,
  onChange,
  onBack,
  onScrapbook,
  focusPigeon,
  newHere = [],
}: SkinsScreenProps) {
  const saved = savedLine(session, 'it');
  // Item ids ("board:playroom") that just arrived, for the tags on their tiles.
  const newIds = new Set(newHere.map((n) => n.key.replace(/^item:/, '')));
  const [tab, setTab] = useState(
    focusPigeon
      ? 0
      : newHere.some((n) => n.key.startsWith('item:piece'))
        ? 1
        : newHere.some((n) => /^item:(board|move|gerald)/.test(n.key))
          ? 2
          : 0,
  );
  const tabs = [
    { title: 'Your pigeon', Icon: Bird },
    { title: 'Chess set', Icon: Crown },
    { title: 'Board & effects', Icon: Grid2X2 },
  ];
  return (
    <div className={`${skin.root} park-screen`}>
      <div className={`park-panel ${skin.page}`}>
        <ParkTopBar
          onBack={() => {
            playClick();
            onBack();
          }}
        >
          <h1 className={skin.title}>Skins</h1>
        </ParkTopBar>
        <NewHere notices={newHere} />
        <nav aria-label="Skins" className={skin.nav}>
          {tabs.map(({ title, Icon }, index) => (
            <button
              key={title}
              aria-pressed={tab === index}
              type="button"
              onClick={() => {
                playClick();
                setTab(index);
              }}
            >
              <Icon aria-hidden size={20} />
              {title}
            </button>
          ))}
        </nav>
        <div hidden={tab !== 0}>
          <AvatarEditor save={save} owned={owned} onChange={onChange} />
        </div>
        <div hidden={tab !== 1}>
          {' '}
          <SetBuilder owned={owned} newIds={newIds} />
          <Trace id="likeness" label="Test print" />
        </div>
        <section
          hidden={tab !== 2}
          className={`${skin.builder} ${skin.looks}`}
          aria-labelledby="skins-looks-title"
        >
          <h2 id="skins-looks-title" className={skin.h2}>
            Board, moves and Gerald
          </h2>
          <SkinsPanel withPieces={false} newIds={newIds} />
        </section>
        <p className={skin.lede}>
          <Hallmark id="thread" />
          Change how your pieces, board and pigeon look. Looks only: nothing here changes the rules.
          {saved && ` ${saved}`}
        </p>
        {onScrapbook && (
          <button
            type="button"
            className={skin.link}
            onClick={() => {
              playClick();
              onScrapbook();
            }}
          >
            See everything you have found in the Scrapbook
            <span aria-hidden="true">›</span>
          </button>
        )}
      </div>
    </div>
  );
}
