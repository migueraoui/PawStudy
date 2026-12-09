import { t } from '../../../i18n';
import type { DayCount } from '../statsData';
import { longDay } from './format';
import styles from './charts.module.css';

/** The table twin of a chart: every value, without hover. */
export function DataTable({ rows, valueLabel }: { rows: DayCount[]; valueLabel: string }) {
  return (
    <details className={styles.details}>
      <summary>{t.stats.showTable}</summary>
      <table className={styles.table}>
        <thead>
          <tr>
            <th scope="col">{t.stats.dateCol}</th>
            <th scope="col">{valueLabel}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.key}>
              <td>{longDay(r.key)}</td>
              <td>{r.count}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  );
}
