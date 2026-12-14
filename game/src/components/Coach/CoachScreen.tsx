import { useState } from 'react';
import { CARD_LESSON_IDS, cardLesson, getLesson, type CoachLesson } from '@pigeon-chess/game-core';
import { ALL_MODIFIERS, GRADUATION, LIVE_MODIFIER_COUNT, lessonsOf, nextLesson, suggestedTrack, type CoachSave, type CoachTrack, type LessonOpener, type LessonSummary, type ListTrack } from '../../gameCoreLite';
import type { CoachActions } from '../../coach';
import type { AppSettings } from '../../settings';
import { playClick } from '../../sound';
import { CoachLine, CoachPortrait } from './CoachVoice';
import LessonPlayer from './LessonPlayer';
import CoachPrompt from './CoachPrompt';
import DraftLesson from './DraftLesson';
import ScreenLesson from './ScreenLesson';
import CardLessons from './CardLessons';
import styles from './Coach.module.css';
import { ParkPanel, ParkScreen, ParkTopBar } from '../ParkUI/ParkUI';

const TRACK_NAMES: Record<ListTrack, string> = { modifiers: 'Modifier School', basics: 'Chess Basics', tactics: 'Tactics' };
type Tab = ListTrack | 'cards' | 'more';

/**
 * The Modifiers section's cards, in the order the list shows them: by card type, and most
 * drafted first within a type. Continue and Next lesson follow the same order.
 */
const LESSON_CARDS = CARD_LESSON_IDS.map(id => ALL_MODIFIERS.find(card => card.id === id)!)
  .filter(Boolean)
  .map((card, index) => ({ card, index }))
  .sort((a, b) => a.card.category.localeCompare(b.card.category) || a.index - b.index)
  .map(({ card }) => card);
const CARD_ORDER = LESSON_CARDS.map(card => card.id);
/** Each tab's full name, shown as its tooltip. */
const TAB_NAMES: Record<Tab, string> = { modifiers: 'Modifier School', basics: 'Chess Basics', tactics: 'Tactics', cards: 'Modifier cards', more: 'More lessons' };
/** The tab names: short, so the five tabs fit on one line on a phone and in the 560px desktop panel (#1126). */
const TAB_SHORT: Record<Tab, string> = { modifiers: 'School', basics: 'Basics', tactics: 'Tactics', cards: 'Cards', more: 'More' };

/** What opens each later lesson (design section 4.3), said on its row until it opens. */
const OPENS: Record<LessonOpener, string> = {
  mastery3: 'Opens when a card reaches Mastery 3.',
  online: 'Opens on your first visit to Online.',
  team: 'Opens on your first visit to 2v1.',
};

interface CoachScreenProps {
  save: CoachSave;
  actions: CoachActions;
  settings: AppSettings;
  onBack: () => void;
  /** Starts a graduation match against Chick (M10, B10). */
  onGraduate: (track: CoachTrack) => void;
  /** Open this lesson straight away (a nudge's Show me). */
  startLesson?: string | null;
  /** Dev builds only: open this lesson object straight away (`?devScenario=`, devScenarios.ts). */
  startWith?: CoachLesson | null;
  /** Where the start lesson's end sends the player: the draft or match the nudge was shown in. */
  returnTo?: { label: string; short: string; onPick: () => void } | null;
  /** Is a later lesson open yet? Track lessons always are. */
  isOpen?: (lesson: LessonSummary) => boolean;
  /** A later lesson is open and not done or skipped: the More tab opens first and carries "New". */
  laterWaiting?: boolean;
}

/**
 * The Coach screen (design section 5.4): Modifier School, Chess Basics and Tactics,
 * each a list of short lessons, plus later lessons. Continue starts the next
 * open one. Every lesson can be replayed, done or skipped.
 */
