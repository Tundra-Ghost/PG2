import { UserRound, AudioLines, Monitor, Swords, Accessibility, MessageSquare, X, ChevronRight, Clock3, Feather, type LucideIcon } from 'lucide-react';
import { portable } from '../../portable';
import { trapTab } from '../../a11y/useModalSheet';
import { useEffect, useRef, useState } from 'react';
import { ALL_MODIFIERS, modifierRegistry } from '@pigeon-chess/game-core';
import type { AccountControls } from '../../online/useAccount';
import { alertSupport, disableTurnAlerts, enableTurnAlerts, fetchTurnAlertKey, NOT_AVAILABLE, supportNote } from '../../online/turnAlerts';
import type { AnimationSpeed, AppSettings } from '../../settings';
import { ANIMATION_SPEEDS, saveSettings } from '../../settings';
import { playClick } from '../../sound';
import { GAME_BUILD, describeBuild } from '../../version';
import AccountPanel from './AccountPanel';
import { shouldCloseOnEscape } from './escapeClose';
import FeedbackPanel from './FeedbackPanel';
import SkinsPanel from './SkinsPanel';
import { DISCORD_INVITE_URL } from '../../community';
import styles from './Settings.module.css';
import { webglAvailable } from '../Board3D/webgl';
import { RadioGroup } from '../../a11y/radioGroup';
import { hapticsSupported } from '../../haptics';

interface SettingsProps {
  settings: AppSettings;
  onSave: (s: AppSettings) => void;
  onBack: () => void;
  account: AccountControls;
  /** Screen and match details attached to feedback. */
  feedbackContext: () => Record<string, unknown>;
  /** Opens the Roadmap. Left out where leaving would pull the player out of a match. */
  onRoadmap?: () => void;
  /** Opens the Skins page. Left out where leaving would pull the player out of a match. */
  onSkins?: () => void;
  /** Opens straight on the account tab with this form, e.g. from a "Link account" button. */
  accountStart?: 'signin' | 'register';
  /** Opened over an online or timed game, which keeps running underneath. */
  liveGame?: boolean;
}

// ── Primitive controls ──────────────────────────────────────────────────────

function Toggle({
  label,
  sub,
  value,
  onChange,
  disabled = false,
}: {
  label: string;
  sub?: string;
  value: boolean;
  onChange: (v: boolean) => void;
  /** Can't be turned on here (the device lacks what it needs); the sub line says why. */
  disabled?: boolean;
}) {
  return (
    <label className={styles.row}>
      <div className={styles.rowBody}>
        <span className={styles.rowLabel}>{label}</span>
        {sub && <span className={styles.rowSub}>{sub}</span>}
      </div>
      <button
        role="switch"
        aria-label={label}
        aria-checked={value}
        disabled={disabled}
        className={`${styles.toggle} ${value ? styles.toggleOn : ''}`}
        onClick={() => {
          playClick();
          onChange(!value);
        }}
        type="button"
      >
        <span className={styles.toggleThumb} />
      </button>
    </label>
  );
}

function VolumeSlider({
  label,
  value,
  disabled,
  onChange,
}: {
  label: string;
  value: number;
  disabled?: boolean;
  onChange: (v: number) => void;
}) {
  // The 44px hit area (#1263): a touch jumps the thumb to the finger at once. If the touch turns
  // into a vertical scroll, the browser cancels the pointer, and the volume goes back.
  const atDown = useRef<number | null>(null);
  return (
    <div className={`${styles.row} ${disabled ? styles.rowDisabled : ''}`}>
      <div className={styles.rowBody}>
        <span className={styles.rowLabel}>{label}</span>
        <span className={styles.rowSub}>{value}%</span>
      </div>
      <input
        aria-label={label}
        style={{ backgroundSize: value + '% 4px, 100% 4px' }}
        type="range"
        min={0}
        max={100}
        step={5}
        value={value}
        disabled={disabled}
        className={styles.slider}
        onPointerDown={() => { atDown.current = value; }}
        onPointerUp={() => { atDown.current = null; }}
        onPointerCancel={() => {
          if (atDown.current !== null && atDown.current !== value) onChange(atDown.current);
          atDown.current = null;
        }}
        onChange={e => onChange(Number(e.target.value))}
      />
    </div>
  );
}

