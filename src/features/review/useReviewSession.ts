import { useCallback, useEffect, useRef, useState } from 'react';
import type { Grade } from 'ts-fsrs';
import { useSettings } from '../../app/settingsContext';
import type { ReviewItem } from '../../content/types';
import type { ProgressRow } from '../../db/types';
import { db } from '../../db/db';
import { studyDayEnd } from '../../lib/date';
import { formatInterval } from '../../srs/format';
import { buildQueues, pickNext, queueCounts, type Queues } from '../../srs/queue';
import { GRADES, getScheduler, newCard, previewDue } from '../../srs/scheduler';
import type { AchievementId } from '../gamification/engine';
import { STREAK_MILESTONES } from '../gamification/engine';
import {
  dayLimits,
  grantDailyBonus,
  loadSession,
  recordAnswer,
  shuffled,
  undoAnswer,
  type SessionConfig,
  type SessionData,
  type UndoEntry,
} from './sessionCore';

export type Status = 'loading' | 'card' | 'wait' | 'done' | 'empty' | 'error';

export interface AnswerEvent {
  seq: number;
  rating: Grade;
  levelUp: number | null;
  unlocked: AchievementId[];
  milestone: number | null;
  freezeEarned: boolean;
}

export interface SessionStats {
  count: number;
  correct: number;
  xp: number;
  startedAt: number;
  endedAt: number;
  bonusXp: number;
}

interface HistoryEntry {
  undo: UndoEntry;
  item: ReviewItem;
  run: number;
  cramBefore: ReviewItem[] | null;
}

/**
 * State machine for one review session: picks the next item (FSRS queues or
 * shuffled cram list), records answers, and supports Anki-style undo.
 */