export default function CoachScreen({ save, actions, settings, onBack, onGraduate, startLesson = null, startWith = null, returnTo = null, isOpen = () => true, laterWaiting = false }: CoachScreenProps) {
  const [tab, setTab] = useState<Tab>(() => {
    // A card lesson opens on the Modifiers tab.
    if (startLesson && cardLesson(startLesson)) return 'cards';
    const opening = startLesson ? getLesson(startLesson) : undefined;
    // A later lesson that just opened is what the Park dot is about: show it first.
    if (!opening && laterWaiting) return 'more';
    const track = opening?.track ?? suggestedTrack(save);
    if (track === 'later') return 'more';
    // A track with no lessons yet falls back to the other one, so there is always something to do.
    return lessonsOf(track).length > 0 ? track : 'modifiers';
  });
  const [open, setOpen] = useState<CoachLesson | null>(() => startWith ?? (startLesson ? getLesson(startLesson) ?? cardLesson(startLesson) ?? null : null));
  /** A graduation lesson waiting for the player to say Play. */
  const [graduating, setGraduating] = useState<CoachLesson | null>(null);

  function begin(lesson: CoachLesson) {
    playClick();
    if (lesson.kind === 'match') return setGraduating(lesson);
    setOpen(lesson);
  }

  /** The lesson after `id` in its track (or the card list) that is not done yet. */
  function after(id: string): CoachLesson | null {
    if (CARD_ORDER.includes(id)) {
      const nextCard = CARD_ORDER.slice(CARD_ORDER.indexOf(id) + 1).find(card => save.lessons[card]?.state !== 'done');
      return nextCard ? cardLesson(nextCard) ?? null : null;
    }
    const lesson = getLesson(id);
    if (!lesson) return null;
    const list = lessonsOf(lesson.track);
    const index = list.findIndex(item => item.id === id);
    const next = list.slice(index + 1).find(item => save.lessons[item.id]?.state !== 'done' && isOpen(item));
    return next ? getLesson(next.id) ?? null : null;
  }

  if (open && open.kind !== 'match') {
    const next = after(open.id);
    const common = {
      onBack: () => setOpen(null),
      onSkip: () => {
        actions.mark(open.id, 'skipped');
        // Skipping the nudge's lesson means "not now": straight back to the game it came from.
        if (open.id === startLesson && returnTo) returnTo.onPick();
        else setOpen(null);
      },
      onDone: () => actions.mark(open.id, 'done'),
      onNext: next ? () => {
        if (next.kind === 'match') {
          setOpen(null);
          setGraduating(next);
        } else setOpen(next);
      } : null,
      returnTo: open.id === startLesson ? returnTo : null,
    };
    if (open.kind === 'draft') return <DraftLesson key={open.id} lesson={open} {...common} />;
    if (open.kind === 'screen') return <ScreenLesson key={open.id} lesson={open} settings={settings} {...common} />;
    return <LessonPlayer key={open.id} lesson={open} settings={settings} card={CARD_LESSON_IDS.includes(open.id) ? open.id : null} {...common} />;
  }

  const track = tab === 'more' || tab === 'cards' ? null : tab;
  const lessons = track ? lessonsOf(track) : [];
  const upNext = track ? nextLesson(save, track) : null;
  const doneCount = lessons.filter(lesson => save.lessons[lesson.id]?.state === 'done').length;

  // The lesson list is a menu screen, so it wears the park skin like the others (#969). A lesson
  // itself stays blue, like a match.
  return (
    <ParkScreen as="div" className={`${styles.listRoot} menu-theme`}>
      {graduating?.kind === 'match' && (
        <CoachPrompt
          label={`${graduating.id} ${graduating.title}`}
          lines={graduating.lines}
          onDismiss={() => setGraduating(null)}
          choices={[
            { label: 'Play Chick', primary: true, onPick: () => onGraduate(graduating.track) },
            { label: 'Not now', onPick: () => setGraduating(null) },
          ]}
        />
      )}
      <ParkPanel className={styles.listPanel}>
      <ParkTopBar
        onBack={() => { playClick(); if (returnTo) returnTo.onPick(); else onBack(); }}
        backLabel={returnTo ? returnTo.short : 'Park'}
      />
      <h1 className={styles.listTitle}>Coach</h1>

      <div className={styles.intro}>
        <CoachPortrait size={64} />
        <div>
          <span className={`${styles.speaker} ${styles.listSpeaker}`}>Pigeon, Street Theory Grandmaster</span>
          <CoachLine text="Short lessons. Skip any of them. Nothing is locked." />
        </div>
      </div>

      <div className={styles.tabs} role="tablist" aria-label="Lesson tracks">
        {(['modifiers', 'basics', 'tactics', 'cards', 'more'] as const).map(id => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            className={tab === id ? styles.tabOn : styles.tab}
            title={TAB_NAMES[id]}
            onClick={() => { playClick(); setTab(id); }}
          >
            <span className={styles.tabName}>{TAB_SHORT[id]}</span>
            {id === 'more' && laterWaiting && <span className={styles.tabNew}>New</span>}
          </button>
        ))}
      </div>

      {track && lessons.length === 0 && (
        <p className={styles.empty}>{TRACK_NAMES[track]} is on its way. The Pigeon is still writing it on the chalkboard.</p>
      )}

      {track && lessons.length > 0 && (
        <>
          <div className={styles.continueRow}>
            {upNext ? (
              <button type="button" className={styles.primary} onClick={() => begin(getLesson(upNext.id)!)}>
                Continue: {upNext.id} {upNext.title}
              </button>
            ) : (
              <p className={styles.trackDone}>
                {doneCount === lessons.length ? `${TRACK_NAMES[track]}: all done.` : 'Every lesson is done or skipped. Replay any of them below.'}
              </p>
            )}
            <span className={styles.progress}>{doneCount} of {lessons.length} done</span>
          </div>
          <ol className={styles.lessonList}>
            {lessons.map(lesson => {
              const mark = save.lessons[lesson.id]?.state;
              const optional = track === 'basics' && save.placement === 'little' && lesson.id < 'B7' && lesson.id.length === 2;
              return (
                <li key={lesson.id}>
                  <button type="button" className={styles.lessonRow} onClick={() => begin(getLesson(lesson.id)!)}>
                    <span className={styles.rowId}>{lesson.id}</span>
                    <span className={styles.rowName}>
                      {lesson.title}
                      {(lesson.optional || optional) && <span className={styles.rowTag}>{lesson.optional ? 'for later' : 'optional'}</span>}
                      {track !== 'tactics' && lesson.id === GRADUATION[track] && <span className={styles.rowTag}>vs Chick</span>}
                    </span>
                    <span className={styles.rowMin}>{lesson.minutes} min</span>
                    <span className={mark === 'done' ? styles.stateDone : mark === 'skipped' ? styles.stateSkipped : styles.stateNew}>
                      <span aria-hidden="true">{mark === 'done' ? '✓' : mark === 'skipped' ? '–' : ''}</span>
                      <span className={styles.srOnly}>{mark === 'done' ? ', done' : mark === 'skipped' ? ', skipped' : ', not started'}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
          {upNext && (
            <button type="button" className={styles.skipTrack} onClick={() => { playClick(); actions.skipTrack(track); }}>
              Skip the rest of {TRACK_NAMES[track]}
            </button>
          )}
        </>
      )}

      {tab === 'cards' && (
        <CardLessons
          cards={LESSON_CARDS}
          save={save}
          waiting={Math.max(0, LIVE_MODIFIER_COUNT - LESSON_CARDS.length)}
          onOpen={id => { const lesson = cardLesson(id); if (lesson) setOpen(lesson); }}
        />
      )}

      {tab === 'more' && (
        <ol className={styles.lessonList}>
          {lessonsOf('later').map(lesson => {
            const mark = save.lessons[lesson.id]?.state;
            if (!isOpen(lesson)) {
              return (
                <li key={lesson.id} className={styles.laterRow}>
                  <span className={styles.rowName}>{lesson.title}</span>
                  <span className={styles.rowMin}>{lesson.opens ? OPENS[lesson.opens] : ''}</span>
                </li>
              );
            }
            return (
              <li key={lesson.id}>
                <button type="button" className={styles.lessonRow} onClick={() => begin(getLesson(lesson.id)!)}>
                  <span className={styles.rowId}>{lesson.id}</span>
                  <span className={styles.rowName}>{lesson.title}</span>
                  <span className={styles.rowMin}>{lesson.minutes} min</span>
                  <span className={mark === 'done' ? styles.stateDone : mark === 'skipped' ? styles.stateSkipped : styles.stateNew}>
                    <span aria-hidden="true">{mark === 'done' ? '✓' : mark === 'skipped' ? '–' : ''}</span>
                    <span className={styles.srOnly}>{mark === 'done' ? ', done' : mark === 'skipped' ? ', skipped' : ', not started'}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      )}
      </ParkPanel>
    </ParkScreen>
  );
}
