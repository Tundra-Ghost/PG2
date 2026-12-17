import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { FriendStatus, TimeControlId } from '@pigeon-chess/game-core';
import { TIME_CONTROL_IDS, TIME_CONTROLS } from '../../gameCoreLite';
import type { SocialControls } from '../../online/useSocial';
import { playClick } from '../../sound';
import PigeonAvatar from '../PigeonAvatar/PigeonAvatar';
import { Picker } from '../ParkUI/Picker';
import styles from './Friends.module.css';
import type { SessionState } from '../../online/useAccount';
import { ParkEmpty, ParkTopBar, Plank } from '../ParkUI/ParkUI';
import { LoadError, Skeleton } from '../LoadState/LoadState';

interface FriendsProps {
  /** The signed-in username, or null for a guest. */
  account: string | null;
  /** Where the saved session stands; only `signedOut` shows the sign-in prompt (#1017). */
  session?: SessionState;
  onRetrySession?: () => void;
  social: SocialControls;
  onBack: () => void;
  onSignIn: () => void;
  /** Opens the Online screen and sits down in this room. */
  onPlay: (roomId: string) => void;
}

const STATUS_TEXT: Record<FriendStatus, string> = {
  online: 'Online',
  'in-game': 'In a game',
  offline: 'Offline',
};

/** Buttons are the park's wooden planks (park-skin.css), the main one in Play blue. */
const PRIMARY = `park-plank is-primary ${styles.plank} ${styles.big}`;
const SECONDARY = `park-plank ${styles.plank}`;

/** Back and the gear, then the title under them, as on every menu screen. */
function FriendsHeader({ onBack }: { onBack: () => void }) {
  return (
    <>
      <ParkTopBar venue="friends" onBack={() => { playClick(); onBack(); }} />
      <h1 className="park-title">Friends</h1>
    </>
  );
}

