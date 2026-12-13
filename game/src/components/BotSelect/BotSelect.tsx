import { RadioGroup } from '../../a11y/radioGroup';
import type { TimeControlId } from '@pigeon-chess/game-core';
import { TIME_CONTROL_IDS, TIME_CONTROLS } from '../../gameCoreLite';
import { playClick } from '../../sound';
import { BOTS, type BotId } from '../../opponents';
import { BOT_COLOR_CHOICES, type BotColorChoice } from '../../botColor';
import styles from './BotSelect.module.css';
import { SettingsGear } from '../SettingsGear/SettingsGear';

export type BotMatchMode = 'run' | 'quick' | 'practice';

interface BotSelectProps {
  onSelect: (botId: BotId) => void;
  onBack: () => void;
  subtitle?: string;
  /** With onModeChange, shows a Modifier draft / Standard chess switch. */
  mode?: BotMatchMode;
  onModeChange?: (mode: BotMatchMode) => void;
  /** With onClockChange, shows a chess clock picker for the next game. */
  clock?: TimeControlId;
  onClockChange?: (clock: TimeControlId) => void;
  /** With onColorChange, shows a White / Black / Random picker for your side. */
  color?: BotColorChoice;
  onColorChange?: (color: BotColorChoice) => void;
}

const MODES: { mode: BotMatchMode; label: string }[] = [
  { mode: 'run', label: 'Modifier draft' },
  { mode: 'quick', label: 'Standard chess' },
  { mode: 'practice', label: 'Practice' },
];

function DifficultyPips({ level, max = 4 }: { level: number; max?: number }) {
  return (
    <div className={styles.pips} aria-label={`Difficulty ${level} of ${max}`}>
      {Array.from({ length: max }, (_, i) => (
        <span key={i} className={`${styles.pip} ${i < level ? styles.pipFilled : ''}`} />
      ))}
    </div>
  );
}

export default function BotSelect({
  onSelect,
  onBack,
  subtitle = 'Quick Play - Standard chess - No modifiers',
  mode,
  onModeChange,
  clock,
  onClockChange,
  color,
  onColorChange,
}: BotSelectProps) {
  return (
    <div className={`${styles.root} menu-theme park-screen`}>
      <div className={styles.scroll}>
        <div className={`park-panel ${styles.content}`}>
          <header className={styles.header}>
            <button
              className={`park-plank park-back ${styles.backBtn}`}
              onClick={() => {
                playClick();
                onBack();
              }}
            >
              {'<- Back'}
            </button>
            <div className={styles.heading}>
              <h2 className={styles.title}>Choose Opponent</h2>
              <p className={styles.sub}>{subtitle}</p>
            </div>
            {/* This screen scrolls in its own box, so the corner gear would sit over it: the gear lives in the header row instead. */}
            <SettingsGear inline className={styles.gear} />
          </header>

          {mode && onModeChange && (
            <RadioGroup className={styles.modeRow} aria-label="Game type">
              {MODES.map(option => (
                <button
                  key={option.mode}
                  role="radio"
                  aria-checked={mode === option.mode}
                  className={`${styles.modeBtn} ${mode === option.mode ? `${styles.modeOn} park-chip-on` : ''}`}
                  onClick={() => {
                    playClick();
                    onModeChange(option.mode);
                  }}
                >
                  {option.label}
                </button>
              ))}
            </RadioGroup>
          )}

          {clock && onClockChange && (
            <RadioGroup className={styles.clockRow} aria-label="Chess clock">
              {TIME_CONTROL_IDS.map(id => (
                <button
                  key={id}
                  role="radio"
                  aria-checked={clock === id}
                  className={`${styles.modeBtn} ${styles.clockBtn} ${clock === id ? `${styles.modeOn} park-chip-on` : ''}`}
                  onClick={() => {
                    playClick();
                    onClockChange(id);
                  }}
                >
                  <span>{TIME_CONTROLS[id].name}</span>
                  <span className={styles.clockShort}>{TIME_CONTROLS[id].short}</span>
                </button>
              ))}
            </RadioGroup>
          )}

          {color && onColorChange && (
            <RadioGroup className={`${styles.modeRow} ${styles.colorRow}`} aria-label="Your colour">
              {BOT_COLOR_CHOICES.map(option => (
                <button
                  key={option.id}
                  role="radio"
                  aria-checked={color === option.id}
                  className={`${styles.modeBtn} ${color === option.id ? `${styles.modeOn} park-chip-on` : ''}`}
                  onClick={() => {
                    playClick();
                    onColorChange(option.id);
                  }}
                >
                  {option.id === 'random' ? option.label : `Play ${option.label}`}
                </button>
              ))}
            </RadioGroup>
          )}

          <ul className={styles.list} role="list">
            {BOTS.map(bot => (
              <li key={bot.id}>
                <button
                  className={`${styles.card} ${!bot.available ? styles.cardLocked : ''}`}
                  onClick={() => {
                    if (!bot.available) return;
                    playClick();
                    onSelect(bot.id as BotId);
                  }}
                  disabled={!bot.available}
                  aria-disabled={!bot.available}
                >
                  <span className={styles.cardIcon} aria-hidden="true">
                    {bot.sprite ? <img src={bot.sprite} alt="" className={styles.cardSprite} /> : bot.icon}
                  </span>

                  <div className={styles.cardBody}>
                    <div className={styles.cardTop}>
                      <span className={styles.cardName}>{bot.name}</span>
                      <DifficultyPips level={bot.difficulty} />
                    </div>
                    <span className={styles.cardTagline}>{bot.tagline}</span>
                    <span className={styles.cardDesc}>{bot.description}</span>
                  </div>

                  {bot.available ? (
                    <span className={styles.cardPlay} aria-hidden="true">
                      {'>'}
                    </span>
                  ) : (
                    <span className={styles.badge}>SOON</span>
                  )}
                </button>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
