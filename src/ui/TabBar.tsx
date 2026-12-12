import { useEffect } from 'react';
import { Link, useLocation } from 'react-router';
import { t } from '../i18n';
import { prefersReducedMotion } from '../lib/motionPrefs';
import { DecksIcon, HomeIcon, ReviewIcon, SettingsIcon, StatsIcon } from './icons';
import styles from './TabBar.module.css';

const TABS = [
  { to: '/', label: t.nav.home, Icon: HomeIcon },
  { to: '/study', label: t.nav.review, Icon: ReviewIcon },
  { to: '/decks', label: t.nav.decks, Icon: DecksIcon },
  { to: '/stats', label: t.nav.stats, Icon: StatsIcon },
  { to: '/settings', label: t.nav.settings, Icon: SettingsIcon },
] as const;

/** The tab a path belongs to: /decks/m/neuro is in Decks. */
function tabOf(pathname: string): string | null {
  if (pathname === '/') return '/';
  return (
    TABS.find((tab) => tab.to !== '/' && (pathname === tab.to || pathname.startsWith(`${tab.to}/`)))
      ?.to ?? null
  );
}

/** Where each tab was left (path + query), for this app session. */
const lastPath = new Map<string, string>();

/**
 * Bottom navigation. Like a phone's native tabs: a tab reopens where it was
 * left (Decks → Neurologique stays open); tapping the tab you are on goes
 * back to its first screen, and on that screen scrolls back to the top.
 */
export function TabBar() {
  const { pathname, search } = useLocation();
  const active = tabOf(pathname);

  useEffect(() => {
    if (active) lastPath.set(active, pathname + search);
  }, [active, pathname, search]);

  return (
    <nav className={styles.bar} aria-label={t.nav.label}>
      <ul className={styles.list}>
        {TABS.map(({ to, label, Icon }) => {
          const isActive = active === to;
          return (
            <li key={to}>
              <Link
                to={isActive ? to : (lastPath.get(to) ?? to)}
                aria-current={isActive ? 'page' : undefined}
                className={isActive ? `${styles.tab} ${styles.active}` : styles.tab}
                onClick={(e) => {
                  if (isActive && pathname === to) {
                    e.preventDefault();
                    window.scrollTo({
                      top: 0,
                      behavior: prefersReducedMotion() ? 'instant' : 'smooth',
                    });
                  }
                }}
              >
                <Icon className={styles.icon} />
                <span className={styles.label}>{label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
