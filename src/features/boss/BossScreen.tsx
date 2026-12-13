import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { useSettings } from '../../app/settingsContext';
import { splitCourseTitle } from '../../content/courseTitle';
import { deckItems } from '../../content/items';
import { findDeckEntry } from '../../content/loader';
import type { DeckFile, ReviewItem } from '../../content/types';
import { useCatalog } from '../../content/useContent';
import { db } from '../../db/db';
import { getProfile } from '../../db/profile';
import { fmt, plural, t } from '../../i18n';
import { haptic } from '../../lib/haptics';
import { prefersReducedMotion } from '../../lib/motionPrefs';
import { setSoundEnabled, sounds } from '../../lib/sound';
import { DrPaw, type MascotState } from '../../mascot/DrPaw';
import { Button } from '../../ui/Button';
import { markdownInline } from '../../ui/markdownInline';
import { useProfileName } from '../account/useProfileName';
import { useProfile } from '../gamification/useProfile';
import { useDueCounts } from '../home/useDueCounts';
import { QcmBody } from '../review/CardFaces';
import { qcmCorrect } from '../review/qcm';
import { BossMonster, type BossState } from './BossMonster';
import {
  BOSS_HEARTS,
  bossUnlocked,
  pickBossQuestions,
  playTurn,
  recordBossWin,
  startBattle,
  starsFor,
  type Battle,
  type Outcome,
  type WinResult,
} from './bossRules';
import styles from './BossScreen.module.css';
import { useBossIdentity } from './useBossIdentity';

/** When Dr. Paw's paw (or the boss) lands: sounds, shakes and numbers are timed on it. */
const IMPACT_MS = 300;
/** « Question suivante » waits a moment, so a double tap cannot skip the explanation. */
const CONTINUE_MS = 650;

/** /boss/:deckId — the course's boss fight, once every card of the course has been studied. */
export default function BossScreen() {
  const { deckId = '' } = useParams();
  const entry = findDeckEntry(useCatalog(), deckId);
  const counts = useDueCounts(deckId);
  const boss = useBossIdentity(deckId);
  const course = entry ? splitCourseTitle(entry.deck.title).name : '';

  if (!entry) return <BossMessage deckId={deckId} title={t.boss.notFound} />;
  if (!counts) return <BossMessage deckId={deckId} title={t.boss.loading} busy />;
  if (!bossUnlocked(counts))
    return (
      <BossMessage deckId={deckId} title={t.boss.lockedTitle} color={boss.color} silhouette>
        <p>{t.boss.lockedBody}</p>
        <p className={styles.lockedCount}>
          {fmt(t.boss.lockedProgress, { n: counts.discovered, total: counts.total })}
        </p>
        <Link className={styles.linkButton} to={`/review?deck=${encodeURIComponent(deckId)}`}>
          {t.boss.studyCourse}
        </Link>
      </BossMessage>
    );
  return <BossFight deck={counts.deck} deckId={deckId} course={course} boss={boss} />;
}

function BossMessage({
  deckId,
  title,
  busy,
  color,
  silhouette,
  children,
}: {
  deckId: string;
  title: string;
  busy?: boolean;
  color?: number;
  silhouette?: boolean;
  children?: React.ReactNode;
}) {
  return (
    <main className={styles.message} aria-busy={busy || undefined}>
      <Link to={`/decks/${deckId}`} className={styles.close} aria-label={t.boss.close}>
        ✕
      </Link>
      {color !== undefined && (
        <BossMonster color={color} size={150} silhouette={silhouette} animated={false} />
      )}
      <h1>{title}</h1>
      {children}
    </main>
  );
}

type Phase = 'intro' | 'fight' | 'result';
interface Shot {
  seq: number;
  kind: 'hit' | 'crit' | 'hurt';
  damage: number;
}

