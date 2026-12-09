import { useEffect } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { t } from '../i18n';
import { Button } from './Button';
import styles from './PwaPrompt.module.css';

/** « Nouvelle version disponible » / « Fonctionne hors ligne » toast from the service worker. */
export function PwaPrompt() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    offlineReady: [offlineReady, setOfflineReady],
    updateServiceWorker,
  } = useRegisterSW();

  // « Hors ligne prêt » is informative only: hide it by itself after a few seconds.
  useEffect(() => {
    if (!offlineReady || needRefresh) return;
    const timer = window.setTimeout(() => setOfflineReady(false), 4000);
    return () => window.clearTimeout(timer);
  }, [offlineReady, needRefresh, setOfflineReady]);

  if (!needRefresh && !offlineReady) return null;

  const close = () => {
    setNeedRefresh(false);
    setOfflineReady(false);
  };

  return (
    <div className={styles.toast} role="status" aria-live="polite">
      <p className={styles.text}>{needRefresh ? t.pwa.updateAvailable : t.pwa.offlineReady}</p>
      <div className={styles.actions}>
        {needRefresh && (
          <Button variant="primary" onClick={() => void updateServiceWorker(true)}>
            {t.pwa.reload}
          </Button>
        )}
        <Button variant="ghost" onClick={close}>
          {t.pwa.dismiss}
        </Button>
      </div>
    </div>
  );
}
