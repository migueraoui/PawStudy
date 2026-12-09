import { useId } from 'react';
import { plural, t } from '../../../i18n';
import { studyDayKey } from '../../../lib/date';
import { heatLevel, type DayCount } from '../statsData';
import { longDay, monthName } from './format';
import styles from './charts.module.css';
import { useRoving } from './useRoving';

/** Heat-map calendar: one column per week (Mon→Sun), single-hue ramp, today ringed. */
export function HeatCalendar({
  weeks,
  summary,
}: {
  weeks: (DayCount | null)[][];
  summary: string;
}) {
  const cells = weeks.flat();
  // keyboard: ← → move a week, ↑ ↓ move a day
  const r = useRoving(cells.length, { horizontal: 7, vertical: 1 });
  const tipId = useId();
  const today = studyDayKey();
  const lastReal = cells.reduce((acc, c, i) => (c ? i : acc), 0);
  const activeIdx = r.active === null ? null : Math.min(r.active, lastReal);
  const act = activeIdx === null ? null : cells[activeIdx];

  return (
    <figure className={styles.figure}>
      <div
        className={styles.months}
        aria-hidden
        style={{ gridTemplateColumns: `repeat(${weeks.length}, 1fr)` }}
      >
        {weeks.map((w, i) => {
          const first = w[0];
          const prev = weeks[i - 1]?.[0];
          const show = first && (!prev || first.key.slice(0, 7) !== prev.key.slice(0, 7));
          return <span key={i}>{show ? monthName(first.key) : ''}</span>;
        })}
      </div>
      <div className={styles.heatRow}>
        <div className={styles.weekdays} aria-hidden>
          {t.stats.weekdaysShort.map((d, i) => (
            <span key={i}>{d}</span>
          ))}
        </div>
        <div
          className={styles.heat}
          style={{ gridTemplateColumns: `repeat(${weeks.length}, 1fr)` }}
          tabIndex={0}
          role="group"
          aria-label={summary}
          aria-describedby={act ? tipId : undefined}
          onKeyDown={r.onKeyDown}
          onFocus={() => r.setActive((a) => a ?? lastReal)}
          onBlur={r.onBlur}
          onPointerLeave={() => r.setActive(null)}
        >
          {cells.map((c, i) =>
            c ? (
              <div
                key={c.key}
                className={styles.cell}
                data-level={heatLevel(c.count)}
                data-today={c.key === today || undefined}
                data-active={activeIdx === i || undefined}
                onPointerEnter={() => r.setActive(i)}
              />
            ) : (
              <div key={`empty-${i}`} className={styles.cellVoid} />
            ),
          )}
          {act && activeIdx !== null && (
            <div
              id={tipId}
              role="status"
              className={styles.tip}
              style={{
                insetInlineStart: `${((Math.floor(activeIdx / 7) + 0.5) / weeks.length) * 100}%`,
                insetBlockEnd: `calc(${((7 - (activeIdx % 7)) / 7) * 100}% + 6px)`,
              }}
            >
              <strong>{plural(act.count, t.stats.tooltipReviews)}</strong>
              <span>{longDay(act.key)}</span>
            </div>
          )}
        </div>
      </div>
      <figcaption className={styles.heatLegend}>
        <span>{t.stats.less}</span>
        {[0, 1, 2, 3, 4].map((l) => (
          <i key={l} className={styles.cell} data-level={l} aria-hidden />
        ))}
        <span>{t.stats.more}</span>
      </figcaption>
    </figure>
  );
}