export default function Friends({ account, session = 'signedOut', onRetrySession = () => undefined, social, onBack, onSignIn, onPlay }: FriendsProps) {
  const [name, setName] = useState('');
  /** The Add field, so the empty list's button can take the player straight to it. */
  const addInput = useRef<HTMLInputElement>(null);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

  if (!account && (session === 'checking' || session === 'unknown')) {
    // A saved session not checked yet, or the server out of reach: never the sign-in prompt (#1017).
    return (
      <div className={`${styles.root} menu-theme park-screen`}>
        <div className={`park-panel ${styles.card}`}>
          <FriendsHeader onBack={onBack} />
          {session === 'checking' ? (
            <Skeleton label="Checking your account" shape="list" count={3} server />
          ) : (
            <LoadError what="Your account" message="Can't reach the game server to check your account." onRetry={onRetrySession} />
          )}
        </div>
      </div>
    );
  }

  if (!account) {
    return (
      <div className={`${styles.root} menu-theme park-screen`}>
        <div className={`park-panel ${styles.card}`}>
          <FriendsHeader onBack={onBack} />
          <p className={styles.lede}>
            Sign in to add friends, see who is online, send messages and challenge them to a game.
          </p>
          <button className={PRIMARY} onClick={() => { playClick(); onSignIn(); }}>
            Sign in or create an account
          </button>
        </div>
      </div>
    );
  }

  async function addFriend(event: FormEvent) {
    event.preventDefault();
    if (!name.trim()) return;
    playClick();
    const res = await social.request(name);
    setNotice(res.ok ? { ok: true, text: `Request sent to ${name.trim()}.` } : { ok: false, text: res.reason });
    if (res.ok) setName('');
  }

  const { friends, incoming, outgoing } = social.list;

  return (
    <div className={`${styles.root} menu-theme park-screen`}>
      <div className={`park-panel ${styles.card} ${social.open ? styles.wide : ''}`}>
        <FriendsHeader onBack={onBack} />
        {social.failed && !social.connected && <LoadError what="Friends" onRetry={social.reconnect} />}

        <div className={`${styles.layout} ${social.open ? styles.chatOpen : ''}`}>
          <section className={styles.side} aria-label="Friends list">
            <form className={styles.addRow} onSubmit={addFriend}>
              <input
                ref={addInput}
                className={styles.input}
                value={name}
                onChange={e => { setName(e.target.value); setNotice(null); }}
                placeholder="Add by username"
                aria-label="Username to add"
                autoCapitalize="none"
                spellCheck={false}
                maxLength={30}
              />
              <button className={SECONDARY} type="submit" disabled={!name.trim()}>Add</button>
            </form>
            {notice && <p className={notice.ok ? styles.ok : styles.error}>{notice.text}</p>}

            {social.challenges.length > 0 && (
              <div className={styles.group}>
                <h2 className={styles.groupTitle}>Challenges</h2>
                {social.challenges.map(({ from, roomId, team }) => (
                  <div key={roomId} className={styles.row}>
                    <span className={styles.name}>{team ? `${from} invites you to 2v1` : `${from} challenges you`}</span>
                    <span className={styles.rowActions}>
                      <button className={SECONDARY} onClick={() => { playClick(); social.accept(from); onPlay(roomId); }}>Accept</button>
                      <button className={styles.ghost} onClick={() => social.decline(from, roomId)}>Decline</button>
                    </span>
                  </div>
                ))}
              </div>
            )}

            {incoming.length > 0 && (
              <div className={styles.group}>
                <h2 className={styles.groupTitle}>Requests</h2>
                {incoming.map(username => (
                  <div key={username} className={styles.row}>
                    <span className={styles.name}>{username}</span>
                    <span className={styles.rowActions}>
                      <button className={SECONDARY} onClick={() => { playClick(); void social.respond(username, true); }}>Accept</button>
                      <button className={styles.ghost} onClick={() => void social.respond(username, false)}>Decline</button>
                    </span>
                  </div>
                ))}
              </div>
            )}

            <div className={styles.group}>
              <h2 className={styles.groupTitle}>Friends</h2>
              {!social.listLoaded && !social.failed && <Skeleton label="Loading your friends" shape="list" count={3} server />}
              {social.listLoaded && friends.length === 0 && (
                <ParkEmpty
                  action={(
                    <Plank
                      primary
                      onClick={() => {
                        playClick();
                        addInput.current?.focus();
                      }}
                    >
                      Add a friend
                    </Plank>
                  )}
                >
                  No friends yet. Add someone by their username.
                </ParkEmpty>
              )}
              {friends.map(friend => (
                <button
                  key={friend.username}
                  className={`${styles.friend} ${social.open === friend.username ? styles.friendOpen : ''}`}
                  onClick={() => { playClick(); social.openConversation(friend.username); }}
                >
                  <PigeonAvatar parts={friend.avatar ?? {}} size={36} className={styles.pigeon} />
                  <span className={styles.friendText}>
                    <span className={styles.name} title={friend.username}>{friend.username}</span>
                    <span className={styles.status}>
                      <span className={`${styles.dot} ${styles[friend.status === 'in-game' ? 'inGame' : friend.status]}`} aria-hidden="true" />
                      {friend.challenge ? (friend.challengeTeam ? 'Invites you to 2v1' : 'Challenges you') : STATUS_TEXT[friend.status]}
                    </span>
                  </span>
                  {friend.unread > 0 && <span className={styles.badge} aria-label={`${friend.unread} unread`}>{friend.unread}</span>}
                </button>
              ))}
            </div>

            {outgoing.length > 0 && (
              <div className={styles.group}>
                <h2 className={styles.groupTitle}>Waiting on</h2>
                {outgoing.map(username => (
                  <div key={username} className={styles.row}>
                    <span className={styles.name}>{username}</span>
                    <span className={styles.rowActions}><button className={styles.ghost} onClick={() => void social.remove(username)}>Cancel</button></span>
                  </div>
                ))}
              </div>
            )}
          </section>

          {social.open && (
            <Conversation
              key={social.open}
              me={account}
              friend={social.open}
              social={social}
              onPlay={onPlay}
            />
          )}
        </div>
      </div>
    </div>
  );
}

