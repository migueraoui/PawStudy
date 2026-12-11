/**
 * Publishes firestore.rules with the Firebase Admin SDK (Security Rules API).
 * Used by CI on main instead of `firebase deploy --only firestore:rules`, which
 * also needs Service Usage permissions the Admin SDK key does not have.
 *
 *   FIREBASE_SERVICE_ACCOUNT='<key JSON>' node scripts/deploy-rules.ts
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const source = readFileSync(join(root, 'firestore.rules'), 'utf8');

const key = process.env.FIREBASE_SERVICE_ACCOUNT;
if (!key) {
  console.error('FIREBASE_SERVICE_ACCOUNT is not set');
  process.exit(1);
}

const { cert, initializeApp } = await import('firebase-admin/app');
const { getSecurityRules } = await import('firebase-admin/security-rules');
const credentials = JSON.parse(key) as { project_id: string };
initializeApp({ credential: cert(credentials as never), projectId: credentials.project_id });

const rules = getSecurityRules();
const current = await rules.getFirestoreRuleset().catch(() => null);
if (current?.source.some((f) => f.content === source)) {
  console.log('Firestore rules up to date');
} else {
  const released = await rules.releaseFirestoreRulesetFromSource(source);
  console.log(`Firestore rules published (${released.name})`);
}
