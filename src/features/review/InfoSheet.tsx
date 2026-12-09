import { useEffect, useRef } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { fsrs } from 'ts-fsrs';
import type { DeckFile, ReviewItem } from '../../content/types';
import { db } from '../../db/db';
import type { ProgressRow } from '../../db/types';
import { fmt, t } from '../../i18n';
import styles from './ReviewScreen.module.css';

const RATING_NAMES = ['', 'Encore', 'Difficile', 'Bien', 'Facile'];
const dateFmt = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeStyle: 'short' });
const dayFmt = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short' });
const nf = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 });

/** FSRS details for the current item: stability, difficulty, retrievability, history. */
export function InfoSheet({
  item,
  progress,
  deck,
  onClose,
}: {
  item: ReviewItem;
  progress: ProgressRow | null;
  deck: DeckFile | null;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const history = useLiveQuery(
    () => db.revlog.where('itemId').equals(item.itemId).reverse().sortBy('review'),
    [item.itemId],
  );

  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal?.();
    return () => d?.close?.();
  }, []);

  const r =
    progress && progress.state !== 0
      ? fsrs().get_retrievability(progress, new Date(), false)
      : null;
  const section = deck?.sections.find((s) => s.id === item.section)?.title;

  return (
    <dialog
      ref={ref}
      className={styles.sheet}
      onClose={onClose}
      onCancel={onClose}
      aria-labelledby="info-title"
    >
      <h2 id="info-title">{t.info.title}</h2>
      <dl className={styles.infoGrid}>
        <dt>{t.info.section}</dt>
        <dd>{section}</dd>
        <dt>{t.info.state}</dt>
        <dd>{t.info.states[progress?.state ?? 0]}</dd>
        {progress && progress.state !== 0 && (
          <>
            <dt>{t.info.stability}</dt>
            <dd>{fmt(t.info.days, { n: nf.format(progress.stability) })}</dd>
            <dt>{t.info.difficulty}</dt>
            <dd>{nf.format(progress.difficulty)} / 10</dd>
            <dt>{t.info.retrievability}</dt>
            <dd>{r !== null ? `${Math.round(r * 100)} %` : '–'}</dd>
            <dt>{t.info.due}</dt>
            <dd>{dateFmt.format(new Date(progress.due))}</dd>
            <dt>{t.info.reps}</dt>
            <dd>{progress.reps}</dd>
            <dt>{t.info.lapses}</dt>
            <dd>{progress.lapses}</dd>
          </>
        )}
      </dl>
      {item.card.source && (
        <p className={styles.sourceNote}>{fmt(t.info.source, { page: item.card.source.page })}</p>
      )}
      <h3>{t.info.history}</h3>
      {history && history.length > 0 ? (
        <ol className={styles.history}>
          {history.slice(0, 10).map((h) => (
            <li key={h.id}>
              <span>{dayFmt.format(new Date(h.review))}</span>
              <span data-r={h.rating}>{RATING_NAMES[h.rating]}</span>
              {h.mode === 'cram' && <span className={styles.cramTag}>libre</span>}
            </li>
          ))}
        </ol>
      ) : (
        <p className={styles.sourceNote}>{t.info.none}</p>
      )}
      <form method="dialog">
        <button className={styles.sheetClose}>{t.info.close}</button>
      </form>
    </dialog>
  );
}
