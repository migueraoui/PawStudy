import { NavLink } from 'react-router';
import { t } from '../i18n';
import { DecksIcon, HomeIcon, ReviewIcon, SettingsIcon, StatsIcon } from './icons';
import styles from './TabBar.module.css';

const TABS = [
  { to: '/', label: t.nav.home, Icon: HomeIcon, end: true },
  { to: '/review', label: t.nav.review, Icon: ReviewIcon, end: false },
  { to: '/decks', label: t.nav.decks, Icon: DecksIcon, end: false },
  { to: '/stats', label: t.nav.stats, Icon: StatsIcon, end: false },
  { to: '/settings', label: t.nav.settings, Icon: SettingsIcon, end: false },
] as const;

export function TabBar() {
  return (
    <nav className={styles.bar} aria-label={t.nav.label}>
      <ul className={styles.list}>
        {TABS.map(({ to, label, Icon, end }) => (
          <li key={to}>
            <NavLink
              to={to}
              end={end}
              className={({ isActive }) =>
                isActive ? `${styles.tab} ${styles.active}` : styles.tab
              }
            >
              <Icon className={styles.icon} />
              <span className={styles.label}>{label}</span>
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
