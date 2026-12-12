import { Suspense } from 'react';
import { Outlet } from 'react-router';
import { PwaPrompt } from '../ui/PwaPrompt';
import { TabBar } from '../ui/TabBar';
import styles from './AppLayout.module.css';
import { useScrollMemory } from './useScrollMemory';

function ScreenSkeleton() {
  return (
    <div className={styles.skeleton} aria-hidden>
      <div className={styles.skelTitle} />
      <div className={styles.skelBlock} />
      <div className={styles.skelBlock} />
    </div>
  );
}

export function AppLayout() {
  useScrollMemory();
  return (
    <>
      <main id="main" className={styles.main}>
        <Suspense fallback={<ScreenSkeleton />}>
          <Outlet />
        </Suspense>
      </main>
      <TabBar />
      <PwaPrompt />
    </>
  );
}