/**
 * Turn Alerts: off by default. Turning it on asks the browser for permission (from this tap)
 * and subscribes this device; the row says why when it cannot.
 */
function TurnAlertsRow({ value, signedIn, sessionUnknown = false, onChange }: { value: boolean; signedIn: boolean; sessionUnknown?: boolean; onChange: (on: boolean) => void }) {
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  // Fetched before any tap, so the tap can go straight to the permission question.
  const [key, setKey] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    if (!signedIn) return;
    let live = true;
    void fetchTurnAlertKey().then(found => { if (live) setKey(found); });
    return () => { live = false; };
  }, [signedIn]);
  const support = alertSupport();
  const blocker = !signedIn
    ? sessionUnknown
      ? "Can't reach the game server to check your account."
      : 'Sign in to get turn alerts.'
    : supportNote(support) ?? (key === undefined ? 'Checking…' : key === null ? NOT_AVAILABLE : null);
  const sub = note ?? blocker ?? 'A notice on this device when it is your turn in an online game and you are not in it';
  return (
    <Toggle
      label="Turn alerts"
      sub={busy ? 'Turning on…' : sub}
      value={value}
      onChange={on => {
        if (busy) return;
        setNote(null);
        if (!on) {
          onChange(false);
          void disableTurnAlerts();
          return;
        }
        if (blocker || !key) {
          if (blocker) setNote(blocker);
          return;
        }
        setBusy(true);
        void enableTurnAlerts(key).then(result => {
          setBusy(false);
          if (result.ok) onChange(true);
          else setNote(result.reason);
        });
      }}
    />
  );
}

/** Animation Speed: three steps in one row. Off (and says why) while Reduce Motion is on. */
const SPEED_LABELS: Record<AnimationSpeed, string> = { relaxed: 'Relaxed', normal: 'Normal', fast: 'Fast' };
function SpeedRow({ value, calm, onChange }: { value: AnimationSpeed; calm: boolean; onChange: (v: AnimationSpeed) => void }) {
  return (
    <div className={`${styles.row} ${styles.rowStack}`}>
      <div className={styles.rowBody}>
        <span className={styles.rowLabel} id="animation-speed-label">Animation speed</span>
        <span className={styles.rowSub} id="animation-speed-sub">{calm ? 'Reduce motion is on, so pieces move at once.' : 'How fast pieces move and card events play'}</span>
      </div>
      <RadioGroup className={styles.segments} aria-labelledby="animation-speed-label" aria-describedby="animation-speed-sub">
        {ANIMATION_SPEEDS.map(step => (
          <button
            key={step}
            type="button"
            role="radio"
            aria-checked={value === step}
            disabled={calm}
            className={`${styles.segment} ${value === step ? styles.segmentOn : ''}`}
            onClick={() => {
              if (value === step) return;
              playClick();
              onChange(step);
            }}
          >
            {SPEED_LABELS[step]}
          </button>
        ))}
      </RadioGroup>
    </div>
  );
}

function StaticRow({ label, sub }: { label: string; sub?: string }) {
  return (
    <div className={`${styles.row} ${styles.rowStatic}`}>
      <div className={styles.rowBody}>
        <span className={styles.rowLabel}>{label}</span>
        {sub && <span className={styles.rowSub}>{sub}</span>}
      </div>
    </div>
  );
}

// ── Tab definitions ─────────────────────────────────────────────────────────

type TabId = 'account' | 'audio' | 'display' | 'gameplay' | 'accessibility' | 'feedback';