export function useReviewSession(config: SessionConfig) {
  const { settings, loaded } = useSettings();
  const [status, setStatus] = useState<Status>('loading');
  const [current, setCurrent] = useState<ReviewItem | null>(null);
  const [seq, setSeq] = useState(0);
  const [side, setSide] = useState<'front' | 'back'>('front');
  const [waitUntil, setWaitUntil] = useState<Date | null>(null);
  const [counts, setCounts] = useState({ new: 0, learning: 0, review: 0 });
  const [event, setEvent] = useState<AnswerEvent | null>(null);
  const [stats, setStats] = useState<SessionStats>(() => {
    const now = Date.now();
    return { count: 0, correct: 0, xp: 0, startedAt: now, endedAt: now, bonusXp: 0 };
  });
  const [canUndo, setCanUndo] = useState(false);
  const [deck, setDeck] = useState<SessionData['deck'] | null>(null);
  const [intervals, setIntervals] = useState<Record<Grade, string> | null>(null);
  const [currentProgress, setCurrentProgress] = useState<ProgressRow | null>(null);

  const dataRef = useRef<SessionData | null>(null);
  const cramRef = useRef<ReviewItem[]>([]);
  const historyRef = useRef<HistoryEntry[]>([]);
  const servedRef = useRef(0);
  const runRef = useRef(0);
  const shownAtRef = useRef(0);
  const busyRef = useRef(false);
  const settingsRef = useRef(settings);
  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  const computeQueues = useCallback((now: Date): Queues | null => {
    const data = dataRef.current;
    if (!data) return null;
    return buildQueues({
      items: data.items,
      progress: data.progress,
      now,
      dayEnd: studyDayEnd(now),
      ...dayLimits(data, settingsRef.current),
    });
  }, []);

  const show = useCallback(
    (item: ReviewItem) => {
      const now = new Date();
      const data = dataRef.current;
      const progress = data?.progress.get(item.itemId) ?? null;
      // Interval labels under the 4 buttons (study mode only), computed when the card is shown.
      if (config.mode === 'study') {
        const due = previewDue(getScheduler(settingsRef.current), progress ?? newCard(now), now);
        setIntervals(
          Object.fromEntries(GRADES.map((g) => [g, formatInterval(now, due[g])])) as Record<
            Grade,
            string
          >,
        );
      } else setIntervals(null);
      setCurrentProgress(progress);
      setCurrent(item);
      setSide('front');
      setStatus('card');
      setWaitUntil(null);
      setSeq((n) => n + 1);
      shownAtRef.current = now.getTime();
    },
    [config.mode],
  );

  /** Decide what comes next and update the screen. */
  const advance = useCallback(async () => {
    const now = new Date();
    if (config.mode === 'cram') {
      const next = cramRef.current[0];
      setCounts({ new: 0, learning: 0, review: cramRef.current.length });
      if (next) show(next);
      else {
        setCurrent(null);
        setStats((st) => ({ ...st, endedAt: Date.now() }));
        setStatus(servedRef.current > 0 ? 'done' : 'empty');
      }
      return;
    }
    const q = computeQueues(now);
    if (!q) return;
    setCounts(queueCounts(q));
    const pick = pickNext(q, servedRef.current, now);
    if (pick.kind === 'item') show(pick.item);
    else if (pick.kind === 'wait') {
      setCurrent(pick.item);
      setWaitUntil(pick.until);
      setStatus('wait');
    } else {
      setCurrent(null);
      if (servedRef.current > 0) {
        if (!config.section) {
          const bonus = await grantDailyBonus(db, now);
          if (bonus.xp > 0) {
            setStats((s) => ({ ...s, bonusXp: bonus.xp }));
            if (bonus.levelUp) {
              setEvent((e) => ({
                seq: (e?.seq ?? 0) + 1,
                rating: 3 as Grade,
                levelUp: bonus.levelUp,
                unlocked: [],
                milestone: null,
                freezeEarned: false,
              }));
            }
          }
        }
        setStats((st) => ({ ...st, endedAt: Date.now() }));
        setStatus('done');
      } else setStatus('empty');
    }
  }, [computeQueues, config.mode, config.section, show]);

  // Load once settings are known.
  useEffect(() => {
    if (!loaded) return;
    let cancelled = false;
    (async () => {
      try {
        const data = await loadSession(db, config);
        if (cancelled) return;
        dataRef.current = data;
        setDeck(data.deck);
        cramRef.current = config.mode === 'cram' ? shuffled(data.items) : [];
        await advance();
      } catch (e) {
        console.error(e);
        if (!cancelled) setStatus('error');
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded, config.deckId, config.section, config.mode]);

  // While waiting for a learning step, re-check when it becomes due.
  useEffect(() => {
    if (status !== 'wait' || !waitUntil) return;
    const ms = Math.max(1000, waitUntil.getTime() - Date.now() + 500);
    const timer = window.setTimeout(() => void advance(), Math.min(ms, 60_000));
    return () => window.clearTimeout(timer);
  }, [status, waitUntil, advance]);

  const reveal = useCallback(() => {
    if (status === 'card') setSide('back');
  }, [status]);

  const rate = useCallback(
    async (rating: Grade) => {
      const data = dataRef.current;
      if (!data || !current || busyRef.current || status !== 'card') return;
      busyRef.current = true;
      try {
        const correct = rating !== 1;
        const run = correct ? runRef.current + 1 : 0;
        const cramBefore = config.mode === 'cram' ? [...cramRef.current] : null;
        const res = await recordAnswer(db, {
          data,
          item: current,
          rating,
          settings: settingsRef.current,
          mode: config.mode,
          run,
          now: new Date(),
          durationMs: Date.now() - shownAtRef.current,
        });
        historyRef.current.push({ undo: res.undo, item: current, run: runRef.current, cramBefore });
        if (historyRef.current.length > 20) historyRef.current.shift();
        setCanUndo(true);
        runRef.current = run;
        servedRef.current += 1;
        if (config.mode === 'cram') {
          const [head, ...rest] = cramRef.current;
          cramRef.current = rating === 1 && head ? [...rest, head] : rest;
        }
        setStats((s) => ({
          ...s,
          count: s.count + 1,
          correct: s.correct + (correct ? 1 : 0),
          xp: s.xp + res.outcome.xp,
        }));
        setEvent((e) => ({
          seq: (e?.seq ?? 0) + 1,
          rating,
          levelUp: res.outcome.levelUp,
          unlocked: res.outcome.unlocked,
          milestone: correct && (STREAK_MILESTONES as readonly number[]).includes(run) ? run : null,
          freezeEarned: res.outcome.freezeEarned,
        }));
        await advance();
      } finally {
        busyRef.current = false;
      }
    },
    [advance, config.mode, current, status],
  );

  const undo = useCallback(async () => {
    const data = dataRef.current;
    const last = historyRef.current.pop();
    if (!data || !last || busyRef.current) return;
    busyRef.current = true;
    try {
      await undoAnswer(db, data, last.undo);
      runRef.current = last.run;
      servedRef.current = Math.max(0, servedRef.current - 1);
      if (last.cramBefore) cramRef.current = last.cramBefore;
      setStats((s) => ({
        ...s,
        count: Math.max(0, s.count - 1),
        correct: Math.max(0, s.correct - (last.undo.wasCorrect ? 1 : 0)),
        xp: Math.max(0, s.xp - last.undo.xp),
      }));
      setCanUndo(historyRef.current.length > 0);
      // the undone answer's reactions (level-up, achievement toast…) no longer apply
      setEvent(null);
      const q = config.mode === 'study' ? computeQueues(new Date()) : null;
      if (q) setCounts(queueCounts(q));
      show(last.item);
    } finally {
      busyRef.current = false;
    }
  }, [computeQueues, config.mode, show]);

  /** Show a learning card before its step is due (user chose « Revoir maintenant »). */
  const studyNow = useCallback(() => {
    if (status === 'wait' && current) show(current);
  }, [current, show, status]);

  return {
    status,
    current,
    seq,
    side,
    counts,
    intervals,
    event,
    stats,
    canUndo,
    waitUntil,
    deck,
    currentProgress,
    reveal,
    rate,
    undo,
    studyNow,
  };
}
