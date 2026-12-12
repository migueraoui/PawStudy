import { useMemo } from 'react';
import type { ReviewItem } from '../../content/types';
import { t } from '../../i18n';
import { renderCloze } from '../../srs/cloze';
import { Markdown } from '../../ui/Markdown';
import { markdownInline } from '../../ui/markdownInline';
import { shuffledOrder } from './qcm';
import styles from './ReviewScreen.module.css';

function Cloze({ item, revealed }: { item: ReviewItem; revealed: boolean }) {
  if (item.card.type !== 'cloze') return null;
  const parts = renderCloze(item.card.text, item.clozeIndex ?? 1, revealed);
  return (
    <p className={styles.cardText}>
      {parts.map((p, i) => {
        if (p.kind === 'text') return <span key={i}>{markdownInline(p.value, `c${i}`)}</span>;
        if (p.kind === 'blank')
          return (
            <span key={i} className={styles.blank} aria-label={t.review.blank}>
              {p.hint ? `[${p.hint}]` : '[ … ]'}
            </span>
          );
        return (
          <mark key={i} className={styles.clozeAnswer}>
            {p.value}
          </mark>
        );
      })}
    </p>
  );
}

export function CardFront({ item }: { item: ReviewItem }) {
  const c = item.card;
  if (c.type === 'cloze') return <Cloze item={item} revealed={false} />;
  if (c.type === 'basic') return <Markdown className={styles.cardText} text={c.front} />;
  return null;
}

export function CardBack({ item }: { item: ReviewItem }) {
  const c = item.card;
  return (
    <>
      {c.type === 'basic' && (
        <>
          <Markdown className={styles.cardQuestionSmall} text={c.front} />
          <hr className={styles.divider} />
          <Markdown className={styles.cardText} text={c.back} />
          {c.image && (
            <img className={styles.cardImage} src={c.image.src} alt={c.image.alt} loading="lazy" />
          )}
        </>
      )}
      {c.type === 'cloze' && <Cloze item={item} revealed />}
      {c.extra && <Markdown className={styles.extra} text={c.extra} />}
    </>
  );
}

interface QcmProps {
  item: ReviewItem;
  selected: number[];
  validated: boolean;
  onToggle: (index: number) => void;
}

export function QcmBody({ item, selected, validated, onToggle }: QcmProps) {
  const c = item.card;
  // A new option order each time the card is shown, so the answer is never learnt
  // by its place (the deck files often list the right options first). Answers keep
  // their original indexes: only the display order and the letters change.
  const order = useMemo(
    () => shuffledOrder(item.card.type === 'qcm' ? item.card.options.length : 0),
    [item],
  );
  if (c.type !== 'qcm') return null;
  const letters = 'ABCDEFGH';
  return (
    <div className={styles.qcm}>
      <Markdown className={styles.cardText} text={c.question} />
      <fieldset className={styles.qcmOptions} disabled={validated}>
        <legend className="visually-hidden">{t.review.qcmLegend}</legend>
        {order.map((i, pos) => {
          const opt = c.options[i] ?? '';
          const isSel = selected.includes(i);
          const isAns = c.answers.includes(i);
          const state = !validated
            ? isSel
              ? 'selected'
              : 'idle'
            : isAns
              ? 'correct'
              : isSel
                ? 'wrong'
                : 'idle';
          return (
            <label key={i} className={styles.qcmOption} data-state={state}>
              <input
                type="checkbox"
                checked={isSel}
                onChange={() => onToggle(i)}
                className="visually-hidden"
              />
              <span className={styles.qcmLetter} aria-hidden>
                {letters[pos]}
              </span>
              <span className={styles.qcmText}>{markdownInline(opt, `o${i}`)}</span>
              {validated && (isAns || isSel) && (
                <span
                  className={styles.qcmMark}
                  aria-label={isAns ? t.review.correct : t.review.wrong}
                >
                  {isAns ? '✓' : '✗'}
                </span>
              )}
            </label>
          );
        })}
      </fieldset>
      {validated && <Markdown className={styles.explanation} text={c.explanation} />}
      {validated && c.extra && <Markdown className={styles.extra} text={c.extra} />}
    </div>
  );
}