const TABS: { id: TabId; label: string; icon: LucideIcon }[] = [
  { id: 'account', label: 'Account', icon: UserRound },
  { id: 'audio', label: 'Audio', icon: AudioLines },
  { id: 'display', label: 'Display', icon: Monitor },
  { id: 'gameplay', label: 'Gameplay', icon: Swords },
  { id: 'accessibility', label: 'Accessibility', icon: Accessibility },
  { id: 'feedback', label: 'Feedback', icon: MessageSquare },
];

// ── Main component ──────────────────────────────────────────────────────────

export default function Settings({ settings: initial, onSave, onBack, account, feedbackContext, accountStart, onRoadmap, onSkins, liveGame = false }: SettingsProps) {
  const local = portable;
  const [s, setS] = useState<AppSettings>(initial);
  // The 3D board needs WebGL: without it the switch is off and says why (#936).
  const has3d = webglAvailable();
  // The device itself asks for reduced motion (Reduce Motion is then on whatever the toggle says).
  const deviceCalm = typeof window !== 'undefined' && (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false);
  // Vibration: only shown where the device can vibrate (Android phones; not iPhone or desktop).
  const canVibrate = hapticsSupported();
  const [activeTab, setActiveTab] = useState<TabId>(account.account && !accountStart ? 'audio' : 'account');

  function update(partial: Partial<AppSettings>) {
    const next = { ...s, ...partial };
    setS(next);
    saveSettings(next);
    onSave(next);
  }
  /** For changes that land after an await (turn alerts): builds on the latest settings, not this render's. */
  const latest = useRef(s);
  latest.current = s;
  function updateLater(partial: Partial<AppSettings>) {
    const next = { ...latest.current, ...partial };
    latest.current = next;
    setS(next);
    saveSettings(next);
    onSave(next);
  }

  const panels = useRef<HTMLDivElement>(null);
  const tabs = useRef<HTMLDivElement>(null);
  function activate(id: TabId) {
    playClick();
    if (panels.current) panels.current.scrollTop = 0;
    setActiveTab(id);
  }
  const boxRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  // Move focus into the box, and give it back on close.
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    return () => previous?.focus?.();
  }, []);

  // Settings sits on top, so it takes Escape in the capture phase and stops it
  // reaching the match drawer or leave dialog underneath.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      // Tab stays inside Settings (#893).
      if (event.key === 'Tab' && boxRef.current) {
        trapTab(event, boxRef.current);
        // Settings is on top: dialogs underneath must not pull focus back to themselves.
        event.stopPropagation();
        return;
      }
      if (event.key !== 'Escape') return;
      event.stopPropagation();
      const fields = boxRef.current?.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('input, textarea') ?? [];
      if (shouldCloseOnEscape(event.key, fields)) onBack();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onBack]);

  return (
    <div className={`${styles.root} menu-theme`} data-settings-screen="">
      {/* Backdrop — click outside to close */}
      <div
        className={styles.backdrop}
        onClick={() => {
          playClick();
          onBack();
        }}
      />

      <div ref={boxRef} className={styles.box} role="dialog" aria-modal="true" aria-labelledby="settings-title" data-park-covers="">
        {/* ── Box header ─────────────────────────────────────── */}
        <div className={styles.boxHeader}>
          <div>
            <span className={styles.brand}><Feather size={16} aria-hidden="true" />Pigeon Chess</span>
            <h2 id="settings-title">Settings</h2>
          </div>
          <button
            ref={closeRef}
            className={styles.closeBtn}
            onClick={() => {
              playClick();
              onBack();
            }}
            aria-label="Close settings"
          >
            <X aria-hidden="true" />
          </button>
        </div>

        {liveGame && (
          <p className={styles.liveNote} role="note">
            <Clock3 size={17} aria-hidden="true" /> Online and timed games keep running while Settings is open.
          </p>
        )}

        {/* ── Tabs ───────────────────────────────────────────── */}
        <div className={styles.layout}>
        <div className={styles.tabBar} ref={tabs} role="tablist" aria-label="Settings sections">
          {TABS.map(({id,label,icon:Icon}, i) => (
            <button
              key={id}
              type="button"
              role="tab"
              id={'settings-tab-'+id}
              aria-selected={activeTab === id}
              aria-controls="settings-body"
              tabIndex={activeTab === id ? 0 : -1}
              className={`${styles.tab} ${activeTab === id ? styles.tabActive : ''}`}
              onClick={() => activate(id)}
              onKeyDown={e=>{
                const n = TABS.length;
                const delta = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 :
                  e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0;
                const next = e.key === 'Home' ? 0 : e.key === 'End' ? n-1 : delta ? (i+delta+n)%n : null;
                if (next === null) return;
                e.preventDefault();
                tabs.current?.querySelectorAll('button')[next]?.focus();
                activate(TABS[next].id);
              }}
            >
              <Icon size={20} aria-hidden="true"/><span>{label}</span>
              {activeTab===id && <ChevronRight className={styles.arrow} size={17} aria-hidden="true"/>}
            </button>
          ))}
        </div>

        <div className={styles.panel} ref={panels} role="tabpanel" id="settings-body" aria-labelledby={'settings-tab-'+activeTab} tabIndex={0}>
          <h3 className={styles.sectionTitle}>{TABS.find(tab=>tab.id===activeTab)?.label}</h3>

          {activeTab === 'account' && <AccountPanel controls={account} startMode={accountStart} />}

          {activeTab === 'audio' && (
            <>
              <Toggle
                label="Music"
                sub="Park, district and battle music"
                value={s.bgmEnabled}
                onChange={v => update({ bgmEnabled: v })}
              />
              <VolumeSlider
                label="Music volume"
                value={s.bgmVolume}
                disabled={!s.bgmEnabled}
                onChange={v => update({ bgmVolume: v })}
              />
              <Toggle
                label="Sound effects"
                sub="Moves, captures, card effects and pigeon calls"
                value={s.sfxEnabled}
                onChange={v => update({ sfxEnabled: v })}
              />
              <VolumeSlider
                label="Sound volume"
                value={s.sfxVolume}
                disabled={!s.sfxEnabled}
                onChange={v => update({ sfxVolume: v })}
              />
            </>
          )}

          {activeTab === 'display' && (
            <>
              <Toggle
                label="Show coordinates"
                sub="Rank and file labels on the board frame"
                value={s.showCoordinates}
                onChange={v => update({ showCoordinates: v })}
              />
              <Toggle
                label="3D board"
                sub={has3d ? 'Tilt the board and drag around it to turn it' : "3D isn't available on this device"}
                value={has3d && s.board3d}
                disabled={!has3d}
                onChange={v => update({ board3d: v })}
              />
              <SpeedRow value={s.animationSpeed} calm={s.reduceMotion || deviceCalm} onChange={v => update({ animationSpeed: v })} />
              <SkinsPanel onOpenSkins={onSkins} />
              <Toggle
                label="Show opponents' skins"
                sub="See the other player's pieces and move effects in online games and replays."
                value={s.showOpponentSkins}
                onChange={v => update({ showOpponentSkins: v })}
              />
              <Toggle
                label="Park menu"
                sub="Off shows the plain list menu."
                value={!s.listMenu}
                onChange={v => update({ listMenu: !v })}
              />
            </>
          )}

          {activeTab === 'gameplay' && (
            <>
              <Toggle
                label="Show legal move hints"
                sub="Dots and rings on valid destination squares"
                value={s.showLegalMoves}
                onChange={v => update({ showLegalMoves: v })}
              />
              <Toggle
                label="Auto-queen on promotion"
                sub="Skip the choice and always promote to a queen"
                value={s.autoQueen}
                onChange={v => update({ autoQueen: v })}
              />
              <Toggle
                label="Upgraded cards"
                sub="Use Trinkets in bot games and casual online matches when both players allow them. Ranked games always disable them."
                value={s.upgradedCards}
                onChange={v => update({ upgradedCards: v })}
              />
              {!local && <TurnAlertsRow
                value={s.turnAlerts}
                signedIn={Boolean(account.account)}
                // Checking or out of reach: never "Sign in" to a player who may be signed in (#1017).
                sessionUnknown={account.session === 'checking' || account.session === 'unknown'}
                onChange={on => updateLater({ turnAlerts: on, turnAlertsAsked: true })}
              />}
              <Toggle
                label="Coach nudges"
                sub="In bot games, the Pigeon may offer a short lesson once, at the right moment"
                value={s.coachNudges}
                onChange={v => update({ coachNudges: v })}
              />
              {canVibrate && (
                <Toggle
                  label="Vibration"
                  sub={deviceCalm || s.reduceMotion ? 'Off while Reduce motion is on' : 'A short buzz for your moves, captures, check and the result'}
                  value={s.vibration && !(deviceCalm || s.reduceMotion)}
                  disabled={deviceCalm || s.reduceMotion}
                  onChange={v => update({ vibration: v })}
                />
              )}
              <Toggle
                label="Confirm before resign"
                sub="Show a prompt before forfeiting"
                value={s.confirmResign}
                onChange={v => update({ confirmResign: v })}
              />
              {!portable && <Toggle
                label="Post-game surveys"
                sub="A short optional debrief after each finished game"
                value={s.postGameSurveys}
                onChange={v => update({ postGameSurveys: v })}
              />}
            </>
          )}

          {activeTab === 'accessibility' && (
            <>
              <Toggle
                label="High contrast pieces"
                sub="Stronger outlines for better readability"
                value={s.highContrast}
                onChange={v => update({ highContrast: v })}
              />
              <Toggle
                label="Reduce motion"
                sub="Turn off board and menu animations"
                value={s.reduceMotion}
                onChange={v => update({ reduceMotion: v })}
              />
              <Toggle
                label="Subtitles"
                sub="Caption spoken lines"
                value={s.subtitles}
                onChange={v => update({ subtitles: v })}
              />
            </>
          )}

          {activeTab === 'feedback' && (
            <>
              {local ? (
                <StaticRow label="Offline edition" sub="Open the web version to send feedback. You can also share a report on Discord when connected." />
              ) : <FeedbackPanel context={feedbackContext} />}
              {onRoadmap && (
                <div className={styles.row}>
                  <div className={styles.rowBody}>
                    <span className={styles.rowLabel}>Roadmap</span>
                    <span className={styles.rowSub}>What's new and what's coming</span>
                  </div>
                  <button
                    type="button"
                    className={`${styles.accountSecondary} ${styles.linkButton}`}
                    onClick={() => {
                      playClick();
                      onRoadmap();
                    }}
                  >
                    Open roadmap
                  </button>
                </div>
              )}
              <StaticRow label="Pigeon Chess"  sub={`Version ${describeBuild(GAME_BUILD)}`} />
              {!local && <StaticRow label="Usage stats"   sub="Anonymous stats (page loads, phone or desktop, games played) help us improve the game. No IP addresses are kept." />}
              <div className={styles.row}>
                <div className={styles.rowBody}>
                  <span className={styles.rowLabel}>Community</span>
                  <span className={styles.rowSub}>Chat, news and bug reports</span>
                </div>
                <a
                  className={`${styles.accountSecondary} ${styles.linkButton}`}
                  href={DISCORD_INVITE_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Join our Discord
                </a>
              </div>
              <StaticRow label="Audio credits" sub="Original Rule the Roost score and Pigeon Chess sound effects" />
              <StaticRow label="Engine"        sub="Custom chess engine · Vite + React + TypeScript" />
              <StaticRow label="Modifiers"     sub={`${modifierRegistry.getAll().length} of ${ALL_MODIFIERS.length} playable`} />
            </>
          )}

        </div>
        </div>
      </div>
    </div>
  );
}
