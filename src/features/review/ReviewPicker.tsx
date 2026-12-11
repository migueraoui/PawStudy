import { Link, useSearchParams } from 'react-router';
import { useSettings } from '../../app/settingsContext';
import { useCatalog } from '../../content/useContent';
import { fmt, t } from '../../i18n';
import { prefersReducedMotion } from '../../lib/motionPrefs';
import { DrPaw } from '../../mascot/DrPaw';
import { BrainIcon, HeartIcon, LungsIcon } from '../../ui/icons';
import { Page } from '../../ui/Page';
import { useProfileName } from '../account/useProfileName';
import { useProfile } from '../gamification/useProfile';
import { useDueCounts } from '../home/useDueCounts';
import styles from './ReviewPicker.module.css';

const ICONS = { brain: BrainIcon, heart: HeartIcon, lungs: LungsIcon } as const;
const P = t.picker;

function DeckChoice({ deckId, title, cram }: { deckId: string; title: string; cram: boolean }) {
  const c = useDueCounts(deckId);
  const due = c ? c.new + c.learning + c.review : 0;
  const meta = !c
    ? '…'
    : cram
      ? fmt(P.cramMeta, { n: c.total })
      : due === 0
        ? P.nothingDue
        : fmt(P.dueMeta, { n: due });
  return (
    <Link
      to={`/review?deck=${encodeURIComponent(deckId)}${cram ? '&mode=cram' : ''}`}
      className={styles.deck}
      data-empty={!cram && c && due === 0 ? '' : undefined}
    >
      <span className={styles.deckText}>
        <span className={styles.deckTitle}>{title}</span>
        <span className={styles.meta}>{meta}</span>
      </span>
      {c && !cram && due > 0 && (
        <span className={styles.counts} aria-hidden>
          <b data-q="new">{c.new}</b>
          <b data-q="learning">{c.learning}</b>
          <b data-q="review">{c.review}</b>
        </span>
      )}
      <span aria-hidden className={styles.go}>
        ›
      </span>
    </Link>
  );
}

/** Réviser: pick a module and a deck (and study or free review) before the session starts. */
export default function ReviewPicker() {
  const [params, setParams] = useSearchParams();
  const cram = params.get('mode') === 'cram';
  const modules = [...useCatalog().modules].sort((a, b) => a.order - b.order);
  const name = useProfileName();
  const profile = useProfile();
  const { settings } = useSettings();
  const animated = settings.mascotAnimated && !settings.reduceMotion && !prefersReducedMotion();

  return (
    <Page title={t.nav.review}>
      <header className={styles.hero}>
        <DrPaw state="curious" level={profile.level} size={88} animated={animated} />
        <p className={styles.bubble}>
          <strong>{name ? fmt(P.titleName, { name }) : P.title}</strong>
          <span>{P.sub}</span>
        </p>
      </header>

      <div className={styles.modes} role="radiogroup" aria-label={P.modeLabel}>
        {[false, true].map((m) => (
          <button
            key={String(m)}
            type="button"
            role="radio"
            aria-checked={cram === m}
            className={styles.mode}
            onClick={() => setParams(m ? { mode: 'cram' } : {}, { replace: true })}
          >
            <span className={styles.modeName}>{m ? P.cram : P.study}</span>
            <span className={styles.modeHint}>{m ? P.cramHint : P.studyHint}</span>
          </button>
        ))}
      </div>

      <ul className={styles.list}>
        {modules.map((mod) => {
          const Icon = ICONS[mod.icon] ?? BrainIcon;
          const soon = mod.comingSoon || mod.decks.length === 0;
          return (
            <li key={mod.id} className={styles.module} data-soon={soon ? '' : undefined}>
              <h2 className={styles.moduleHead}>
                <span className={styles.icon}>
                  <Icon />
                </span>
                <span className={styles.moduleTitle}>{mod.title}</span>
                {soon && <span className={styles.badge}>{t.decks.soon}</span>}
              </h2>
              {!soon &&
                mod.decks.map((d) => (
                  <DeckChoice key={d.id} deckId={d.id} title={d.title} cram={cram} />
                ))}
            </li>
          );
        })}
      </ul>
    </Page>
  );
}
