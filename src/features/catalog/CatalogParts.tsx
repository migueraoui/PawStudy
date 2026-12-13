import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { splitCourseTitle } from '../../content/courseTitle';
import type { DeckEntry, ModuleEntry } from '../../content/types';
import { fmt, plural, t } from '../../i18n';
import { BrainIcon, HeartIcon, LungsIcon } from '../../ui/icons';
import { BOSS_MIN_QCM, bossStars, bossUnlocked } from '../boss/bossRules';
import { ProgressRing } from '../../ui/ProgressRing';
import type { DeckCounts } from '../home/useDueCounts';
import { Highlight } from './Highlight';
import { isOpen, type ModuleSummary } from './useCatalogData';
import styles from './catalog.module.css';

/** Decks tab (browse, progress) or Réviser tab (start a session). */
export type Kind = 'decks' | 'study';

const ICONS = { brain: BrainIcon, heart: HeartIcon, lungs: LungsIcon } as const;
const C = t.catalog;
const P = t.picker;
const NO_TOKENS: readonly string[] = [];

function moduleHref(kind: Kind, moduleId: string, cram: boolean) {
  return kind === 'decks'
    ? `/decks/m/${moduleId}`
    : `/study/${moduleId}${cram ? '?mode=cram' : ''}`;
}

function courseHref(kind: Kind, deckId: string, cram: boolean) {
  return kind === 'decks'
    ? `/decks/${deckId}`
    : `/review?deck=${encodeURIComponent(deckId)}${cram ? '&mode=cram' : ''}`;
}

const pct = (seen: number, total: number) => Math.round((seen / Math.max(1, total)) * 100);

/** A module as one tappable card: its courses stay one tap away instead of one long page. */
export function ModuleCard({
  kind,
  mod,
  summary,
  cram = false,
  tokens = NO_TOKENS,
  level = 2,
}: {
  kind: Kind;
  mod: ModuleEntry;
  summary: ModuleSummary | null;
  cram?: boolean;
  tokens?: readonly string[];
  level?: 2 | 3;
}) {
  const Icon = ICONS[mod.icon] ?? BrainIcon;
  const Heading = level === 2 ? 'h2' : 'h3';
  const open = isOpen(mod);
  const courses = plural(mod.decks.length, C.courses);
  let meta = courses;
  if (summary) {
    const cards = plural(summary.total, C.cards);
    if (kind === 'decks')
      meta = `${courses} · ${cards} · ${fmt(C.seenPct, { n: pct(summary.seen, summary.total) })}`;
    else if (cram) meta = `${courses} · ${cards}`;
    // the due count has its own bubble on the right
    else if (summary.due === 0) meta = `${courses} · ${C.upToDate}`;
  }
  const body = (
    <>
      <span className={styles.modIcon}>
        <Icon />
      </span>
      <span className={styles.modText}>
        <Heading className={styles.modTitle}>
          <Highlight text={mod.title} tokens={tokens} />
        </Heading>
        {open && <span className={styles.meta}>{meta}</span>}
        {open && (
          <span className={styles.bar} aria-hidden>
            <span style={{ inlineSize: `${summary ? pct(summary.seen, summary.total) : 0}%` }} />
          </span>
        )}
      </span>
      {open && kind === 'study' && !cram && summary && summary.due > 0 && (
        <span className={styles.dueBubble}>
          <b>{summary.due}</b>
          <small>{C.dueShort}</small>
        </span>
      )}
      {open ? (
        <span aria-hidden className={styles.chev}>
          ›
        </span>
      ) : (
        <span className={styles.badge}>{t.decks.soon}</span>
      )}
    </>
  );
  return open ? (
    <Link to={moduleHref(kind, mod.id, cram)} className={styles.moduleCard}>
      {body}
    </Link>
  ) : (
    <div className={styles.moduleCard} data-soon="" aria-disabled>
      {body}
    </div>
  );
}

