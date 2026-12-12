import { useEffect } from 'react';
import { applyUpdate, dismissUpdate, hideOfflineReady, usePwaState } from '../app/pwaUpdate';
import { t } from '../i18n';
import { Button } from './Button';
import styles from './PwaPrompt.module.css';

/**
 * « Nouvelle version disponible » banner. It never blocks: the app stays fully
 * usable under it, and the new version is only loaded on « Mettre à jour ».
 * « Plus tard » hides it (the update stays in Réglages).
 */
export function PwaPrompt() {
  const { needRefresh, dismissed, offlineReady } = usePwaState();
  const showUpdate = needRefresh && !dismissed;

  // « Hors ligne prêt » is informative only: hide it by itself after a few seconds.
  useEffect(() => {
    if (!offlineReady || needRefresh) return;
    const timer = window.setTimeout(hideOfflineReady, 4000);
    return () => window.clearTimeout(timer);
  }, [offlineReady, needRefresh]);

  if (!showUpdate && !(offlineReady && !needRefresh)) return null;

  return (
    <div className={styles.toast} role="status" aria-live="polite">
      <p className={styles.text}>
        {showUpdate ? (
          <>
            <strong>{t.pwa.updateAvailable}</strong>
            <span>{t.pwa.updateHint}</span>
          </>
        ) : (
          t.pwa.offlineReady
        )}
      </p>
      <div className={styles.actions}>
        {showUpdate && (
          <Button variant="primary" onClick={applyUpdate}>
            {t.pwa.reload}
          </Button>
        )}
        <Button variant="ghost" onClick={showUpdate ? dismissUpdate : hideOfflineReady}>
          {showUpdate ? t.pwa.later : t.pwa.dismiss}
        </Button>
      </div>
    </div>
  );
}
