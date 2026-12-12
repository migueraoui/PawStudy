/**
 * The Android app (android/) is a Trusted Web Activity: Chrome showing this
 * site full screen. It opens `/?source=twa`; Chrome also reports the app as
 * the referrer (`android-app://…`). Remembered so later loads know it too.
 */
const KEY = 'ps.twa';

export function rememberTwaLaunch(): void {
  try {
    const fromApp =
      new URLSearchParams(location.search).get('source') === 'twa' ||
      document.referrer.startsWith('android-app://');
    if (fromApp) localStorage.setItem(KEY, '1');
  } catch {
    /* private mode */
  }
}

export function isTwa(): boolean {
  try {
    return localStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
}

export const isAndroid = (): boolean => /Android/i.test(navigator.userAgent);
