/**
 * Daily revision reminder: standard Web Push (no Firebase Messaging SDK).
 * The phone subscribes with our VAPID public key (Firestore `content/push`, made by
 * scripts/ci-keys.ts); the subscription is kept in
 * Firestore `users/{uid}/push/{deviceId}`, and a scheduled GitHub workflow
 * (scripts/send-reminders.ts) sends one notification a day. In the Android app
 * (Trusted Web Activity) Chrome hands the notification to the app.
 */

/** Local hour of the daily reminder (scripts/reminder-core.ts sends it). */
export const REMINDER_HOUR = 19;

/** What Firestore keeps for one phone. */
export interface PushDevice {
  subscription: PushSubscriptionJSON;
  /** IANA time zone of the phone, e.g. Africa/Algiers */
  tz: string;
  hour: number;
  enabled: true;
  updatedAt: number;
  ua?: string;
}

export type PushState = 'unsupported' | 'denied' | 'on' | 'off';

/** Where the subscription is stored: the signed-in account's cloud. */
export interface PushStore {
  /** VAPID public key (base64url) */
  publicKey(): Promise<string>;
  save(id: string, device: PushDevice): Promise<void>;
  remove(id: string): Promise<void>;
}

const E2E = import.meta.env.VITE_E2E === '1';
/** this phone's subscription when the e2e build fakes the push service */
const FAKE_SUB = 'ps.fakePushSub';
/** last day this phone's subscription was saved again (YYYY-MM-DD) */
const REFRESHED = 'ps.pushRefreshed';

export const pushSupported = (): boolean =>
  typeof window !== 'undefined' &&
  'Notification' in window &&
  'serviceWorker' in navigator &&
  (E2E || 'PushManager' in window);

const ls = {
  get: (k: string) => {
    try {
      return localStorage.getItem(k);
    } catch {
      return null;
    }
  },
  set: (k: string, v: string | null) => {
    try {
      if (v === null) localStorage.removeItem(k);
      else localStorage.setItem(k, v);
    } catch {
      /* private mode */
    }
  },
};

function keyBytes(base64url: string): Uint8Array<ArrayBuffer> {
  const pad = '='.repeat((4 - (base64url.length % 4)) % 4);
  const raw = atob((base64url + pad).replace(/-/g, '+').replace(/_/g, '/'));
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

const sameBytes = (a: Uint8Array, b: Uint8Array) =>
  a.length === b.length && a.every((v, i) => v === b[i]);

/** Stable id of a subscription (Firestore document id). */
export async function deviceId(endpoint: string): Promise<string> {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(endpoint));
  return Array.from(new Uint8Array(hash).slice(0, 12), (b) => b.toString(16).padStart(2, '0')).join(
    '',
  );
}

const registration = async (): Promise<ServiceWorkerRegistration> => {
  const ready = navigator.serviceWorker.ready;
  const timeout = new Promise<never>((_, reject) =>
    window.setTimeout(() => reject(new Error('no service worker')), 15000),
  );
  return Promise.race([ready, timeout]);
};

/** This phone's current subscription, if any. */
async function current(): Promise<PushSubscriptionJSON | null> {
  if (E2E) {
    const raw = ls.get(FAKE_SUB);
    return raw ? (JSON.parse(raw) as PushSubscriptionJSON) : null;
  }
  const reg = await registration();
  const sub = await reg.pushManager.getSubscription();
  return sub ? sub.toJSON() : null;
}

async function subscribe(store: PushStore): Promise<PushSubscriptionJSON> {
  if (E2E) {
    const sub: PushSubscriptionJSON = {
      endpoint: `https://fake.push.invalid/${crypto.randomUUID()}`,
      keys: { p256dh: 'fake', auth: 'fake' },
    };
    ls.set(FAKE_SUB, JSON.stringify(sub));
    return sub;
  }
  const [reg, key] = await Promise.all([registration(), store.publicKey()]);
  const wanted = keyBytes(key);
  let sub = await reg.pushManager.getSubscription();
  const had = sub?.options.applicationServerKey;
  if (sub && had && !sameBytes(new Uint8Array(had), wanted)) {
    // subscribed with an older key: the sender could not reach it any more
    await sub.unsubscribe();
    sub = null;
  }
  sub ??= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: wanted });
  return sub.toJSON();
}

async function unsubscribe(): Promise<void> {
  if (E2E) {
    ls.set(FAKE_SUB, null);
    return;
  }
  const reg = await registration();
  const sub = await reg.pushManager.getSubscription();
  await sub?.unsubscribe();
}

const device = (subscription: PushSubscriptionJSON): PushDevice => ({
  subscription,
  tz: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Africa/Algiers',
  hour: REMINDER_HOUR,
  enabled: true,
  updatedAt: Date.now(),
  ua: navigator.userAgent.slice(0, 200),
});

const today = () => new Date().toLocaleDateString('sv-SE');

/** What the settings switch shows. */
export async function pushState(): Promise<PushState> {
  if (!pushSupported()) return 'unsupported';
  if (Notification.permission === 'denied') return 'denied';
  if (Notification.permission !== 'granted') return 'off';
  try {
    return (await current()) ? 'on' : 'off';
  } catch {
    return 'off';
  }
}

/** Ask for permission, subscribe this phone and save it to the account. */
export async function enablePush(store: PushStore): Promise<PushState> {
  if (!pushSupported()) return 'unsupported';
  const permission =
    Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
  if (permission === 'denied') return 'denied';
  if (permission !== 'granted') return 'off';
  const sub = await subscribe(store);
  if (!sub.endpoint) throw new Error('no endpoint');
  await store.save(await deviceId(sub.endpoint), device(sub));
  ls.set(REFRESHED, today());
  return 'on';
}

/** Stop reminders on this phone (and forget it in the account). */
export async function disablePush(store: PushStore | null): Promise<PushState> {
  if (!pushSupported()) return 'unsupported';
  const sub = await current().catch(() => null);
  if (sub?.endpoint && store)
    await store.remove(await deviceId(sub.endpoint)).catch(() => undefined);
  await unsubscribe().catch(() => undefined);
  ls.set(REFRESHED, null);
  return Notification.permission === 'denied' ? 'denied' : 'off';
}

/**
 * At launch, at most once a day: save this phone's subscription again, so a
 * subscription the browser renewed (or the phone's new time zone) reaches the
 * account.
 */
export async function refreshPush(store: PushStore): Promise<void> {
  if (!pushSupported() || Notification.permission !== 'granted') return;
  if (ls.get(REFRESHED) === today()) return;
  const sub = await current();
  if (!sub?.endpoint) return;
  await store.save(await deviceId(sub.endpoint), device(sub));
  ls.set(REFRESHED, today());
}
