import { useEffect } from 'react';
import styles from './Toast.module.css';

export interface ToastData {
  id: number;
  message: string;
  action?: { label: string; run: () => void };
  ms?: number;
}

/** Small bottom toast (non-blocking, announced politely). */
export function Toast({ toast, onClose }: { toast: ToastData | null; onClose: () => void }) {
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(onClose, toast.ms ?? 4000);
    return () => window.clearTimeout(timer);
  }, [toast, onClose]);

  return (
    <div className={styles.region} role="status" aria-live="polite">
      {toast && (
        <div key={toast.id} className={styles.toast}>
          <span>{toast.message}</span>
          {toast.action && (
            <button
              type="button"
              className={styles.action}
              onClick={() => {
                toast.action?.run();
                onClose();
              }}
            >
              {toast.action.label}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
