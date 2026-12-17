import { useEffect, useRef, useState } from 'react';
import { Download, FolderOpen, Undo2 } from 'lucide-react';
import { type Archive, type CampaignSlot } from './archive';
import { district, type Run } from './campaign';
import { districts, heroes } from './lore';
import { districtStyle } from './ArenaArt';
import { backup, maxBytes, readBackup, replaceCampaign, type Transfer } from './travel';
import s from './TravelPanel.module.css';

function Summary({ label, run }: { label: string; run: Run }) {
  const d = district(run);
  const stage =
    run.phase === 'fight'
      ? run.draft
        ? 'Draft · ' + run.draft.length + ' of 3'
        : 'Turn ' + run.battle?.turn
      : {
          intro: 'Arrival',
          decision: 'Decision',
          duel: 'Showdown',
          map: 'Route',
          loot: 'Rewards',
          lost: 'Retry',
          defeated: 'Defeat',
          shop: 'Rest stop',
          victory: 'Victory',
          ending: 'Farewell',
        }[run.phase];
  return (
    <div className={s.summary} style={districtStyle(d)}>
      <small>{label}</small>
      <strong>
        {heroes[run.hero][0]} · {districts[d][0]}
      </strong>
      <span>
        Chapter {run.chapter + 1} of 6 · {stage}
      </span>
      <span>
        {run.wins} {run.wins === 1 ? 'win' : 'wins'} · {run.life} {run.life === 1 ? 'life' : 'lives'} ·{' '}
        {run.crumbs} crumbs
      </span>
    </div>
  );
}

export default function TravelPanel({
  archive,
  apply,
}: {
  archive: Archive;
  apply?: (next: Archive) => boolean;
}) {
  const [review, setReview] = useState<CampaignSlot | Transfer>();
  const [message, report] = useState('');
  const [reading, busy] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const current = archive.slots.campaign;
  const recovery = archive.previous;
  useEffect(() => {
    title.current?.focus();
  }, [review]);
  function download() {
    try {
      const data = backup(archive);
      const blob = new Blob([data], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download =
        'pigeon-chess-ch' +
        (current!.chapter + 1) +
        '-' +
        new Date().toISOString().replace(/[:.]/g, '-') +
        '.json';
      document.body.appendChild(link);
      try {
        link.click();
      } finally {
        link.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 60000);
      }
      report('Look in Downloads for your JSON file. You can open it here on another device.');
    } catch {
      report('Could not make a readable backup. Your campaign is still here.');
    }
  }
  async function open(file: File) {
    report('');
    if (file.size > maxBytes) {
      report('That file is too large. Choose a campaign backup under 512 KB.');
      return;
    }
    busy(true);
    try {
      setReview(readBackup(await file.text()));
    } catch {
      report(
        'Could not open that file. Choose a Rule the Roost campaign backup from this version. Your progress is unchanged.',
      );
    } finally {
      busy(false);
    }
  }
  return (
    <div className={s.panel}>
      <h3 tabIndex={-1} ref={title}>
        {review ? 'Review campaign' : 'Campaign saves'}
      </h3>
      {review && (
        <Summary
          label={
            'created' in review
              ? 'From file · ' + new Date(review.created).toLocaleString()
              : 'Previous campaign'
          }
          run={review.campaign}
        />
      )}
      {current && <Summary label="On this device" run={current} />}
      {review ? (
        <>
          <p>
            {current
              ? 'This replaces your campaign and checkpoint. Journal → Saves keeps one previous campaign to switch back to.'
              : 'This campaign will appear in your campaign menu.'}
          </p>
          {'progress' in review && (
            <p>Unlocks merge. Higher scores, other runs and your daily result are kept.</p>
          )}
          <div className={s.actions}>
            <button
              onClick={() => {
                report('');
                setReview(undefined);
              }}
            >
              Cancel
            </button>
            <button
              className={s.primary}
              disabled={!apply}
              onClick={() => {
                if (!apply?.(replaceCampaign(archive, review)))
                  report(
                    'Could not save on this device. Your current run is unchanged. Check available storage and try again.',
                  );
              }}
            >
              {current ? 'Replace campaign' : 'Load campaign'}
            </button>
          </div>
        </>
      ) : (
        <>
          <p>
            Progress saves in this browser. To switch devices, download a backup and open it there. Saves
            don’t sync automatically.
          </p>
          <div className={s.actions}>
            {current && (
              <button onClick={download} disabled={reading}>
                <Download size={19} />
                Download backup
              </button>
            )}
            <input
              hidden
              type="file"
              ref={file}
              accept=".json,application/json"
              aria-label="Campaign backup file"
              onChange={(e) => {
                const selected = e.target.files?.[0];
                e.target.value = '';
                if (selected) void open(selected);
              }}
            />
            <button onClick={() => file.current?.click()} disabled={!apply || reading}>
              <FolderOpen size={19} />
              {reading ? 'Reading…' : 'Open backup'}
            </button>
          </div>
          {!apply && (
            <p>Storage is unavailable. You can download a copy of your run, but you can’t replace it here.</p>
          )}
          {recovery && (
            <>
              <Summary label="Previous campaign" run={recovery.campaign} />
              <button
                disabled={!apply || reading}
                onClick={() => {
                  report('');
                  setReview(recovery);
                }}
              >
                <Undo2 size={18} />
                Review previous campaign
              </button>
            </>
          )}
        </>
      )}
      <p role="status">{message}</p>
    </div>
  );
}