function BossFight({
  deck,
  deckId,
  course,
  boss,
}: {
  deck: DeckFile;
  deckId: string;
  course: string;
  boss: { name: string; color: number };
}) {
  const navigate = useNavigate();
  const { settings, update } = useSettings();
  const profile = useProfile();
  const name = useProfileName();
  const reduced = settings.reduceMotion || prefersReducedMotion();
  const animated = settings.mascotAnimated && !reduced;

  const [round, setRound] = useState(0);
  const [questions, setQuestions] = useState<ReviewItem[] | null>(null);
  const [phase, setPhase] = useState<Phase>('intro');
  const [battle, setBattle] = useState<Battle>(() => startBattle(1));
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<number[]>([]);
  const [validated, setValidated] = useState(false);
  const [canContinue, setCanContinue] = useState(false);
  const [outcome, setOutcome] = useState<Outcome>('fighting');
  const [shot, setShot] = useState<Shot | null>(null);
  const [bossState, setBossState] = useState<BossState>('enter');
  const [pawState, setPawState] = useState<MascotState>('curious');
  const [log, setLog] = useState('');
  const [missed, setMissed] = useState<ReviewItem[]>([]);
  const [win, setWin] = useState<WinResult | null>(null);
  const timers = useRef<number[]>([]);
  const seq = useRef(0);
  const questionBox = useRef<HTMLElement>(null);
  const startBtn = useRef<HTMLButtonElement>(null);

  const later = useCallback(
    (ms: number, fn: () => void) => {
      timers.current.push(window.setTimeout(fn, reduced ? Math.min(ms, 50) : ms));
    },
    [reduced],
  );
  const clearTimers = () => {
    timers.current.forEach((id) => window.clearTimeout(id));
    timers.current = [];
  };
  useEffect(() => clearTimers, []);

  // A new set of questions for each round (the course's QCM, weak ones first in the draw).
  useEffect(() => {
    let live = true;
    void db.progress
      .where('deckId')
      .equals(deckId)
      .toArray()
      .then((rows) => {
        if (!live) return;
        const progress = new Map(rows.map((r) => [r.itemId, r]));
        const picked = pickBossQuestions(deckItems(deck), (id) => progress.get(id));
        setQuestions(picked);
        setBattle(startBattle(picked.length));
      });
    return () => {
      live = false;
    };
  }, [deck, deckId, round]);

  // The boss makes an entrance.
  useEffect(() => {
    if (phase !== 'intro' || !questions) return;
    startBtn.current?.focus();
    sounds.bossAppear();
    haptic('hurt');
    const id = window.setTimeout(() => setBossState('idle'), 1000);
    return () => window.clearTimeout(id);
  }, [phase, questions]);

  const item = questions?.[index] ?? null;
  const rage = battle.hp > 0 && battle.hp <= 2 && battle.maxHp > 2;

  const start = () => {
    sounds.fightStart();
    haptic('tap');
    setPhase('fight');
    setBossState('idle');
    setPawState('thinking');
    setLog(fmt(t.boss.logStart, { name: boss.name }));
  };

  const toggle = (i: number) => {
    if (validated) return;
    sounds.select();
    setSelected((s) => (s.includes(i) ? s.filter((x) => x !== i) : [...s, i]));
  };

  const attack = () => {
    if (!item || validated || selected.length === 0) return;
    const correct = qcmCorrect(item, selected);
    const turn = playTurn(battle, correct);
    const n = ++seq.current;
    setValidated(true);
    setCanContinue(false);
    setBattle(turn.battle);
    setOutcome(turn.outcome);
    later(CONTINUE_MS, () => setCanContinue(true));

    if (correct) {
      setShot({ seq: n, kind: turn.crit ? 'crit' : 'hit', damage: turn.damage });
      setPawState('hammer');
      sounds.strike(turn.crit);
      later(IMPACT_MS, () => {
        haptic(turn.crit ? 'crit' : 'hit');
        setBossState('hit');
      });
      const hitText = fmt(turn.crit ? t.boss.logCrit : t.boss.logHit, {
        name: boss.name,
        n: turn.damage,
      });
      // the boss gets angry once, when its health drops to 2 or less
      const enraged =
        turn.outcome === 'fighting' && battle.hp > 2 && turn.battle.hp <= 2 && battle.maxHp > 2;
      setLog(enraged ? `${hitText} ${fmt(t.boss.logRage, { name: boss.name })}` : hitText);
      later(IMPACT_MS + 450, () => {
        setPawState(turn.outcome === 'won' ? 'levelUp' : turn.crit ? 'easy' : 'good');
        setBossState(turn.outcome === 'won' ? 'ko' : 'idle');
      });
    } else {
      setShot({ seq: n, kind: 'hurt', damage: 0 });
      setMissed((m) => [...m, item]);
      setBossState('attack');
      sounds.counter();
      later(IMPACT_MS, () => {
        haptic('hurt');
        setPawState('again');
      });
      setLog(fmt(t.boss.logHurt, { name: boss.name }));
      later(650, () => setBossState('laugh'));
      // bring the explanation (under the options) into view: the right answer and why
      later(IMPACT_MS + 500, () => {
        const box = questionBox.current;
        if (box && box.scrollHeight > box.clientHeight)
          box.scrollTo({ top: box.scrollHeight, behavior: reduced ? 'auto' : 'smooth' });
      });
      if (turn.outcome === 'fighting') later(2000, () => setBossState('idle'));
    }

    if (turn.outcome === 'won') {
      const stars = starsFor(turn.battle);
      void db
        .transaction('rw', db.profile, async () => {
          const res = recordBossWin(await getProfile(db), deckId, stars, new Date());
          await db.profile.put(res.profile);
          return res;
        })
        .then(setWin);
      later(900, () => {
        sounds.victory();
        haptic('victory');
      });
    } else if (turn.outcome === 'lost') {
      later(900, () => {
        sounds.defeat();
        haptic('defeat');
      });
    }
  };

  const next = () => {
    if (!canContinue) return;
    clearTimers();
    if (outcome !== 'fighting') {
      setPhase('result');
      return;
    }
    sounds.tap();
    questionBox.current?.scrollTo({ top: 0 });
    setIndex((i) => i + 1);
    setSelected([]);
    setValidated(false);
    setShot(null);
    setBossState('idle');
    setPawState('thinking');
  };

  const replay = () => {
    clearTimers();
    setRound((r) => r + 1);
    setQuestions(null);
    setIndex(0);
    setSelected([]);
    setValidated(false);
    setCanContinue(false);
    setOutcome('fighting');
    setShot(null);
    setMissed([]);
    setWin(null);
    setBossState('enter');
    setPawState('curious');
    setPhase('intro');
  };

  const toggleSound = () => {
    const on = !settings.sound;
    // switch now (not when the setting has been saved), so the confirmation is heard
    setSoundEnabled(on);
    if (on) sounds.chime();
    void update({ sound: on });
  };
  const soundBtn = (
    <button
      type="button"
      className={styles.iconBtn}
      onClick={toggleSound}
      aria-label={settings.sound ? t.boss.soundOn : t.boss.soundOff}
      aria-pressed={settings.sound}
    >
      <span aria-hidden>{settings.sound ? '🔊' : '🔇'}</span>
    </button>
  );

  if (phase === 'result') {
    return (
      <BossResult
        won={outcome === 'won'}
        battle={battle}
        boss={boss}
        level={profile.level}
        name={name}
        missed={missed}
        win={win}
        animated={animated}
        onReplay={replay}
        onBack={() => navigate(`/decks/${deckId}`)}
      />
    );
  }

  return (
    <div className={styles.screen} data-reduced={reduced || undefined}>
      <header className={styles.top}>
        <Link to={`/decks/${deckId}`} className={styles.iconBtn} aria-label={t.boss.close}>
          ✕
        </Link>
        <div className={styles.heading}>
          <p className={styles.tag}>⚔️ {t.boss.tag}</p>
          <p className={styles.course}>{course}</p>
        </div>
        {soundBtn}
      </header>

      <section
        className={styles.arena}
        data-shake={shot?.kind === 'hurt' ? (shot.seq % 2 ? 'a' : 'b') : undefined}
        aria-label={boss.name}
      >
        <div className={styles.fighter} data-side="paw">
          <Hearts hearts={battle.hearts} shot={shot} />
          <div className={styles.sprite}>
            <DrPaw state={pawState} level={profile.level} size={88} animated={animated} />
            {battle.combo >= 2 && phase === 'fight' && (
              <span key={`c${battle.combo}`} className={styles.combo}>
                🔥 {fmt(t.boss.combo, { n: battle.combo })}
              </span>
            )}
          </div>
        </div>
        {shot && shot.kind !== 'hurt' && (
          <span key={`p${shot.seq}`} className={styles.projectile} data-crit={shot.kind === 'crit'}>
            🐾
          </span>
        )}
        <div className={styles.fighter} data-side="boss">
          <div className={styles.bossLabel}>
            <span className={styles.bossName}>{boss.name}</span>
            <HpBar battle={battle} name={boss.name} rage={rage} />
          </div>
          <div className={styles.sprite}>
            <BossMonster
              color={boss.color}
              state={phase === 'intro' ? 'idle' : bossState}
              rage={rage}
              size={112}
              animated={animated}
            />
            {shot && shot.kind !== 'hurt' && (
              <span key={`d${shot.seq}`} className={styles.damage} data-crit={shot.kind === 'crit'}>
                −{shot.damage}
                {shot.kind === 'crit' && <small>{t.boss.crit}</small>}
              </span>
            )}
          </div>
        </div>
        {shot?.kind === 'hurt' && <span key={`f${shot.seq}`} className={styles.flashHurt} />}
        {shot?.kind === 'crit' && <span key={`f${shot.seq}`} className={styles.flashCrit} />}
      </section>

      <p className={styles.log} role="status" aria-live="polite">
        {log}
      </p>

      <section
        ref={questionBox}
        className={styles.question}
        // focusable, so the explanation can be scrolled with a keyboard once the options are locked
        tabIndex={0}
        aria-label={fmt(t.boss.questionOf, { n: index + 1 })}
      >
        {phase === 'fight' && item && (
          <>
            <p className={styles.qNum}>{fmt(t.boss.questionOf, { n: index + 1 })}</p>
            <QcmBody item={item} selected={selected} validated={validated} onToggle={toggle} />
          </>
        )}
      </section>

      <footer className={styles.actions}>
        {phase === 'fight' && !validated && (
          <Button block onClick={attack} disabled={selected.length === 0}>
            ⚔️ {t.boss.attack}
          </Button>
        )}
        {phase === 'fight' && validated && (
          <Button
            block
            variant={outcome === 'fighting' ? 'secondary' : 'primary'}
            onClick={next}
            aria-disabled={!canContinue}
            className={styles.nextBtn}
            data-ready={canContinue || undefined}
          >
            {outcome === 'fighting' ? t.boss.next : t.boss.seeResult}
          </Button>
        )}
      </footer>

      {phase === 'intro' && (
        <div className={styles.intro} role="dialog" aria-modal="true" aria-labelledby="boss-name">
          <p className={styles.introTag}>{t.boss.appears}</p>
          <BossMonster
            color={boss.color}
            state={bossState === 'enter' ? 'enter' : 'idle'}
            size={170}
            animated={animated}
          />
          <h1 id="boss-name" className={styles.introName}>
            {boss.name}
          </h1>
          <p className={styles.introGuard}>{fmt(t.boss.guardian, { course })}</p>
          <ul className={styles.rules}>
            {t.boss.rules.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
          <p className={styles.rulesNote}>{t.boss.rulesNote}</p>
          {!settings.sound && (
            <button type="button" className={styles.soundHint} onClick={toggleSound}>
              🔊 {t.boss.soundHint}
            </button>
          )}
          <Button ref={startBtn} block onClick={start} disabled={!questions}>
            {t.boss.start}
          </Button>
        </div>
      )}
    </div>
  );
}

function Hearts({ hearts, shot }: { hearts: number; shot: Shot | null }) {
  return (
    <span
      className={styles.hearts}
      role="img"
      aria-label={fmt(t.boss.hearts, { n: hearts, max: BOSS_HEARTS })}
    >
      {Array.from({ length: BOSS_HEARTS }, (_, i) => {
        const full = i < hearts;
        // the heart lost by the last wrong answer breaks (after the boss lands its blow)
        const breaking = !full && i === hearts && shot?.kind === 'hurt';
        return (
          <svg
            key={breaking ? `b${shot?.seq}` : i}
            viewBox="0 0 24 22"
            className={styles.heart}
            data-full={full || undefined}
            data-break={breaking || undefined}
            aria-hidden
          >
            <path d="M12 21 C5 15 1 11.5 1 7 C1 3.5 3.7 1 7 1 C9.2 1 11 2.2 12 4 C13 2.2 14.8 1 17 1 C20.3 1 23 3.5 23 7 C23 11.5 19 15 12 21 Z" />
          </svg>
        );
      })}
    </span>
  );
}

function HpBar({ battle, name, rage }: { battle: Battle; name: string; rage: boolean }) {
  const ratio = Math.max(0, battle.hp) / Math.max(1, battle.maxHp);
  return (
    <span
      className={styles.hp}
      role="progressbar"
      aria-label={fmt(t.boss.bossHp, { name, hp: battle.hp, max: battle.maxHp })}
      aria-valuemin={0}
      aria-valuemax={battle.maxHp}
      aria-valuenow={Math.max(0, battle.hp)}
      data-rage={rage || undefined}
    >
      <span className={styles.hpTrail} style={{ transform: `scaleX(${ratio})` }} />
      <span className={styles.hpFill} style={{ transform: `scaleX(${ratio})` }} />
      <span className={styles.hpTicks} aria-hidden>
        {Array.from({ length: battle.maxHp - 1 }, (_, i) => (
          <i key={i} style={{ insetInlineStart: `${((i + 1) / battle.maxHp) * 100}%` }} />
        ))}
      </span>
    </span>
  );
}

/** Scattered confetti: spread across the width, falling at different times and speeds. */
const CONFETTI: CSSProperties[] = Array.from(
  { length: 36 },
  (_, i) =>
    ({
      '--x': `${((i * 37) % 100) * 0.97}%`,
      '--delay': `${0.6 + ((i * 13) % 36) * 0.055}s`,
      '--dur': `${2 + ((i * 7) % 5) * 0.25}s`,
    }) as CSSProperties,
);

function answerText(item: ReviewItem): string {
  if (item.card.type !== 'qcm') return '';
  const c = item.card;
  return c.answers.map((i) => c.options[i]).join(' · ');
}

function BossResult({
  won,
  battle,
  boss,
  level,
  name,
  missed,
  win,
  animated,
  onReplay,
  onBack,
}: {
  won: boolean;
  battle: Battle;
  boss: { name: string; color: number };
  level: number;
  name: string;
  missed: ReviewItem[];
  win: WinResult | null;
  animated: boolean;
  onReplay: () => void;
  onBack: () => void;
}) {
  const stars = won ? starsFor(battle) : 0;
  const heading = useRef<HTMLHeadingElement>(null);

  // stars land one by one, each with its note
  useEffect(() => {
    heading.current?.focus();
    if (!won) {
      sounds.bossLaugh();
      return;
    }
    const ids = Array.from({ length: stars }, (_, i) =>
      window.setTimeout(
        () => {
          sounds.star(i);
          haptic('tap');
        },
        animated ? 450 + i * 380 : 0,
      ),
    );
    return () => ids.forEach((id) => window.clearTimeout(id));
    // played once, when the result appears
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // a new trophy rings after the stars (the win is saved a moment after the last blow)
  const newTrophy = (win?.unlocked.length ?? 0) > 0;
  useEffect(() => {
    if (!newTrophy) return;
    const id = window.setTimeout(sounds.achievement, animated ? 1700 : 0);
    return () => window.clearTimeout(id);
  }, [newTrophy, animated]);

  return (
    <main
      className={styles.result}
      data-won={won || undefined}
      data-animated={animated || undefined}
    >
      {won && animated && (
        <div className={styles.confetti} aria-hidden>
          {CONFETTI.map((c, i) => (
            <span key={i} style={c} />
          ))}
        </div>
      )}
      <div className={styles.resultFighters} aria-hidden>
        <DrPaw state={won ? 'levelUp' : 'again'} level={level} size={120} animated={animated} />
        <BossMonster
          color={boss.color}
          state={won ? 'ko' : 'laugh'}
          size={96}
          animated={animated}
        />
      </div>
      <h1 ref={heading} tabIndex={-1} className={styles.resultTitle}>
        {won ? (name ? fmt(t.boss.wonTitleName, { name }) : t.boss.wonTitle) : t.boss.lostTitle}
      </h1>
      {won ? (
        <>
          <p className={styles.resultBody}>{fmt(t.boss.wonBody, { boss: boss.name })}</p>
          <p
            className={styles.stars}
            role="img"
            aria-label={plural(stars, t.boss.stars)}
            data-animated={animated || undefined}
          >
            {[0, 1, 2].map((i) => (
              <span
                key={i}
                data-on={i < stars || undefined}
                style={{ '--i': i } as CSSProperties}
                aria-hidden
              >
                ★
              </span>
            ))}
          </p>
          {win?.firstWin && <p className={styles.badge}>{t.boss.firstWin}</p>}
          {win && !win.firstWin && win.record && <p className={styles.badge}>{t.boss.newRecord}</p>}
          {win?.unlocked.map((a) => (
            <p key={a} className={styles.badge} data-kind="achievement">
              {fmt(t.review.bubbleAchievement, { name: t.achievements[a] })}
            </p>
          ))}
        </>
      ) : (
        <p className={styles.resultBody}>
          {plural(battle.hp, t.boss.lostBody)} {t.boss.lostTip}
        </p>
      )}
      <p className={styles.score}>
        {fmt(t.boss.score, { right: battle.right, n: battle.answered })}
      </p>

      {missed.length > 0 && (
        <details className={styles.missed} open={!won}>
          <summary>
            {t.boss.missedTitle} ({missed.length})
          </summary>
          <ul>
            {missed.map((m) => (
              <li key={m.itemId}>
                <p>{m.card.type === 'qcm' ? markdownInline(m.card.question, m.itemId) : null}</p>
                <p className={styles.missedAnswer}>
                  <b>{t.boss.missedAnswer} :</b> {markdownInline(answerText(m), `${m.itemId}a`)}
                </p>
              </li>
            ))}
          </ul>
        </details>
      )}

      <div className={styles.resultActions}>
        {won ? (
          <>
            <Button block onClick={onBack}>
              {t.boss.backCourse}
            </Button>
            <Button block variant="secondary" onClick={onReplay}>
              {t.boss.again}
            </Button>
          </>
        ) : (
          <>
            <Button block onClick={onReplay}>
              {t.boss.rematch}
            </Button>
            <Button block variant="secondary" onClick={onBack}>
              {t.boss.backCourse}
            </Button>
          </>
        )}
      </div>
    </main>
  );
}