interface ConversationProps {
  me: string;
  friend: string;
  social: SocialControls;
  onPlay: (roomId: string) => void;
}

function Conversation({ me, friend, social, onPlay }: ConversationProps) {
  const [draft, setDraft] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const [pace, setPace] = useState<TimeControlId>('untimed');
  const [withDraft, setWithDraft] = useState(true);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' });
  }, [social.messages.length]);

  async function send(event: FormEvent) {
    event.preventDefault();
    if (!draft.trim()) return;
    const res = await social.send(draft);
    if (res.ok) setDraft('');
    setError(res.ok ? null : res.reason);
  }

  async function challenge() {
    playClick();
    const res = await social.challenge(friend, pace, withDraft);
    if (res.ok) onPlay(res.roomId);
    else setError(res.reason);
  }

  return (
    <section className={styles.chat} aria-label={`Conversation with ${friend}`}>
      <header className={styles.chatHeader}>
        <h2 className={styles.chatName}>{friend}</h2>
        {/* A plain link, so it doesn't read as a second Back button under the header's. */}
        <button className={styles.ghost} onClick={() => { playClick(); social.openConversation(null); }}>All friends</button>
      </header>
      <div className={styles.challengeRow}>
        <Picker
          className={styles.picker}
          hideLabel
          label="Time control for the challenge"
          value={pace}
          onChange={setPace}
          options={TIME_CONTROL_IDS.map(id => ({
            value: id,
            label: id === 'untimed' ? 'Untimed' : `${TIME_CONTROLS[id].name} ${TIME_CONTROLS[id].short}`,
          }))}
        />
        <Picker
          className={styles.picker}
          hideLabel
          label="Game type for the challenge"
          value={withDraft ? 'draft' : 'standard'}
          onChange={v => setWithDraft(v === 'draft')}
          options={[
            { value: 'draft', label: 'Modifier draft' },
            { value: 'standard', label: 'Standard chess' },
          ]}
        />
        <button className={SECONDARY} onClick={() => void challenge()} title="Friend games are Casual: they never change Elo.">Challenge (Casual)</button>
      </div>

      <div className={styles.messages}>
        {social.messages.length === 0 && <p className={styles.hint}>No messages yet. Say hello, or challenge them to a game.</p>}
        {social.messages.map(message => (
          <div key={message.id} className={message.from === me ? styles.mine : styles.theirs}>
            <p className={styles.bubble}>{message.text}</p>
            {message.roomId && (
              <button className={SECONDARY} onClick={() => { playClick(); onPlay(message.roomId!); }}>
                {message.from === me ? `Open game ${message.roomId}` : `Join game ${message.roomId}`}
              </button>
            )}
          </div>
        ))}
        <div ref={endRef} />
      </div>

      {error && <p className={styles.error}>{error}</p>}
      <form className={styles.addRow} onSubmit={send}>
        <input
          className={styles.input}
          value={draft}
          onChange={e => setDraft(e.target.value)}
          placeholder={`Message ${friend}`}
          aria-label={`Message ${friend}`}
          maxLength={500}
        />
        <button className={SECONDARY} type="submit" disabled={!draft.trim()}>Send</button>
      </form>

      <div className={styles.chatFooter}>
        {confirmRemove ? (
          <>
            <span className={styles.hint}>Remove {friend} from your friends?</span>
            <button className={styles.ghost} onClick={() => { void social.remove(friend); social.openConversation(null); }}>Remove</button>
            <button className={styles.ghost} onClick={() => setConfirmRemove(false)}>Keep</button>
          </>
        ) : (
          <button className={styles.ghost} onClick={() => setConfirmRemove(true)}>Remove friend</button>
        )}
      </div>
    </section>
  );
}
