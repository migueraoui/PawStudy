import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router';
import { AnimatePresence } from 'motion/react';
import type { Grade } from 'ts-fsrs';
import { useSettings } from '../../app/settingsContext';
import { findDeckEntry } from '../../content/loader';
import { useCatalog } from '../../content/useContent';
import { fmt, t } from '../../i18n';
import { haptic } from '../../lib/haptics';
import { prefersReducedMotion } from '../../lib/motionPrefs';
import { sounds } from '../../lib/sound';
import { CardTransition } from '../../mascot/CardTransition';
import { DrPaw, type MascotState } from '../../mascot/DrPaw';
import { PlayLoop } from '../../mascot/PlayLoop';
import {
  PLAY_LOOPS,
  pickTransition,
  TRANSITION_MS,
  type PlayLoopKind,
  type TransitionVariant,
} from '../../mascot/transitions';
import { formatWait } from '../../srs/format';
import { Button } from '../../ui/Button';
import { LevelUpOverlay } from '../gamification/LevelUpOverlay';
import { useProfile } from '../gamification/useProfile';
import { useProfileName } from '../account/useProfileName';
import { CardBack, CardFront, QcmBody } from './CardFaces';
import { qcmCorrect } from './qcm';
import { ReviewIntro } from './ReviewIntro';
import { InfoSheet } from './InfoSheet';
import { RatingBar } from './RatingBar';
import styles from './ReviewScreen.module.css';
import { SessionSummary } from './SessionSummary';
import { EXIT_DIR, type ExitDir } from './exitDir';
import { SwipeCard } from './SwipeCard';
import { useReviewSession } from './useReviewSession';

const REACTION: Record<Grade, MascotState> = {
  1: 'again',
  2: 'hard',
  3: 'good',
  4: 'easy',
} as Record<Grade, MascotState>;
const RATING_KEY = { 1: 'again', 2: 'hard', 3: 'good', 4: 'easy' } as const;
/** What Dr. Paw says while he reacts to a rating. */
const REACTION_TEXT: Record<1 | 2 | 3 | 4, string> = {
  1: t.review.reactAgain,
  2: t.review.reactHard,
  3: t.review.reactGood,
  4: t.review.reactEasy,
};
/** How long Dr. Paw's reaction lasts: long enough to be noticed. */
const REACTION_MS = 2600;
const BIG_REACTION_MS = 3200;

/** /review without a deck: choose one first (Réviser → module picker). */
export default function ReviewScreen() {
  const [params] = useSearchParams();
  if (!params.get('deck'))
    return <Navigate to={params.get('mode') === 'cram' ? '/study?mode=cram' : '/study'} replace />;
  return <ReviewSession />;
}

