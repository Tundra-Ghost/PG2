import { useEffect, useState } from 'react';
import { CloudDownload, CircleCheck } from 'lucide-react';
import { playClick } from '../../sound';
import { GAME_BUILD } from '../../version';
import styles from './Settings.module.css';

type Report =
  | { state: 'checking' | 'updating' | 'failed' | 'unavailable' }
  | { state: 'ready' | 'partial' | 'saving'; total: number; missing: number; bytes: number };

function WatchFiles() {
  const [report, setReport] = useState<Report>({ state: 'checking' });
  const [request, setRequest] = useState({ download: false });
  const [online, setOnline] = useState(navigator.onLine);
  const available = 'serviceWorker' in navigator && 'MessageChannel' in window;

  useEffect(() => {
    const connection = () => setOnline(navigator.onLine);
    window.addEventListener('online', connection);
    window.addEventListener('offline', connection);
    return () => {
      window.removeEventListener('online', connection);
      window.removeEventListener('offline', connection);
    };
  }, []);

  useEffect(() => {
    if (!available) {
      setReport({ state: 'unavailable' });
      return;
    }
    let port: MessagePort | undefined;
    let timer: number;
    const cancel = () => {
      clearTimeout(timer);
      port?.close();
    };
    const timeout = () => {
      clearTimeout(timer);
      timer = window.setTimeout(
        () => {
          cancel();
          setReport({ state: 'failed' });
        },
        request.download ? 45000 : 15000,
      );
    };
    const ask = (download: boolean) => {
      cancel();
      setReport({ state: 'checking' });
      timeout();
      try {
        const worker = navigator.serviceWorker.controller;
        if (!worker) return; // A first install will trigger controllerchange.
        const { port1, port2 } = new MessageChannel();
        port = port1;
        port.onmessage = (event: MessageEvent<Report>) => {
          if (port !== port1) return;
          if (event.data.state === 'saving') timeout();
          else cancel();
          setReport(event.data);
        };
        worker.postMessage({ type: 'check-offline', commit: GAME_BUILD.commit, download }, [port2]);
      } catch {
        cancel();
        setReport({ state: 'unavailable' });
      }
    };
    // On first install or an update, the new worker owns a different set of files.
    // Always inspect again before asking for a download.
    const changed = () => ask(false);
    navigator.serviceWorker.addEventListener('controllerchange', changed);
    ask(request.download);
    return () => {
      navigator.serviceWorker.removeEventListener('controllerchange', changed);
      cancel();
    };
  }, [request, available]);

  const download = report.state === 'partial' && online;
  const ready = report.state === 'ready';
  const busy = report.state === 'checking' || report.state === 'saving';
  const description = () => {
    switch (report.state) {
      case 'checking':
        return request.download ? 'Preparing the download…' : 'Checking this browser…';
      case 'unavailable':
        return 'Offline storage is unavailable here. Open the game in a regular browser tab.';
      case 'failed':
        return 'Couldn’t verify all files. Check your connection and free space, then try again.';
      case 'updating':
        return 'Versions differ. Reopen the game online after your match, then check again.';
      case 'ready':
        return 'You can play campaigns and bot games here without a connection. Some music needs internet.';
      case 'partial':
        return online
          ? report.bytes
            ? 'About ' +
              Math.max(0.1, Math.ceil(report.bytes / 100000) / 10) +
              ' MB left. Download now using this connection or wait for Wi‑Fi.'
            : 'Download the opening page to finish setup.'
          : 'Some game files are missing. Reconnect to finish the download.';
      case 'saving':
        return 'Saving game files to this browser…';
    }
  };

  return (
    <div className={styles.offline} data-offline={report.state}>
      <div className={styles.rowBody}>
        <span className={styles.rowLabel}>
          {ready ? (
            <CircleCheck size={18} aria-hidden="true" />
          ) : (
            <CloudDownload size={18} aria-hidden="true" />
          )}
          {ready ? 'Ready offline' : 'Offline play'}
        </span>
        <span className={styles.rowSub} role="status">
          {description()}
        </span>
        {(report.state === 'partial' || report.state === 'saving') && (
          <progress aria-label="Game files saved" value={report.total - report.missing} max={report.total} />
        )}
      </div>
      {!ready && !busy && report.state !== 'unavailable' && (
        <button
          type="button"
          className={styles.accountSecondary}
          onClick={() => {
            playClick();
            setRequest({ download });
          }}
        >
          {download ? 'Download' : 'Check again'}
        </button>
      )}
    </div>
  );
}

export default function OfflinePlay() {
  return import.meta.env.PROD &&
    typeof window !== 'undefined' &&
    /^https?:$/.test(window.location.protocol) &&
    !('gameFiles' in window) ? (
    <WatchFiles />
  ) : null;
}
