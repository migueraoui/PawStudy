import { useSyncExternalStore } from 'react';
import { registerSW } from 'virtual:pwa-register';

/**
 * Service-worker updates, app-wide. A new version downloads in the background and
 * WAITS: the running app keeps working untouched until « Mettre à jour » is
 * tapped (or the app is fully closed and reopened). Nothing reloads on its own.
 */
export interface PwaState {
  /** a new version is downloaded and waiting */
  needRefresh: boolean;
  /** the banner was closed with « Plus tard » */
  dismissed: boolean;
  offlineReady: boolean;
}

const HOUR = 60 * 60 * 1000;
const CHECK_EVERY = HOUR;
/** after « Plus tard », offer again when the app comes back after this long */
const REMIND_AFTER = 4 * HOUR;

let state: PwaState = { needRefresh: false, dismissed: false, offlineReady: false };
let dismissedAt = 0;
let apply: ((reload?: boolean) => Promise<void>) | null = null;
const listeners = new Set<() => void>();

function set(patch: Partial<PwaState>) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}

/** Register the service worker once and look for new versions now and then. */
export function startPwa() {
  if (apply || typeof window === 'undefined') return;
  let lastCheck = Date.now();
  apply = registerSW({
    onNeedRefresh: () => set({ needRefresh: true, dismissed: false }),
    onOfflineReady: () => set({ offlineReady: true }),
    onRegisteredSW(_url, registration) {
      if (!registration) return;
      const check = () => {
        if (!navigator.onLine || registration.installing) return;
        lastCheck = Date.now();
        void registration.update().catch(() => undefined);
      };
      window.setInterval(check, CHECK_EVERY);
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState !== 'visible') return;
        // back in the app: look again (at most every 15 min)…
        if (Date.now() - lastCheck > 15 * 60 * 1000) check();
        // …and bring back a banner closed long ago
        if (state.needRefresh && state.dismissed && Date.now() - dismissedAt > REMIND_AFTER) {
          set({ dismissed: false });
        }
      });
    },
  });
}

/** Switch to the waiting version (reloads the page). */
export function applyUpdate() {
  void apply?.(true);
}

/** « Plus tard »: hide the banner; the update stays available in Réglages. */
export function dismissUpdate() {
  dismissedAt = Date.now();
  set({ dismissed: true });
}

export function hideOfflineReady() {
  set({ offlineReady: false });
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function usePwaState(): PwaState {
  return useSyncExternalStore(
    subscribe,
    () => state,
    () => state,
  );
}