function ReviewSession() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const config = useMemo(
    () => ({
      deckId: params.get('deck') ?? '',
      section: params.get('section') ?? undefined,
      mode: (params.get('mode') === 'cram' ? 'cram' : 'study') as 'study' | 'cram',
    }),
    [params],
  );
  const s = useReviewSession(config);
  const { settings } = useSettings();
  const profile = useProfile();
  const reduced = settings.reduceMotion || prefersReducedMotion();
  const mascotAnimated = settings.mascotAnimated && !reduced;
  const name = useProfileName();
  const catalogEntry = findDeckEntry(useCatalog(), config.deckId);
  // Intro before the first question (skipped with reduced motion)
  const [introDone, setIntroDone] = useState(false);
  const endIntro = useCallback(() => setIntroDone(true), []);
  const showIntro = !introDone && !reduced && (s.status === 'loading' || s.status === 'card');

  // Per-card UI state is tagged with the card's seq, so a new card starts fresh without effects.
  const [qcm, setQcm] = useState({ seq: 0, selected: [] as number[], validated: false });
  const selected = useMemo(() => (qcm.seq === s.seq ? qcm.selected : []), [qcm, s.seq]);
  const validated = qcm.seq === s.seq && qcm.validated;
  const [timers, setTimers] = useState({ seq: 0, playing: false, curious: false });
  const playing = timers.seq === s.seq && timers.playing;
  const curious = timers.seq === s.seq && timers.curious;
  const [loopOffset] = useState(() => Math.floor(Math.random() * PLAY_LOOPS.length));
  // step 5 is coprime with 6 loops: every loop comes round, never twice in a row
  const loopKind: PlayLoopKind = PLAY_LOOPS[(s.seq * 5 + loopOffset) % PLAY_LOOPS.length] ?? 'yarn';
  // Card exit / cat transitions
  const [exitDir, setExitDir] = useState<ExitDir>({ x: 1, y: 0 });
  const [variant, setVariant] = useState<TransitionVariant | null>(null);
  const [transitioning, setTransitioning] = useState(false);
  const [skipSignal, setSkipSignal] = useState(0);
  const lastVariant = useRef<TransitionVariant | null>(null);
  // Overlays
  // after a rating, the header undo button shows « ↶ Bien » for a few seconds
  const [undoHint, setUndoHint] = useState<{ id: number; label: string } | null>(null);
  // short-lived bubble next to Dr. Paw (« Carte restaurée »)
  const [notice, setNotice] = useState<{ id: number; text: string } | null>(null);
  const [live, setLive] = useState('');
  const [infoOpen, setInfoOpen] = useState(false);
  // Reactions derived from the last answer; timers only mark them as finished.
  const [expired, setExpired] = useState(0);
  const [dismissedLevel, setDismissedLevel] = useState(0);
  const [expiredBubble, setExpiredBubble] = useState(0);

  const item = s.current;
  const isQcm = item?.card.type === 'qcm';
  const onBack = s.side === 'back';
  const suggested: Grade | null =
    isQcm && validated && item ? ((qcmCorrect(item, selected) ? 3 : 1) as Grade) : null;

  const e = s.event;
  const reaction: MascotState | null =
    e && e.seq !== expired
      ? e.levelUp
        ? 'levelUp'
        : e.milestone
          ? 'streak'
          : REACTION[e.rating]
      : null;
  const levelUp = e?.levelUp && dismissedLevel !== e.seq ? e.levelUp : null;
  // Dr. Paw's speech bubble: news from the last answer first, else a short notice.
  const eventBubble = useMemo(() => {
    if (!e) return null;
    const msgs: string[] = [];
    if (e.milestone) msgs.push(fmt(t.review.bubbleMilestone, { n: e.milestone }));
    e.unlocked.forEach((a) =>
      msgs.push(fmt(t.review.bubbleAchievement, { name: t.achievements[a] })),
    );
    if (e.freezeEarned) msgs.push(t.review.bubbleFreeze);
    return msgs.length ? msgs : null;
  }, [e]);
  const bubble: string[] | null =
    eventBubble && e && expiredBubble !== e.seq ? eventBubble : notice ? [notice.text] : null;
  // while he reacts to a plain rating, Dr. Paw also says it (visual only: the rating is announced)
  const reactionText =
    reaction && e && !e.levelUp && !e.milestone && !bubble
      ? REACTION_TEXT[e.rating as 1 | 2 | 3 | 4]
      : null;

  // The bubble and the undo hint fade after a while (timers only, no state reset on render).
  useEffect(() => {
    if (!eventBubble || !e) return;
    const timer = window.setTimeout(() => setExpiredBubble(e.seq), 3800);
    return () => window.clearTimeout(timer);
  }, [eventBubble, e]);
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 2200);
    return () => window.clearTimeout(timer);
  }, [notice]);
  useEffect(() => {
    if (!undoHint) return;
    const timer = window.setTimeout(() => setUndoHint(null), 4000);
    return () => window.clearTimeout(timer);
  }, [undoHint]);

  // New card: play loop after 1.5 s, « curious » after 15 s.
  useEffect(() => {
    const seq = s.seq;
    const play = window.setTimeout(() => setTimers({ seq, playing: true, curious: false }), 1500);
    const cur = window.setTimeout(() => setTimers({ seq, playing: true, curious: true }), 15000);
    return () => {
      window.clearTimeout(play);
      window.clearTimeout(cur);
    };
  }, [s.seq]);

  // Side effects of an answer: level-up sound/haptic, and the end of the mascot reaction.
  useEffect(() => {
    if (!e) return;
    if (e.levelUp) {
      haptic('levelUp');
      sounds.chime();
    }
    // a trophy or a streak milestone rings just after the rating's own sound
    const sparkle =
      !e.levelUp && (e.unlocked.length > 0 || e.milestone)
        ? window.setTimeout(sounds.achievement, 250)
        : undefined;
    const timer = window.setTimeout(
      () => setExpired(e.seq),
      e.milestone || e.levelUp ? BIG_REACTION_MS : REACTION_MS,
    );
    return () => {
      window.clearTimeout(timer);
      window.clearTimeout(sparkle);
    };
  }, [e]);

  const finishTransition = useCallback(() => {
    setTransitioning(false);
    setSkipSignal((n) => n + 1);
  }, []);

  // Tap anywhere skips the cat transition instantly.
  useEffect(() => {
    if (!transitioning) return;
    const onDown = () => finishTransition();
    window.addEventListener('pointerdown', onDown, { capture: true });
    return () => window.removeEventListener('pointerdown', onDown, { capture: true });
  }, [transitioning, finishTransition]);

  const rate = useCallback(
    (g: Grade) => {
      if (!item || s.side !== 'back') return;
      setExitDir(EXIT_DIR[g]);
      if (settings.transitions === 'full' && !reduced) {
        const v = pickTransition(g, lastVariant.current);
        lastVariant.current = v;
        setVariant(v);
        setTransitioning(true);
        window.setTimeout(() => setTransitioning(false), TRANSITION_MS[v]);
      } else setVariant(null);
      haptic(g === 1 ? 'again' : 'rate');
      if (g === 4) sounds.purr();
      else if (g === 1) sounds.again();
      else sounds.tap();
      const label = t.ratings[RATING_KEY[g as 1 | 2 | 3 | 4]];
      setLive(
        s.intervals
          ? fmt(t.review.rated, { rating: label, interval: s.intervals[g] })
          : fmt(t.review.ratedCram, { rating: label }),
      );
      void s.rate(g).then(() => setUndoHint({ id: Date.now(), label }));
    },
    [item, reduced, s, settings.transitions],
  );

  const reveal = useCallback(() => {
    if (!item || s.side !== 'front') return;
    if (isQcm) {
      if (selected.length === 0) return;
      setQcm({ seq: s.seq, selected, validated: true });
      if (qcmCorrect(item, selected)) sounds.correct();
      else sounds.wrong();
    } else sounds.flip();
    haptic('tap');
    s.reveal();
  }, [isQcm, item, s, selected]);

  const undo = useCallback(() => {
    if (!s.canUndo) return;
    setUndoHint(null);
    void s.undo().then(() => setNotice({ id: Date.now(), text: t.review.undone }));
  }, [s]);

  // Keyboard: Space/Enter flip (or confirm QCM suggestion), 1–4 rate, Z undo.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement && e.target.type !== 'checkbox') return;
      if (e.metaKey || e.ctrlKey || e.altKey || infoOpen || levelUp || showIntro) return;
      const activation = e.key === ' ' || e.key === 'Enter';
      // a focused button, link or checkbox handles Space/Entrée itself (no double action)
      if (
        activation &&
        e.target instanceof Element &&
        e.target.closest('button, a, input, [role=button]')
      )
        return;
      if (activation) {
        if (s.side === 'front') {
          e.preventDefault();
          reveal();
        } else if (suggested) {
          e.preventDefault();
          rate(suggested);
        }
      } else if (['1', '2', '3', '4'].includes(e.key) && s.side === 'back') {
        rate(Number(e.key) as Grade);
      } else if (e.key === 'z' || e.key === 'Z') undo();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [infoOpen, levelUp, rate, reveal, s.side, showIntro, suggested, undo]);

  const mascotState: MascotState =
    reaction ??
    (s.status === 'empty' || s.status === 'wait'
      ? 'sleep'
      : onBack
        ? 'reveal'
        : curious
          ? 'curious'
          : playing && loopKind === 'hammer'
            ? 'hammer'
            : 'thinking');

  if (s.status === 'done') {
    return (
      <>
        <SessionSummary
          stats={s.stats}
          mode={config.mode}
          level={profile.level}
          streak={profile.streak}
          deckId={config.deckId}
          section={config.section}
        />
        {levelUp && e && (
          <LevelUpOverlay level={levelUp} onClose={() => setDismissedLevel(e.seq)} />
        )}
      </>
    );
  }

  const sectionTitle = config.section
    ? s.deck?.sections.find((x) => x.id === config.section)?.title
    : s.deck?.title;
  // header: the module as title, the course (deck) as subtitle
  const moduleTitle = catalogEntry?.module.title ?? t.review.title;
  const courseTitle = catalogEntry?.deck.title ?? s.deck?.title;

  return (
    <div className={styles.review} data-mode={config.mode}>
      <div className={styles.topWrap}>
        <header className={styles.top}>
          <Link to="/" className={styles.iconBtn} aria-label={t.review.close}>
            ✕
          </Link>
          <div className={styles.heading}>
            <p className={styles.moduleTitle}>{moduleTitle}</p>
            {courseTitle && <p className={styles.courseTitle}>{courseTitle}</p>}
          </div>
          <span
            className={styles.counts}
            aria-label={fmt(t.review.countsLabel, {
              new: s.counts.new,
              learning: s.counts.learning,
              review: s.counts.review,
            })}
          >
            {config.mode === 'study' ? (
              <>
                <b data-q="new">{s.counts.new}</b>
                <b data-q="learning">{s.counts.learning}</b>
                <b data-q="review">{s.counts.review}</b>
              </>
            ) : (
              <b data-q="review">{s.counts.review}</b>
            )}
          </span>
          <button
            type="button"
            className={styles.iconBtn}
            onClick={() => setInfoOpen(true)}
            disabled={!item}
            aria-label={t.review.info}
          >
            ⓘ
          </button>
          <button
            type="button"
            className={`${styles.iconBtn} ${styles.undoBtn}`}
            data-hint={undoHint && s.canUndo ? '' : undefined}
            onClick={undo}
            disabled={!s.canUndo}
            aria-label={t.review.undo}
            aria-keyshortcuts="z"
          >
            <span aria-hidden>↶</span>
            {undoHint && s.canUndo && (
              <span key={undoHint.id} className={styles.undoLabel} aria-hidden>
                {undoHint.label}
              </span>
            )}
          </button>
        </header>
        {config.mode === 'cram' && <p className={styles.cramBadge}>{t.review.cram}</p>}
      </div>

      <div className={styles.mascotZone}>
        <div
          className={styles.mascotGroup}
          data-reacting={reaction && mascotAnimated ? '' : undefined}
          aria-hidden
        >
          <DrPaw state={mascotState} level={profile.level} size={104} animated={mascotAnimated} />
          {s.status === 'card' && !onBack && playing && !reaction && !bubble && mascotAnimated && (
            <PlayLoop kind={loopKind} />
          )}
        </div>
        <div className={styles.bubbleSlot} role="status" aria-live="polite">
          {bubble && (
            <p key={bubble.join()} className={styles.bubble}>
              {bubble.map((m) => (
                <span key={m}>{m}</span>
              ))}
            </p>
          )}
          {reactionText && e && (
            <p
              key={`r${e.seq}`}
              className={`${styles.bubble} ${styles.reactBubble}`}
              data-rating={RATING_KEY[e.rating as 1 | 2 | 3 | 4]}
              aria-hidden
            >
              <span>{reactionText}</span>
            </p>
          )}
        </div>
      </div>

      <div className={styles.stage}>
        {s.status === 'loading' && (
          <div className={styles.skeletonCard} aria-label={t.review.loading} />
        )}
        {s.status === 'error' && <p className={styles.message}>{t.review.error}</p>}
        {s.status === 'empty' && (
          <div className={styles.message}>
            <h1>{t.review.sleepTitle}</h1>
            <p>{t.review.sleepBody}</p>
            <Button
              variant="secondary"
              onClick={() => navigate(`/review?deck=${config.deckId}&mode=cram`)}
            >
              {t.review.cramInstead}
            </Button>
          </div>
        )}
        {s.status === 'wait' && s.waitUntil && (
          <div className={styles.message}>
            <h1>{fmt(t.review.waitTitle, { time: formatWait(new Date(), s.waitUntil) })}</h1>
            <p>{t.review.waitBody}</p>
            <Button variant="secondary" onClick={s.studyNow}>
              {t.review.studyNow}
            </Button>
          </div>
        )}
        <AnimatePresence custom={exitDir} initial={false}>
          {s.status === 'card' && item && (
            <SwipeCard
              key={s.seq}
              exitDir={exitDir}
              label={item.card.type === 'qcm' ? item.card.question : t.review.cardRole}
              side={s.side}
              swipeEnabled={onBack}
              reduced={reduced}
              transitions={settings.transitions}
              variant={variant}
              skipSignal={skipSignal}
              onTap={() => {
                if (!isQcm) reveal();
              }}
              onSwipe={rate}
              front={<CardFront item={item} />}
              back={<CardBack item={item} />}
              single={
                isQcm ? (
                  <QcmBody
                    item={item}
                    selected={selected}
                    validated={validated}
                    onToggle={(i) => {
                      sounds.select();
                      setQcm({
                        seq: s.seq,
                        validated: false,
                        selected: selected.includes(i)
                          ? selected.filter((x) => x !== i)
                          : [...selected, i],
                      });
                    }}
                  />
                ) : undefined
              }
            />
          )}
        </AnimatePresence>
        {transitioning && variant && <CardTransition key={`tr${s.seq}`} variant={variant} />}
      </div>

      <footer className={styles.actions}>
        {s.status === 'card' && !onBack && (
          <Button
            block
            onClick={reveal}
            disabled={isQcm && selected.length === 0}
            aria-keyshortcuts="Space"
          >
            {isQcm ? t.review.validate : t.review.show}
          </Button>
        )}
        {s.status === 'card' && onBack && (
          <>
            {suggested && <p className={styles.suggestNote}>{t.review.qcmPreselect}</p>}
            <RatingBar intervals={s.intervals} onRate={rate} suggested={suggested} />
            <p className={styles.swipeHint} aria-hidden>
              {t.review.swipeHint}
            </p>
          </>
        )}
      </footer>

      <p className="visually-hidden" aria-live="polite">
        {live}
      </p>
      {infoOpen && item && (
        <InfoSheet
          item={item}
          progress={s.currentProgress}
          deck={s.deck}
          onClose={() => setInfoOpen(false)}
        />
      )}
      {levelUp && e && <LevelUpOverlay level={levelUp} onClose={() => setDismissedLevel(e.seq)} />}
      {showIntro && (
        <ReviewIntro
          title={sectionTitle ?? ''}
          subtitle={
            config.mode === 'cram'
              ? t.intro.cram
              : s.counts.new + s.counts.learning + s.counts.review > 0
                ? fmt(t.intro.cards, { n: s.counts.new + s.counts.learning + s.counts.review })
                : ''
          }
          name={name}
          level={profile.level}
          animated={mascotAnimated}
          onDone={endIntro}
        />
      )}
    </div>
  );
}
