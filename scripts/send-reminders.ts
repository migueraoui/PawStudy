/**
 * Sends the daily revision reminder (Web Push) to every phone whose local
 * reminder time has come and that has not had today's reminder yet.
 *
 *   FIREBASE_SERVICE_ACCOUNT='<key JSON>' node scripts/send-reminders.ts
 *   ... node scripts/send-reminders.ts --test     one test notification to every phone, now
 *
 * .github/workflows/reminders.yml runs it every hour. Phones are stored by the
 * app in users/{uid}/push/{id} (src/notifications/push.ts); the push key pair is
 * Firestore `private/vapid` (scripts/ci-keys.ts). Keys are never printed.
 */
import {
  buildReminder,
  isDue,
  studyDay,
  type Reminder,
  type ReminderUser,
} from './reminder-core.ts';

const test = process.argv.includes('--test');
const key = process.env.FIREBASE_SERVICE_ACCOUNT;
if (!key) {
  console.error('FIREBASE_SERVICE_ACCOUNT is not set');
  process.exit(1);
}

const credentials = JSON.parse(key) as { project_id: string };
const { cert, initializeApp } = await import('firebase-admin/app');
const { getFirestore } = await import('firebase-admin/firestore');
const webpush = (await import('web-push')).default;

initializeApp({ credential: cert(credentials as never), projectId: credentials.project_id });
const fs = getFirestore();
const vapid = (await fs.doc('private/vapid').get()).data() as
  { publicKey: string; privateKey: string } | undefined;
if (!vapid) {
  console.log('No push keys yet (scripts/ci-keys.ts makes them on the next deploy): nothing sent');
  process.exit(0);
}
webpush.setVapidDetails('https://pawstudy0107.firebaseapp.com', vapid.publicKey, vapid.privateKey);

interface Device {
  subscription?: { endpoint?: string; keys?: { p256dh?: string; auth?: string } };
  tz?: string;
  hour?: number;
  enabled?: boolean;
  lastSent?: string;
}

const now = new Date();
const snap = await fs.collectionGroup('push').get();
const users = new Map<string, Promise<ReminderUser | null>>();
let sent = 0;
let skipped = 0;
let removed = 0;
let failed = 0;

for (const doc of snap.docs) {
  const device = doc.data() as Device;
  const userRef = doc.ref.parent.parent;
  const sub = device.subscription;
  if (!userRef || !sub?.endpoint || !sub.keys?.p256dh || !sub.keys.auth) {
    skipped++;
    continue;
  }
  if (!test && !isDue(device, now)) {
    skipped++;
    continue;
  }
  const tz = device.tz || 'Africa/Algiers';
  if (!users.has(userRef.id)) {
    users.set(
      userRef.id,
      userRef.get().then((u) => (u.exists ? (u.data() as ReminderUser) : null)),
    );
  }
  const user = await users.get(userRef.id)!;
  const reminder: Reminder | null = test
    ? {
        title: 'PawStudy 🐾',
        body: 'Test : les rappels arrivent bien sur ce téléphone !',
        url: '#/study',
        tag: 'pawstudy-test',
      }
    : user
      ? buildReminder(user, now, tz)
      : null;
  if (!test && !reminder) {
    // studied today and nothing left: no reminder, but don't ask again today
    await doc.ref.set({ lastSent: studyDay(now, tz) }, { merge: true });
    skipped++;
    continue;
  }
  try {
    await webpush.sendNotification(
      { endpoint: sub.endpoint, keys: { p256dh: sub.keys.p256dh, auth: sub.keys.auth } },
      JSON.stringify(reminder),
      { TTL: 4 * 3600, urgency: 'normal' },
    );
    sent++;
    if (!test) await doc.ref.set({ lastSent: studyDay(now, tz) }, { merge: true });
  } catch (e) {
    const status = (e as { statusCode?: number }).statusCode;
    if (status === 404 || status === 410) {
      // the phone unsubscribed or the app was uninstalled
      await doc.ref.delete();
      removed++;
    } else {
      failed++;
      console.warn(`push ${doc.id.slice(0, 6)}… failed: ${status ?? (e as Error).message}`);
    }
  }
}

console.log(
  `${snap.size} phone(s): ${sent} sent, ${skipped} not due, ${removed} removed, ${failed} failed`,
);
if (failed > 0 && sent === 0) process.exit(1);
