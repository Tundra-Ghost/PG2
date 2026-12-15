import { ConnectionStatus } from '../ParkUI/ParkUI';
import { LoadError, Skeleton } from '../LoadState/LoadState';
import styles from './OnlineMatch.module.css';

/**
 * The game server line on Play Online and the 2v1 lobby (#1025): "Connected" with a dot, a loading
 * skeleton while connecting, and the "Can't reach the game server" box with Retry when offline.
 */
export function ConnectionLine({ connection, onRetry }: { connection: 'connecting' | 'online' | 'offline'; onRetry: () => void }) {
  if (connection === 'online') return <ConnectionStatus state="online" />;
  if (connection === 'connecting') return <Skeleton label="Connecting to the game server" shape="lines" count={2} server />;
  return (
    <>
      <LoadError what="The game server" message="Can't reach the game server right now." onRetry={onRetry} />
      {import.meta.env.DEV && (
        <p className={styles.hint}>
          Local test: run <code>pnpm dev:server</code>.
        </p>
      )}
    </>
  );
}
