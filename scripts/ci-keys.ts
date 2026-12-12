/**
 * The keys CI needs, kept in Firestore where only the admin key reaches them
 * (firestore.rules lets no app read `private/`):
 *
 *   private/android   Android signing key (PKCS12 keystore, base64) and its password
 *   private/vapid     Web Push key pair for the daily reminders
 *   content/push      the Web Push public key, read by the app to subscribe
 *
 * Each is created on the first run and reused afterwards: the Android app can only
 * be updated with the same signing key, and phones stay subscribed with the same
 * push key. Losing `private/android` means reinstalling the app.
 *
 *   FIREBASE_SERVICE_ACCOUNT='<key JSON>' node scripts/ci-keys.ts [--android <dir>]
 *
 * With --android, writes <dir>/pawstudy.jks, <dir>/password and <dir>/assetlinks.json
 * (Digital Asset Links for the signing certificate). Secrets are never printed.
 */
import { createHash, randomBytes } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export const PACKAGE_ID = 'app.pawstudy.twa';
export const KEY_ALIAS = 'pawstudy';

const key = process.env.FIREBASE_SERVICE_ACCOUNT;
if (!key) {
  console.error('FIREBASE_SERVICE_ACCOUNT is not set');
  process.exit(1);
}
const flag = process.argv.indexOf('--android');
const androidDir = flag > 0 ? process.argv[flag + 1] : undefined;

const credentials = JSON.parse(key) as { project_id: string };
const { cert, initializeApp } = await import('firebase-admin/app');
const { getFirestore } = await import('firebase-admin/firestore');
const webpush = (await import('web-push')).default;
initializeApp({ credential: cert(credentials as never), projectId: credentials.project_id });
const fs = getFirestore();

/** Read a document, creating it once with `make()` (a concurrent run wins the race cleanly). */
async function ensure<T extends object>(path: string, make: () => T): Promise<T> {
  const ref = fs.doc(path);
  const snap = await ref.get();
  if (snap.exists) return snap.data() as T;
  try {
    await ref.create({ ...make(), createdAt: Date.now() });
    console.log(`${path}: created`);
  } catch (e) {
    if ((e as { code?: number }).code !== 6) throw e; // 6 = ALREADY_EXISTS
  }
  return (await ref.get()).data() as T;
}

const mask = (secret: string) => {
  if (process.env.GITHUB_ACTIONS) console.log(`::add-mask::${secret}`);
};

// ── Web Push ──
const vapid = await ensure<{ publicKey: string; privateKey: string }>('private/vapid', () =>
  webpush.generateVAPIDKeys(),
);
mask(vapid.privateKey);
const pushDoc = fs.doc('content/push');
if ((await pushDoc.get()).data()?.vapidPublicKey !== vapid.publicKey) {
  await pushDoc.set({ vapidPublicKey: vapid.publicKey });
  console.log('content/push: public key published');
}

// ── Android signing key ──
function newKeystore(): { keystore: string; password: string } {
  const password = randomBytes(24).toString('base64url');
  const dir = mkdtempSync(join(tmpdir(), 'ks-'));
  try {
    const file = join(dir, 'k.jks');
    execFileSync(
      'keytool',
      [
        '-genkeypair',
        ...['-keystore', file, '-storetype', 'PKCS12', '-alias', KEY_ALIAS],
        ...['-keyalg', 'RSA', '-keysize', '2048', '-validity', '10000'],
        ...['-storepass', password, '-keypass', password],
        ...['-dname', 'CN=PawStudy, O=PawStudy, C=DZ'],
      ],
      { stdio: 'ignore' },
    );
    return { keystore: readFileSync(file).toString('base64'), password };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

if (androidDir) {
  const android = await ensure('private/android', newKeystore);
  mask(android.password);
  mkdirSync(androidDir, { recursive: true });
  const ks = join(androidDir, 'pawstudy.jks');
  writeFileSync(ks, Buffer.from(android.keystore, 'base64'), { mode: 0o600 });
  writeFileSync(join(androidDir, 'password'), android.password, { mode: 0o600 });

  // SHA-256 of the signing certificate, as Digital Asset Links wants it (AB:CD:…)
  const der = execFileSync(
    'keytool',
    ['-exportcert', ...['-keystore', ks, '-storepass', android.password, '-alias', KEY_ALIAS]],
    { stdio: ['ignore', 'pipe', 'ignore'] },
  );
  const fingerprint = createHash('sha256')
    .update(der)
    .digest('hex')
    .toUpperCase()
    .replace(/(..)(?!$)/g, '$1:');
  const links = [
    {
      relation: ['delegate_permission/common.handle_all_urls'],
      target: {
        namespace: 'android_app',
        package_name: PACKAGE_ID,
        sha256_cert_fingerprints: [fingerprint],
      },
    },
  ];
  writeFileSync(join(androidDir, 'assetlinks.json'), JSON.stringify(links, null, 2) + '\n');
  console.log(`signing certificate SHA-256: ${fingerprint}`);
}
