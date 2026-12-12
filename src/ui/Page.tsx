import type { ReactNode } from 'react';
import { Link } from 'react-router';
import styles from './Page.module.css';

/** Standard screen frame: centred column, safe areas, room for the tab bar. */
export function Page({
  title,
  children,
  hideTitle = false,
  back,
}: {
  title: string;
  children: ReactNode;
  hideTitle?: boolean;
  /** link to the parent screen, shown above the title */
  back?: { to: string; label: string };
}) {
  return (
    <section className={styles.page} aria-labelledby="page-title">
      {back && (
        <Link to={back.to} className={styles.back}>
          <span aria-hidden>‹</span> {back.label}
        </Link>
      )}
      <h1 id="page-title" className={hideTitle ? 'visually-hidden' : styles.title}>
        {title}
      </h1>
      {children}
    </section>
  );
}