/** One course: number badge, title, today's numbers. */
export function CourseRow({
  kind,
  deck,
  counts,
  cram = false,
  tokens = NO_TOKENS,
  caption,
  section,
  achievements,
}: {
  kind: Kind;
  deck: DeckEntry;
  counts: DeckCounts | undefined;
  /** the profile's achievements, for the course's boss chip (Decks tab) */
  achievements?: Record<string, string>;
  cram?: boolean;
  tokens?: readonly string[];
  /** module name, shown in search results */
  caption?: string;
  /** section title that matched the search */
  section?: string;
}) {
  const { num, name } = splitCourseTitle(deck.title);
  const due = counts ? counts.new + counts.learning + counts.review : 0;
  const hot = kind === 'study' && (cram || !counts || due > 0);

  let meta: ReactNode = '…';
  if (counts && kind === 'decks') {
    meta = (
      <>
        {fmt(C.seen, { seen: counts.seen, total: counts.total })}
        {due > 0 && (
          <>
            {' · '}
            <b data-q="new">{counts.new}</b> <b data-q="learning">{counts.learning}</b>{' '}
            <b data-q="review">{counts.review}</b>
          </>
        )}
      </>
    );
  } else if (counts) {
    meta = cram
      ? fmt(P.cramMeta, { n: counts.total })
      : due === 0
        ? P.nothingDue
        : fmt(P.dueMeta, { n: due });
  }

  return (
    <Link
      to={courseHref(kind, deck.id, cram)}
      className={styles.course}
      data-hot={hot ? '' : undefined}
    >
      <span className={styles.num}>
        {num ? (
          <>
            <small>{C.courseLabel}</small>
            <b>{num}</b>
          </>
        ) : (
          <b aria-hidden>{name.charAt(0)}</b>
        )}
      </span>
      <span className={styles.courseText}>
        {caption && <span className={styles.caption}>{caption}</span>}
        <span className={styles.courseTitle}>
          <Highlight text={name} tokens={tokens} />
        </span>
        {section && (
          <span className={styles.sectionHit}>
            § <Highlight text={section} tokens={tokens} />
          </span>
        )}
        <span className={styles.meta}>{meta}</span>
        {kind === 'decks' && counts && achievements && (
          <BossChip deckId={deck.id} counts={counts} achievements={achievements} />
        )}
      </span>
      {kind === 'decks' && counts && (
        <ProgressRing
          ratio={counts.seen / Math.max(1, counts.total)}
          size={40}
          label={`${pct(counts.seen, counts.total)} %`}
        />
      )}
      {kind === 'study' && counts && !cram && due > 0 && (
        <span className={styles.counts} aria-hidden>
          <b data-q="new">{counts.new}</b>
          <b data-q="learning">{counts.learning}</b>
          <b data-q="review">{counts.review}</b>
        </span>
      )}
      <span aria-hidden className={styles.chev}>
        ›
      </span>
    </Link>
  );
}

/** « ⚔️ Boss prêt » once the whole course is discovered, then « 🏆 ★★☆ » once beaten. */
function BossChip({
  deckId,
  counts,
  achievements,
}: {
  deckId: string;
  counts: DeckCounts;
  achievements: Record<string, string>;
}) {
  if (counts.qcm < BOSS_MIN_QCM) return null;
  const stars = bossStars(achievements, deckId);
  if (stars > 0)
    return (
      <span className={styles.bossChip} data-boss="beaten">
        🏆 {t.boss.chipBeaten}{' '}
        <span role="img" aria-label={plural(stars, t.boss.stars)}>
          {'★'.repeat(stars)}
          <span className={styles.starOff}>{'★'.repeat(3 - stars)}</span>
        </span>
      </span>
    );
  if (!bossUnlocked(counts)) return null;
  return (
    <span className={styles.bossChip} data-boss="ready">
      ⚔️ {t.boss.chipReady}
    </span>
  );
}

/** Séance du jour / Révision libre. */
export function ModeSwitch({
  cram,
  onChange,
}: {
  cram: boolean;
  onChange: (cram: boolean) => void;
}) {
  return (
    <div className={styles.modes} role="radiogroup" aria-label={P.modeLabel}>
      {[false, true].map((m) => (
        <button
          key={String(m)}
          type="button"
          role="radio"
          aria-checked={cram === m}
          className={styles.mode}
          onClick={() => onChange(m)}
        >
          <span className={styles.modeName}>{m ? P.cram : P.study}</span>
          <span className={styles.modeHint}>{m ? P.cramHint : P.studyHint}</span>
        </button>
      ))}
    </div>
  );
}
