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

/**
 * Samsung Internet: its dark mode repaints sites in dark colours whatever they declare,
 * so the chosen theme can only be kept by opening PawStudy elsewhere (the Android app
 * opens in Chrome when the phone has it).
 */
export const isSamsungInternet = (ua: string = navigator.userAgent): boolean =>
  /SamsungBrowser\//.test(ua);

/** « Chrome 143 », « Samsung Internet 28 »…: shown in Réglages to tell what the app runs in. */
export function browserName(ua: string = navigator.userAgent): string | null {
  const known: [RegExp, string][] = [
    [/SamsungBrowser\/(\d+)/, 'Samsung Internet'],
    [/EdgA?\/(\d+)/, 'Edge'],
    [/OPR\/(\d+)/, 'Opera'],
    [/Firefox\/(\d+)/, 'Firefox'],
    [/Chrome\/(\d+)/, 'Chrome'],
    [/Version\/(\d+)[\d.]* .*Safari\//, 'Safari'],
  ];
  for (const [pattern, name] of known) {
    const major = pattern.exec(ua)?.[1];
    if (major) return `${name} ${major}`;
  }
  return null;
}
