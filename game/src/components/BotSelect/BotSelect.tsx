import { ArrowRight, Hourglass, Layers, Swords, GraduationCap, Shuffle, Circle } from 'lucide-react';
import { RadioGroup } from '../../a11y/radioGroup';
import type { TimeControlId } from '@pigeon-chess/game-core';
import { TIME_CONTROL_IDS, TIME_CONTROLS } from '../../gameCoreLite';
import { playClick } from '../../sound';
import { BOTS, type BotId } from '../../opponents';
import { BOT_COLOR_CHOICES, type BotColorChoice } from '../../botColor';
import styles from './BotSelect.module.css';
import { SettingsGear } from '../SettingsGear/SettingsGear';
import { BackButton } from '../ParkUI/ParkUI';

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

const MODES: { mode: BotMatchMode; label: string; icon: typeof Layers }[] = [
  { mode: 'run', label: 'Modifier draft', icon: Layers },
  { mode: 'quick', label: 'Standard chess', icon: Swords },
  { mode: 'practice', label: 'Practice', icon: GraduationCap },
];

/** Difficulty words for the meter, by level (#bot cards). */
const SCOUT_REPORT = {
  egg: 'Erratic moves. Blind to mate.',
  chick: 'Greedy for easy captures.',
  pigeon: 'Reads three moves ahead.',
  magnus: 'Sees every trade through.',
};
const DIFFICULTY_WORDS = ['Easy', 'Medium', 'Hard', 'Expert'];

/** The difficulty meter: four bars, the filled ones in foil, and the level as a word. */
function DifficultyMeter({ level, max = 4 }: { level: number; max?: number }) {
  const word = DIFFICULTY_WORDS[Math.min(Math.max(level, 1), max) - 1];
  return (
    <span className={styles.meter} role="img" aria-label={`Difficulty: ${word}, ${level} of ${max}`}>
      <span className={styles.meterBars} aria-hidden="true">
        {Array.from({ length: max }, (_, i) => (
          <span key={i} className={`${styles.meterBar} ${i < level ? styles.meterBarOn : ''}`} />
        ))}
      </span>
      <span className={styles.meterWord} aria-hidden="true">
        {word}
      </span>
    </span>
  );
}

export default function BotSelect({
  onSelect,
  onBack,
  subtitle = 'Quick play - Standard chess - No modifiers',
  mode,
  onModeChange,
  clock,
  onClockChange,
  color,
  onColorChange,
}: BotSelectProps) {
  return (
    <main className={`${styles.root} menu-theme park-screen`}>
      <div className={styles.scroll}>
        <div className={styles.content}>
          <header className={styles.header}>
            <BackButton
              className={styles.backBtn}
              onClick={() => {
                playClick();
                onBack();
              }}
            />
            <div className={styles.heading}>
              <span className={styles.kicker}>Park duels</span>
              <h1 className={styles.title}>Choose opponent</h1>
              <p className={styles.sub}>{subtitle}</p>
            </div>
            {/* This screen scrolls in its own box, so the corner gear would sit over it: the gear lives in the header row instead. */}
            <SettingsGear inline className={styles.gear} />
          </header>

          <div className={styles.deck}>
            {mode && onModeChange && (
              <RadioGroup className={styles.modeRow} aria-label="Game type">
                {MODES.map((option) => (
                  <button
                    key={option.mode}
                    role="radio"
                    aria-checked={mode === option.mode}
                    className={`${styles.modeBtn} ${mode === option.mode ? styles.modeOn : ''}`}
                    onClick={() => {
                      playClick();
                      onModeChange(option.mode);
                    }}
                  >
                    <option.icon size={17} aria-hidden="true" /> {option.label}
                  </button>
                ))}
              </RadioGroup>
            )}

            {clock && onClockChange && (
              <RadioGroup className={styles.clockRow} aria-label="Chess clock">
                <Hourglass size={18} aria-hidden="true" />
                {TIME_CONTROL_IDS.map((id) => (
                  <button
                    key={id}
                    role="radio"
                    aria-checked={clock === id}
                    className={`${styles.modeBtn} ${styles.clockBtn} ${clock === id ? styles.modeOn : ''}`}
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
                {BOT_COLOR_CHOICES.map((option) => (
                  <button
                    key={option.id}
                    role="radio"
                    aria-checked={color === option.id}
                    className={`${styles.modeBtn} ${color === option.id ? styles.modeOn : ''}`}
                    onClick={() => {
                      playClick();
                      onColorChange(option.id);
                    }}
                  >
                    {option.id === 'random' ? (
                      <Shuffle size={16} aria-hidden="true" />
                    ) : (
                      <Circle fill={option.id === 'white' ? 'ivory' : '#070d18'} size={16} aria-hidden="true" />
                    )}
                    {option.id === 'random' ? option.label : `Play ${option.label.toLowerCase()}`}
                  </button>
                ))}
              </RadioGroup>
            )}
          </div>

          <ul className={styles.list} role="list">
            {BOTS.map((bot) => (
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
                  // One clear sentence per part; the text alone runs together in some screen readers.
                  aria-label={`${bot.name}. Difficulty: ${DIFFICULTY_WORDS[Math.min(Math.max(bot.difficulty, 1), 4) - 1]}. ${bot.tagline}. ${bot.description}${bot.available ? '' : ' Coming soon.'}`}
                >
                  <span className={styles.cardIcon} aria-hidden="true">
                    {bot.sprite ? <img src={bot.sprite} alt="" className={styles.cardSprite} /> : bot.icon}
                  </span>

                  <div className={styles.cardBody}>
                    <div className={styles.cardTop}>
                      <span className={styles.cardName}>{bot.name}</span>
                      <DifficultyMeter level={bot.difficulty} />
                    </div>

                    <span className={styles.cardDesc}>{SCOUT_REPORT[bot.id as BotId]}</span>
                  </div>

                  {bot.available ? (
                    <span className={styles.cardPlay} aria-hidden="true">
                      Challenge <ArrowRight size={16} />
                    </span>
                  ) : (
                    <span className={styles.badge}>Soon</span>
                  )}
                </button>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </main>
  );
}
