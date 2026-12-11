import { fmt, t } from '../i18n';

/** French message for a Firebase error; '' for the ones the user caused on purpose (closed popup). */
export function cloudErrorText(e: unknown): string {
  const code = (e as { code?: string })?.code ?? '';
  const E = t.account.errors;
  switch (code) {
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
    case 'auth/user-cancelled':
      return '';
    case 'auth/invalid-credential':
    case 'auth/invalid-login-credentials':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return E.credentials;
    case 'auth/email-already-in-use':
      return E.emailInUse;
    case 'auth/weak-password':
      return E.weakPassword;
    case 'auth/invalid-email':
    case 'auth/missing-email':
      return E.invalidEmail;
    case 'auth/network-request-failed':
    case 'unavailable':
      return E.network;
    case 'auth/too-many-requests':
    case 'resource-exhausted':
      return E.tooMany;
    case 'auth/unauthorized-domain':
      return E.domain;
    case 'permission-denied':
      return E.permission;
    default:
      return fmt(E.unknown, { code: code || String((e as Error)?.message ?? e) });
  }
}
