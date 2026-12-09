import { useId } from 'react';
import { plural } from '../../../i18n';
import type { DayCount } from '../statsData';
import { longDay, niceMax, shortDay } from './format';
import styles from './charts.module.css';
import { useRoving } from './useRoving';

/** One-series column chart over days (single hue, hairline grid, value tooltip on hover/focus). */
export function ColumnChart({
  data,
  label,
  summary,
  tooltip,
  height = 120,
}: {
  data: DayCount[];
  label: string;
  summary: string;
  /** singular / plural tooltip text, e.g. ['{n} révision', '{n} révisions'] */
  tooltip: readonly [string, string];
  height?: number;
}) {
  const r = useRoving(data.length);
  const tipId = useId();
  const max = Math.max(0, ...data.map((d) => d.count));
  const top = niceMax(max);
  const peak = max > 0 ? data.findIndex((d) => d.count === max) : -1;
  const act = r.active === null ? null : data[r.active];
  const mid = Math.floor((data.length - 1) / 2);

  return (
    <figure className={styles.figure}>
      <div
        className={styles.plotWrap}
        tabIndex={0}
        role="group"
        aria-label={`${label}. ${summary}`}
        aria-describedby={act ? tipId : undefined}
        onKeyDown={r.onKeyDown}
        onFocus={r.onFocus}
        onBlur={r.onBlur}
        onPointerMove={(e) => r.setActive(r.pointerSlot(e, data.length))}
        onPointerLeave={() => r.setActive(null)}
      >
        <div className={styles.yAxis} aria-hidden style={{ blockSize: height }}>
          <span>{top}</span>
          <span>{top / 2}</span>
          <span>0</span>
        </div>
        <div className={styles.plot} style={{ blockSize: height }}>
          <div className={styles.grid} aria-hidden>
            <i />
            <i />
            <i />
          </div>
          {data.map((d, i) => (
            <div key={d.key} className={styles.slot} data-active={r.active === i || undefined}>
              {d.count > 0 && (
                <div className={styles.col} style={{ blockSize: `${(d.count / top) * 100}%` }}>
                  {i === peak && r.active === null && (
                    <span className={styles.capLabel} aria-hidden>
                      {d.count}
                    </span>
                  )}
                </div>
              )}
            </div>
          ))}
          {act && r.active !== null && (
            <div
              id={tipId}
              role="status"
              className={styles.tip}
              style={{ insetInlineStart: `${((r.active + 0.5) / data.length) * 100}%` }}
            >
              <strong>{plural(act.count, tooltip)}</strong>
              <span>{longDay(act.key)}</span>
            </div>
          )}
        </div>
        <div className={styles.xAxis} aria-hidden>
          <span>{shortDay(data[0]?.key ?? '')}</span>
          <span>{shortDay(data[mid]?.key ?? '')}</span>
          <span>{shortDay(data.at(-1)?.key ?? '')}</span>
        </div>
      </div>
    </figure>
  );
}
