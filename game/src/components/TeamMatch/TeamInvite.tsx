import { useState } from 'react';
import type { Friend, SocialAck } from '@pigeon-chess/game-core';
import { playClick } from '../../sound';
import { Plank } from '../ParkUI/ParkUI';
import team from './TeamMatch.module.css';
import styles from './TeamInvite.module.css';

/** The most friends listed. Online friends come first. */
const SHOWN = 8;

const STATUS: Record<Friend['status'], string> = { online: 'Online', 'in-game': 'In a game', offline: 'Offline' };

/** Online first, then in a game, then offline; by name within each. */
export function inviteOrder(friends: readonly Friend[]): Friend[] {
  const rank: Record<Friend['status'], number> = { online: 0, 'in-game': 1, offline: 2 };
  return [...friends].sort((a, b) => rank[a.status] - rank[b.status] || a.username.localeCompare(b.username));
}

interface TeamInviteProps {
  roomId: string;
  friends: readonly Friend[];
  send: (username: string, roomId: string) => Promise<SocialAck>;
}

/**
 * "Invite a friend" in the 2v1 lobby: one tap sends a friend a message with this room.
 * They join from it with one tap, no room code.
 */
export default function TeamInvite({ roomId, friends, send }: TeamInviteProps) {
  const [sent, setSent] = useState<Record<string, 'sending' | 'sent'>>({});
  const [error, setError] = useState<string | null>(null);
  if (friends.length === 0) return null;
  const shown = inviteOrder(friends).slice(0, SHOWN);

  const invite = async (username: string) => {
    playClick();
    setError(null);
    setSent(current => ({ ...current, [username]: 'sending' }));
    const res = await send(username, roomId);
    setSent(current => {
      const next = { ...current };
      if (res.ok) next[username] = 'sent';
      else delete next[username];
      return next;
    });
    if (!res.ok) setError(res.reason);
  };

  return (
    <div className={styles.invite}>
      <span className={team.sectionLabel}>Invite a friend</span>
      <ul className={styles.list}>
        {shown.map(friend => {
          const state = sent[friend.username];
          return (
            <li key={friend.username} className={`park-card ${styles.row}`}>
              <span className={styles.who}>
                <span className={styles.name}>{friend.username}</span>
                <span className={styles.status}>{STATUS[friend.status]}</span>
              </span>
              <Plank
                className={styles.inviteBtn}
                disabled={state !== undefined}
                onClick={() => void invite(friend.username)}
                aria-label={`Invite ${friend.username} to this 2v1 room`}
              >
                {state === 'sent' ? 'Invited' : state === 'sending' ? 'Sending…' : 'Invite'}
              </Plank>
            </li>
          );
        })}
      </ul>
      {error && <p className={team.error} role="alert">{error}</p>}
    </div>
  );
}
