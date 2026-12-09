import type { ReactNode } from 'react';
import styles from './Page.module.css';

/** Standard screen frame: centred column, safe areas, room for the tab bar. */
export function Page({
  title,
  children,
  hideTitle = false,
}: {
  title: string;
  children: ReactNode;
  hideTitle?: boolean;
}) {
  return (
    <section className={styles.page} aria-labelledby="page-title">
      <h1 id="page-title" className={hideTitle ? 'visually-hidden' : styles.title}>
        {title}
      </h1>
      {children}
    </section>
  );
}
